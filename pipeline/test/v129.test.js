// Version 1.2.9: a smaller inbox (reference papers and past notices leave it), no red flags for ID cards, property valuations kept
// apart, consolidated statements not "added up", and a stricter recovery of figures that could not be confirmed.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { datesIn, periodIn, noticeDue, splitInbox, referenceRows, noticeRows, REFERENCE_COLUMNS, NOTICE_COLUMNS, istToday } from '../lib/inbox.js';
import { Resolver, RANK, isIdentityDoc, skipFlag, factKey } from '../lib/resolve.js';
import { crossCheck, digitRunNumbers, valueInQuote, rowQuoteFound, foundVia, garbageLayer, pageIndex } from '../lib/validate.js';
import { layerSupports, formLayerLines } from '../lib/formlayer.js';
import { toCsv } from '../lib/manifest.js';
import { makeXfaPdf, FORM_XML } from './helpers.js';

// ---------------------------------------------------------------- dates and periods in a flagged deadline
test('datesIn reads the ways Indian papers write a date, day first', () => {
  assert.deepEqual(datesIn('hearing on 2025-05-19'), ['2025-05-19']);
  assert.deepEqual(datesIn('due 21/12/2020 and 03.01.2021'), ['2020-12-21', '2021-01-03']);
  assert.deepEqual(datesIn('by 19 May 2025'), ['2025-05-19']);
  assert.deepEqual(datesIn('by 19th May, 2025'), ['2025-05-19']);
  assert.deepEqual(datesIn('on May 19, 2025'), ['2025-05-19']);
  assert.deepEqual(datesIn('on 12/13/2020'), [], 'month 13 does not exist, and the order is day first');
  assert.deepEqual(datesIn('Rs 12,05,00,000 on page 14'), []);
});

test('periodIn reads "within N days / weeks / months", in figures or words', () => {
  assert.deepEqual(periodIn('reply within 30 days of receipt'), [30, 'day']);
  assert.deepEqual(periodIn('within thirty (30) days'), [30, 'day']);
  assert.deepEqual(periodIn('within four weeks'), [4, 'week']);
  assert.deepEqual(periodIn('within twenty one days'), [21, 'day']);
  assert.deepEqual(periodIn('a period of 2 calendar months'), [2, 'month']);
  assert.equal(periodIn('no period is mentioned here'), null);
  assert.equal(periodIn('after 900 days'), null, 'more than a year is not a notice period');
});

const item = (over = {}) => ({ id: 'x', kind: 'flag_deadline', value: '', reason: 'deadline', source: { fileId: 'f', path: 'Legal/Notices/n.pdf', name: 'n.pdf', docType: 'legal_notice', docDate: '2020-12-21', page: 2, quote: '' }, ...over });

test('noticeDue: an explicit date wins; "within N days" counts from a date in the text, else from the end of the document date', () => {
  assert.deepEqual(noticeDue(item({ value: 'Reply by 05/01/2021' })), { due: '2021-01-05', how: 'date in the text' });
  assert.equal(noticeDue(item({ value: 'Reply within 15 days', source: { docDate: '2020-12-21' } })).due, '2021-01-05');
  assert.equal(noticeDue(item({ value: 'Reply within 15 days of the notice dated 01/12/2020', source: { docDate: '2021-06-01' } })).due, '2020-12-16');
  assert.equal(noticeDue(item({ value: 'Reply within 2 months', source: { docDate: '2020-12' } })).due, '2021-02-28', 'a month only: counted from its last day, so it is only called past when it surely is');
  assert.equal(noticeDue(item({ value: 'Reply within 2 weeks', source: { docDate: '2020' } })).due, '2021-01-14');
  assert.equal(noticeDue(item({ value: 'Reply at once' })), null);
  assert.equal(noticeDue(item({ value: 'Reply within 15 days', source: { docDate: null } })), null, 'no date at all: it cannot be counted');
  assert.equal(noticeDue(item({ value: 'later 05/01/2021 and 09/02/2021' })).due, '2021-02-09', 'the latest explicit date');
});

test('splitInbox: only past deadlines leave the inbox, and the timeline is earliest first', () => {
  const items = [
    item({ id: 'past1', value: 'Reply by 05/03/2019' }),
    item({ id: 'past0', value: 'Reply by 05/01/2018' }),
    item({ id: 'future', value: 'Hearing on 05/11/2099' }),
    item({ id: 'nodate', value: 'Reply at once', source: { docDate: null } }),
    item({ id: 'expired', kind: 'flag_expired', value: 'Licence expired on 05/03/2019', reason: 'expired' }),
    item({ id: 'ref', kind: 'unexpected_kind', value: 'A brochure', reason: 'presentation' }),
    item({ id: 'fact', kind: 'unverified_fact', value: 5, reason: 'quote_not_found' }),
  ];
  const { open, reference, notices } = splitInbox(items, '2026-11-02');
  assert.deepEqual(open.map((i) => i.id).sort(), ['expired', 'fact', 'future', 'nodate']);
  assert.deepEqual(reference.map((i) => i.id), ['ref']);
  assert.deepEqual(notices.map((i) => i.id), ['past0', 'past1']);
  assert.equal(notices[0].due, '2018-01-05');
  assert.ok(notices[0].dueHow);
  // the same deadline is still open on the day it falls, and goes to the timeline the next day (nothing is stored)
  assert.equal(splitInbox([item({ value: 'Reply by 05/11/2026' })], '2026-11-05').open.length, 1);
  assert.equal(splitInbox([item({ value: 'Reply by 05/11/2026' })], '2026-11-06').notices.length, 1);
  assert.equal(splitInbox(null, '2026-11-02').open.length, 0);
});

test('istToday is the Indian date, not the UTC one', () => {
  assert.equal(istToday(Date.parse('2026-11-02T19:00:00Z')), '2026-11-03');
  assert.equal(istToday(Date.parse('2026-11-02T18:29:00Z')), '2026-11-02');
});

test('reference.csv and notices.csv rows carry the folder, the file and what is needed to read them', () => {
  const rows = referenceRows([
    { kind: 'unexpected_kind', value: 'Marketing brochure', reason: 'presentation', source: { path: 'B/x/z.pdf', name: 'z.pdf', docType: 'presentation', docDate: '2024-01' } },
    { kind: 'unexpected_kind', value: 'A letter', reason: 'letter', source: { path: 'A/a.pdf', name: 'a.pdf', docType: 'letter', docDate: null } },
  ]);
  assert.equal(rows[0].folder, 'A'); assert.equal(rows[0].file, 'a.pdf'); assert.equal(rows[0].what, 'A letter');
  assert.equal(rows[1].folder, 'B/x'); assert.equal(rows[1].docType, 'presentation');
  const nr = noticeRows(splitInbox([item({ value: 'Reply by 05/03/2019', source: { path: 'L/n.pdf', name: 'n.pdf', docType: 'legal_notice', docDate: '2019-02-20', page: 3, quote: 'reply by 05/03/2019' } })], '2026-11-02').notices);
  assert.equal(nr[0].due, '2019-03-05'); assert.equal(nr[0].kind, 'deadline'); assert.equal(nr[0].page, 3); assert.equal(nr[0].folder, 'L');
  const csv = toCsv(nr, NOTICE_COLUMNS);
  assert.match(csv, /Date due,How the date was found/);
  assert.match(toCsv(rows, REFERENCE_COLUMNS), /Document type \(as read\),Document date,Folder path,File name,What the file is/);
});

// ---------------------------------------------------------------- the resolver
const ok = (over = {}) => ({ doc: { type: 'kyc_identity', readable: true, matches_expected: true, title: 'ID', date: null }, facts: [], records: [], notes: [], flags: [], ...over });
const fileCtx = (name = 'doc.pdf') => ({ fileId: 'file-' + name, path: 'KYC/' + name, name });

test('identity papers are still read but raise no red flag, and a privacy remark is never a finding', () => {
  assert.equal(isIdentityDoc('kyc_identity', 'x.pdf'), true);
  assert.equal(isIdentityDoc('other', 'Director Aadhaar Card.pdf'), true);
  assert.equal(isIdentityDoc('other', 'Voter ID.pdf'), true);
  assert.equal(isIdentityDoc('other', 'Sanction letter.pdf'), false);
  assert.equal(skipFlag({ kind: 'red_flag', text: 'x' }, true), true);
  assert.equal(skipFlag({ kind: 'unreadable', text: 'x' }, true), true);
  assert.equal(skipFlag({ kind: 'red_flag', text: 'x' }, false), false);
  assert.equal(skipFlag({ kind: 'red_flag', text: 'PAN and Aadhaar numbers omitted in compliance with privacy rules' }, false), true);
  const r = new Resolver();
  const s = r.applyFile(ok({ flags: [
    { kind: 'red_flag', text: 'Photo is faint', page: 1, quote: 'faint' },
    { kind: 'unreadable', text: 'back side unreadable', page: 2, quote: 'x' },
  ] }), fileCtx('Aadhaar card.pdf'));
  assert.equal(s.flags, 0);
  assert.equal(r.inbox.length, 0);
  // the same flag in a company paper is kept
  const r2 = new Resolver();
  const s2 = r2.applyFile(ok({ doc: { type: 'legal_notice', readable: true, matches_expected: true, title: 'N', date: '2020-01-01' }, flags: [{ kind: 'red_flag', text: 'Default notice', page: 1, quote: 'default' }] }), fileCtx('Notice.pdf'));
  assert.equal(s2.flags, 1);
  assert.equal(r2.inbox[0].kind, 'flag_red_flag');
});

const val = (value, scope, file, over = {}) => ({ kind: 'fact', key: `equity_value|2025-03-31|Rays|${scope}`, metric: 'equity_value', period: '2025-03-31', entity: 'Rays', scope, value, unit: 'INR_crore', page: 1, quote: `value ${value}`, confidence: 'high', status: 'verified', reason: null, ...over, _file: file });

test('valuations of different properties are separate figures; a company-level figure that disagrees is still a conflict', () => {
  const r = new Resolver();
  const src = (id) => ({ fileId: id, path: 'V/' + id, name: id + '.pdf', docType: 'valuation_report', docDate: '2025-04-01' });
  r.applyFact(val(1.2, 'property: Plot 12, Sitapura', 'a'), src('aaaaaaaaaaaaaaaa'), RANK.official);
  r.applyFact(val(3.4, 'property: Plot 14, Sitapura', 'b'), src('bbbbbbbbbbbbbbbb'), RANK.official);
  r.applyFact(val(0.9, 'property: Plot 12, Sitapura', 'c'), src('cccccccccccccccc'), RANK.official); // another report of the same plot with another number
  assert.equal(r.inbox.length, 0, 'no conflict between valuations of properties');
  assert.equal(Object.keys(r.facts).length, 3, 'three figures, each with its own source');
  // company-level: a real conflict
  r.applyFact(val(100, 'company', 'd'), src('dddddddddddddddd'), RANK.official);
  r.applyFact(val(110, 'company', 'e'), src('eeeeeeeeeeeeeeee'), RANK.official);
  assert.equal(r.inbox.length, 1);
  assert.equal(r.inbox[0].kind, 'conflict');
  assert.equal(factKey({ metric: 'equity_value', scope: 'standalone', key: 'k', value: 1 }, { fileId: 'x' }), 'k', 'a company scope keeps its key');
  assert.equal(factKey({ metric: 'revenue_from_operations', scope: 'property', key: 'k', value: 1 }, { fileId: 'x' }), 'k', 'only valuation metrics are separated');
});

// ---------------------------------------------------------------- the arithmetic checks
test('PAT = PBT - tax and net worth = capital + reserves are checked for standalone figures only', () => {
  const mk = (metric, value, scope) => ({ metric, value, scope, period: 'FY2025-26', entity: 'Rays', status: 'verified', reason: null });
  const consolidated = [mk('profit_after_tax', 10, 'consolidated'), mk('profit_before_tax', 20, 'consolidated'), mk('tax_expense', 4, 'consolidated')];
  crossCheck(consolidated);
  assert.ok(consolidated.every((f) => f.status === 'verified'), 'a consolidated statement is not added up the simple way');
  const standalone = [mk('profit_after_tax', 10, 'standalone'), mk('profit_before_tax', 20, 'standalone'), mk('tax_expense', 4, 'standalone')];
  crossCheck(standalone);
  assert.ok(standalone.every((f) => f.status === 'unverified' && f.reason === 'arithmetic_mismatch'));
  const good = [mk('net_worth', 50, 'standalone'), mk('share_capital', 10, 'standalone'), mk('reserves_and_surplus', 40, 'standalone')];
  crossCheck(good);
  assert.ok(good.every((f) => f.status === 'verified'));
  const bad = [mk('net_worth', 55, 'Consolidated and standalone'), mk('share_capital', 10, 'Consolidated and standalone'), mk('reserves_and_surplus', 40, 'Consolidated and standalone')];
  crossCheck(bad);
  assert.ok(bad.every((f) => f.status === 'verified'), 'a scope that names "consolidated" is skipped');
});

// ---------------------------------------------------------------- numbers printed one digit to a box
test('digit boxes: a whole run of single digits is ONE number, and a run that may be two boxes is never taken for either', () => {
  assert.deepEqual(digitRunNumbers('Nominal value 7 0 0 0 per share'), [7000]);
  assert.deepEqual(digitRunNumbers('Amount 1 0 0 0 0 0 0'), [1000000]);
  assert.deepEqual(digitRunNumbers('Amount 0 5 0 0'), [], 'a leading zero is not a number');
  assert.deepEqual(digitRunNumbers('7'), []);
  assert.deepEqual(digitRunNumbers('12,500 and 3'), []);
  assert.equal(valueInQuote(7000, 'Face value 7 0 0 0'), true);
  assert.equal(valueInQuote(7000, 'Boxes 7 0 0 0 1 0'), false, '"7 0 0 0 1 0" is 700010 or two numbers: never 7000');
  assert.equal(valueInQuote(70001, 'Boxes 7 0 0 0 1 0'), false);
  assert.equal(valueInQuote(700010, 'Boxes 7 0 0 0 1 0'), true);
});

test('valueInQuote: a ten-digit figure that differs in its last digit is another number', () => {
  assert.equal(valueInQuote(1844618140, 'Revenue 1844618140', 'INR'), true);
  assert.equal(valueInQuote(1844618141, 'Revenue 1844618140', 'INR'), false);
  assert.equal(valueInQuote(1844618140, 'Revenue 1,84,46,18,141', 'INR'), false);
  assert.equal(valueInQuote(1844618140, 'Revenue 1,84,46,18,140', 'INR'), true);
  assert.equal(valueInQuote(12.05, 'Rs. 12,05,00,000', 'INR_crore'), true, 'another unit of the same amount still works');
});

// ---------------------------------------------------------------- unit-tagged table rows
const XBRL_PAGE = [
  'Details of share capital',
  'Par value per share [INR/shares] 10 [INR/shares] 10',
  'Percentage of shareholding in company 70.00% 70.00% 30.00% 30.00%',
  'Revenue from operations [INR] 1,84,46,18,140 [INR] 1,52,10,000',
  'Total number of equity shares [shares] 4,500,000 [shares] 4,500,000',
  'Other income [INR] 0',
].join('\n');

test('rowQuoteFound: a quote that drops the unit tags is found in its row; a wrong number, an unknown label or a near-miss is not', () => {
  const idx = pageIndex(XBRL_PAGE);
  assert.equal(rowQuoteFound(idx, 'Par value per share 10'), true);
  assert.equal(rowQuoteFound(idx, 'Par value per share [INR/shares] 10'), true);
  assert.equal(rowQuoteFound(idx, 'Percentage of shareholding in company 70.00%'), true);
  assert.equal(rowQuoteFound(idx, 'Percentage of shareholding in company 30'), true, 'any column of the row');
  assert.equal(rowQuoteFound(idx, 'Percentage of shareholding in company 55.00%'), false);
  assert.equal(rowQuoteFound(idx, 'Par value per share 12'), false);
  assert.equal(rowQuoteFound(idx, 'Dividend declared per share 10'), false, 'the label is not on the page');
  assert.equal(rowQuoteFound(idx, 'Revenue from operations 1,84,46,18,140'), true);
  assert.equal(rowQuoteFound(idx, 'Revenue from operations 1,84,46,18,141'), false, 'one digit off');
  assert.equal(rowQuoteFound(idx, 'Revenue 1,84,46,18,140'), false, 'a one-word label is too weak');
  assert.equal(rowQuoteFound(idx, 'Par value per share 10 ... Total number of equity shares 4,500,000'), true);
  assert.equal(rowQuoteFound(idx, 'Par value per share 10 ... Total number of equity shares 4,500,001'), false);
  assert.equal(rowQuoteFound(idx, 'Other income 10'), false, 'the next row\'s numbers are not this row\'s');
  assert.equal(rowQuoteFound(pageIndex(''), 'Par value per share 10'), false);
  assert.equal(rowQuoteFound(null, 'Par value per share 10'), false);
});

test('foundVia says how the quote was found, and a plain quote is found as plain text', () => {
  const idx = pageIndex(XBRL_PAGE);
  assert.equal(foundVia(idx, 'Details of share capital'), 'text');
  assert.equal(foundVia(idx, 'Par value per share 10'), 'row');
  assert.equal(foundVia(idx, 'Something that is not there at all 123'), null);
});

// ---------------------------------------------------------------- junk text layers
test('garbageLayer: a poor OCR layer is junk, an ordinary page is not, and a short page is never judged', () => {
  const junk = 'Signmul\'t:, Of Wilnc,s 1lis N"mc ~|^ {} \\_ ` Tlie Coinp~ny |\\| ~~ ^^ \\\\ `` __ {}{} ||| ~~~ ';
  assert.equal(garbageLayer(junk.repeat(3)), true);
  const normal = 'The Company shall pay interest on the loan at the rate agreed by the bank, and the Directors of the Company have signed this agreement. '.repeat(4);
  assert.equal(garbageLayer(normal), false);
  assert.equal(garbageLayer('Page 1'), false);
  assert.equal(garbageLayer(''), false);
  // plenty of words, almost none of them ordinary English
  const odd = 'qwrt zxcv bnmk plmo tgbn yhnu ujmi ikol sdfg hjkl wert ertz rtzu tzui zuio uiop asdf dfgh fghj ghjk jklo klop'.repeat(3);
  assert.equal(garbageLayer(odd), true);
});

// ---------------------------------------------------------------- the data layer of an e-form
test('formLayerLines reads the hidden filled values of an e-form, and layerSupports confirms a figure only when the number really matches', async () => {
  const buf = await makeXfaPdf(FORM_XML);
  const lines = await formLayerLines(buf);
  assert.ok(lines.length >= 4, lines.join('\n'));
  assert.ok(lines.some((l) => /45000000/.test(l)), lines.join('\n'));
  const f = (over = {}) => ({ kind: 'fact', metric: 'share_capital', rawValue: 45000000, rawUnit: 'INR', value: 4.5, unit: 'INR_crore', quote: 'Total amount of paid up capital 45000000', ...over });
  assert.ok(layerSupports(f(), lines), 'same number, same field');
  assert.equal(layerSupports(f({ rawValue: 45000001, quote: 'paid up capital 45000001' }), lines), null, 'one digit off the data layer');
  assert.equal(layerSupports(f({ quote: 'Total amount of paid up capital' }), lines), null, 'the quote itself must show the number');
  assert.equal(layerSupports(f({ rawValue: 8035924884, quote: 'Turnover 8035924884' }), lines), null, 'a number the data layer does not hold');
  assert.equal(layerSupports(f({ metric: 'nothing_like_it' }), lines), null);
  assert.equal(layerSupports(f(), []), null);
  assert.equal(layerSupports(null, lines), null);
});

test('layerSupports: a short number needs a field name that fits (a face value of 10 sits in many fields)', () => {
  const lines = ['Form / strRemark: 10', 'Form / NominalAmtPerShare: 10'];
  const f = { kind: 'fact', metric: 'face_value_per_share', rawValue: 10, rawUnit: 'INR', quote: 'Face value per share 10' };
  assert.equal(layerSupports(f, lines), lines[1]);
  assert.equal(layerSupports(f, [lines[0]]), null, 'a field called "Remark" says nothing about a face value');
  assert.equal(layerSupports({ ...f, metric: 'revenue_from_operations', quote: 'Revenue from operations 10' }, [lines[1]]), null);
});

// ---------------------------------------------------------------- the migration and the recovery, end to end
import { loadConfig } from '../lib/config.js';
import { FileStore } from '../lib/store.js';
import { Limiter } from '../lib/limiter.js';
import { Drive } from '../lib/drive.js';
import { Gemini } from '../lib/gemini.js';
import { discover, runQueue, loadResolver, recheckRules, rebuild } from '../lib/engine.js';
import { fakeClock, makePdf, startMockDrive, startMockGemini, interactionReply } from './helpers.js';

const FOLDER = 'application/vnd.google-apps.folder';
const PDF = 'application/pdf';
const silence = (fn) => async (...a) => { const o = console.log; console.log = () => {}; try { return await fn(...a); } finally { console.log = o; } };
const run = silence(runQueue);
const disc = silence(discover);
const recheck = silence(recheckRules);
const rebuilt = silence(rebuild);

async function setup({ nodes, handler, clock = fakeClock() } = {}) {
  const drive = await startMockDrive('ROOT', nodes, { pageSize: 4 });
  const gem = await startMockGemini(handler);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'v129-'));
  const cfg = loadConfig({
    GEMINI_API_KEY: 'k', GEMINI_API_BASE: gem.url, GOOGLE_API_BASE: drive.url, GOOGLE_TOKEN_URL: drive.url + '/token',
    GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'sec', GOOGLE_REFRESH_TOKEN: 'RT', GDRIVE_ROOT_FOLDER_ID: 'ROOT',
    GEMINI_DAILY_CAP: '450', INGEST_STATE_FILE: path.join(dir, 'store.json'), OCR_CHECK: 'off',
  });
  const store = new FileStore(cfg.stateFile);
  const mkCtx = async (extra = {}) => {
    const limiter = await new Limiter({ store, rpm: cfg.rpm, tpm: cfg.tpm, tpmUse: cfg.tpmUse, dailyCap: cfg.dailyCap, now: clock.now, sleep: clock.sleep }).init();
    return { cfg, store, drive: new Drive(cfg), gemini: new Gemini(cfg), limiter, now: clock.now, sleep: clock.sleep, ...extra };
  };
  return { cfg, store, mkCtx, close: async () => { await drive.close(); await gem.close(); } };
}

const docOf = (type, extra = {}) => ({ type, matches_expected: true, readable: true, title: 'T ' + type, date: '2025-03-31', parties: ['RPEL'], entity: 'Rays Power Experts Limited', period_covered: 'FY2024-25', summary: 'Summary', note: null, ...extra });
const answer = (d, facts = [], flags = []) => ({ doc: d, facts, records: [], notes: [], flags });
const factOf = (metric, scope, period, value, unit, page, quote) => ({ metric, scope, period, value, unit, page, quote, confidence: 'high', entity: null });

test('a consolidated "does not add up" figure parked by an older version is restored by the one-time migration, a standalone one is not, and the migration runs once', async () => {
  const pages = [['Consolidated profit after tax Rs 10.00 crore for the year', 'Profit before tax Rs 20.00 crore', 'Tax expense Rs 4.00 crore', 'Standalone profit after tax Rs 9.00 crore', 'Standalone profit before tax Rs 20.00 crore', 'Standalone tax expense Rs 4.00 crore']];
  const nodes = [
    { id: 'ROOT', name: 'Data room', mime: FOLDER },
    { id: 'F1', name: 'Financial Information', parent: 'ROOT', mime: FOLDER },
    { id: 'F1a', name: 'Annual report and Audited Report for last 3 years', parent: 'F1', mime: FOLDER },
    { id: 'pdf', name: 'FS.pdf', parent: 'F1a', mime: PDF, data: await makePdf(pages), modified: '2026-01-01T00:00:00Z' },
  ];
  const t = await setup({
    nodes,
    handler: () => interactionReply(answer(docOf('audited_financials'), [
      factOf('profit_after_tax', 'consolidated', 'FY2024-25', 10, 'INR_crore', 1, 'Consolidated profit after tax Rs 10.00 crore for the year'),
      factOf('profit_before_tax', 'consolidated', 'FY2024-25', 20, 'INR_crore', 1, 'Profit before tax Rs 20.00 crore'),
      factOf('tax_expense', 'consolidated', 'FY2024-25', 4, 'INR_crore', 1, 'Tax expense Rs 4.00 crore'),
      factOf('profit_after_tax', 'standalone', 'FY2024-25', 9, 'INR_crore', 1, 'Standalone profit after tax Rs 9.00 crore'),
      factOf('profit_before_tax', 'standalone', 'FY2024-25', 20, 'INR_crore', 1, 'Standalone profit before tax Rs 20.00 crore'),
      factOf('tax_expense', 'standalone', 'FY2024-25', 4, 'INR_crore', 1, 'Standalone tax expense Rs 4.00 crore'),
    ])),
  });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    // as the older version stored it: every one of the six parked as an arithmetic mismatch
    const files = await t.store.hgetall('files');
    const id = Object.keys(files)[0];
    const res = await t.store.get(`res:${id}`);
    for (const f of res.facts) { f.status = 'unverified'; f.reason = 'arithmetic_mismatch'; }
    await t.store.set(`res:${id}`, res);
    const mig = { ...((await t.store.get('migrated')) || {}) };
    delete mig.rules1; delete mig.rules1Started;
    await t.store.set('migrated', mig);
    await rebuilt(t.store);
    const before = await loadResolver(t.store);
    assert.equal(Object.keys(before.facts).length, 0, 'all six are parked');

    const s = await recheck(t.store, files);
    const after = await loadResolver(t.store);
    const metrics = Object.values(after.facts).map((f) => `${f.scope}:${f.metric}`).sort();
    assert.deepEqual(metrics, ['consolidated:profit_after_tax', 'consolidated:profit_before_tax', 'consolidated:tax_expense'], 'only the consolidated three come back');
    const std = (await t.store.get(`res:${id}`)).facts.filter((f) => f.scope === 'standalone');
    assert.ok(std.every((f) => f.status === 'unverified' && f.reason === 'arithmetic_mismatch'), 'the standalone figures really do not add up (20 - 4 is not 9)');
    assert.equal(s.restored, 3);
    assert.ok((await t.store.get('migrated')).rules1);

    // it ran once: a second call changes nothing
    const snapshot = JSON.stringify(await t.store.get(`res:${id}`));
    const again = await recheck(t.store, await t.store.hgetall('files'));
    assert.equal(again.skipped, true);
    assert.equal(JSON.stringify(await t.store.get(`res:${id}`)), snapshot);
  } finally { await t.close(); }
});

// ---------------------------------------------------------------- the stricter recovery of figures that could not be confirmed
import { PDFDocument, PDFName, PDFString, StandardFonts } from 'pdf-lib';

const FIN = (pdfs) => [
  { id: 'ROOT', name: 'Data room', mime: FOLDER },
  { id: 'F1', name: 'Financial Information', parent: 'ROOT', mime: FOLDER },
  { id: 'F1a', name: 'Annual report and Audited Report for last 3 years', parent: 'F1', mime: FOLDER },
  ...pdfs.map(([id, name, data]) => ({ id, name, parent: 'F1a', mime: PDF, data, modified: '2026-01-01T00:00:00Z' })),
];
function ocrStub(text) {
  const calls = [];
  const runner = async (cmd, args) => {
    calls.push([cmd, ...args]);
    if (cmd === 'tesseract' && args[0] !== '--version') return { stdout: text };
    return { stdout: '', stderr: '' };
  };
  runner.reads = () => calls.filter((c) => c[0] === 'tesseract' && c[1] !== '--version').length;
  return runner;
}
// An e-form whose pages carry the real labels (not "Please wait"), with the filled-in values only in the data layer.
async function labelledForm(lines, datasets) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([595, 842]);
  let y = 780;
  for (const l of lines) { page.drawText(l, { x: 40, y, size: 10, font }); y -= 16; }
  const ctx = doc.context;
  const template = ctx.register(ctx.flateStream(Buffer.from('<template xmlns="http://www.xfa.org/schema/xfa-template/3.0/"/>')));
  const data = ctx.register(ctx.flateStream(Buffer.from(datasets)));
  doc.catalog.set(PDFName.of('AcroForm'), ctx.register(ctx.obj({ XFA: ctx.obj([PDFString.of('template'), template, PDFString.of('datasets'), data]) })));
  return Buffer.from(await doc.save());
}
// What an older version stored: the figures were parked as "quote not found". The newer checks look at them again in the OCR phase.
async function parkAsOlderVersion(t, id, reason = 'quote_not_found') {
  const x = await t.store.get(`res:${id}`);
  for (const f of x.facts) { if (f.status === 'verified') { f.status = 'unverified'; f.reason = reason; } }
  await t.store.set(`res:${id}`, x);
  await rebuilt(t.store);
  const files = await t.store.hgetall('files');
  await t.store.hset('files', { [id]: { ...files[id], ocrAt: null, ocrTries: 0 } });
}

test('version 1.2.9 recovery: a figure whose quote is a unit-tagged table row is confirmed from the text layer, one digit off is not, and no page is read by OCR', async () => {
  const lines = ['Details of share capital', 'Par value per share [INR/shares] 10 [INR/shares] 10', 'Percentage of shareholding in company 70.00% 70.00% 30.00% 30.00%',
    'Revenue from operations [INR] 1,84,46,18,140 [INR] 1,52,10,000', 'Other income [INR] 0'];
  const t = await setup({
    nodes: FIN([['xb', 'XBRL.pdf', await makePdf([lines])]]),
    handler: () => interactionReply(answer(docOf('audited_financials'), [
      factOf('revenue_from_operations', 'standalone', 'FY2024-25', 184.461814, 'INR_crore', 1, 'Revenue from operations 1,84,46,18,140'),
      factOf('share_capital', 'standalone', '2025-03-31', 0.000001, 'INR_crore', 1, 'Par value per share 10'),
    ])),
  });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    const first = await t.store.get('res:xb');
    // the newer checks already read the row at the first reading
    assert.ok(first.facts.every((f) => f.status === 'verified'), JSON.stringify(first.facts.map((f) => [f.metric, f.status, f.reason])));
    await parkAsOlderVersion(t, 'xb');
    t.cfg.ocr = true;
    const ocr = ocrStub('');
    const s = await run(await t.mkCtx({ ocrOnly: true, ocrRun: ocr }));
    assert.equal(ocr.reads(), 0, 'the pages have text, so nothing is read by OCR');
    const x = await t.store.get('res:xb');
    const rev = x.facts.find((f) => f.metric === 'revenue_from_operations');
    assert.equal(rev.status, 'verified'); assert.equal(rev.via, undefined, 'printed as it stands: found as plain text');
    const par = x.facts.find((f) => f.metric === 'share_capital');
    assert.equal(par.status, 'verified'); assert.equal(par.via, 'row', 'the unit tags stand between the label and the number: found as a table row');
    assert.ok(s.ocr && s.ocr.confirmed >= 2, JSON.stringify(s.ocr));
  } finally { await t.close(); }
});

test('version 1.2.9 recovery: a page whose "text layer" is junk is read by OCR like a scan', async () => {
  const junk = 'Signmul\'t:, Of Wilnc,s 1lis N"mc ~|^ {} \\_ ` Tlie Coinp~ny |\\| ~~ ^^ \\\\ `` __ {}{} ||| ~~~ ';
  const t = await setup({
    nodes: FIN([['junk', 'MoA.pdf', await makePdf([[junk, junk, junk]])]]),
    handler: () => interactionReply(answer(docOf('audited_financials'), [
      factOf('share_capital', 'standalone', '2025-03-31', 0.1, 'INR_crore', 1, 'Authorised share capital Rs 10,00,000 divided into 1,00,000 shares'),
    ])),
  });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    assert.equal((await t.store.get('res:junk')).facts[0].reason, 'quote_not_found', 'the junk layer cannot hold the quote');
    t.cfg.ocr = true;
    const ocr = ocrStub('MEMORANDUM\nAuthorised share capital Rs 10,00,000 divided into 1,00,000 shares of Rs 10 each\n');
    await run(await t.mkCtx({ ocrOnly: true, ocrRun: ocr }));
    assert.ok(ocr.reads() >= 1, 'the page was read by OCR although it has a "text layer"');
    const f = (await t.store.get('res:junk')).facts[0];
    assert.equal(f.status, 'verified'); assert.equal(f.via, 'ocr');
    // an ordinary page with text is NOT read again
    const t2 = await setup({
      nodes: FIN([['ok', 'Plain.pdf', await makePdf([['Total borrowings Rs 55.00 crore as on 31 March 2026 per the balance sheet of the company, long enough to be text']])]]),
      handler: () => interactionReply(answer(docOf('audited_financials'), [factOf('total_borrowings', 'standalone', '2026-03-31', 99, 'INR_crore', 1, 'Total borrowings Rs 99.00 crore as on 31 March 2026')])),
    });
    try {
      await disc(await t2.mkCtx()); await run(await t2.mkCtx());
      t2.cfg.ocr = true;
      const none = ocrStub('');
      await run(await t2.mkCtx({ ocrOnly: true, ocrRun: none }));
      assert.equal(none.reads(), 0);
      assert.equal((await t2.store.get('res:ok')).facts[0].reason, 'quote_not_found', 'the page has text and the quote is not in it: left as it was');
    } finally { await t2.close(); }
  } finally { await t.close(); }
});

test('version 1.2.9 recovery: an e-form figure is confirmed by the data layer only when the number is exactly the one in the form', async () => {
  const labels = ['Form MGT-7 Annual Return', 'Total amount of paid up capital', 'Number of equity shares in issue', 'Turnover of the company'];
  const t = await setup({
    nodes: FIN([['frm', 'MGT-7.pdf', await labelledForm(labels, FORM_XML)]]),
    handler: () => interactionReply(answer(docOf('audited_financials'), [
      factOf('share_capital', 'standalone', '2015-03-31', 4.5, 'INR_crore', 1, 'Total amount of paid up capital 45000000'),
      factOf('share_capital', 'consolidated', '2015-03-31', 4.5000001, 'INR_crore', 1, 'Total amount of paid up capital 45000001'),
      factOf('revenue_from_operations', 'standalone', 'FY2014-15', 803.592488, 'INR_crore', 1, 'Turnover of the company 8035924884'),
    ])),
  });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    const first = (await t.store.get('res:frm')).facts;
    assert.ok(first.every((f) => f.status === 'unverified' && f.reason === 'quote_not_found'), JSON.stringify(first.map((f) => [f.status, f.reason])));
    t.cfg.ocr = true;
    const ocr = ocrStub('');
    await run(await t.mkCtx({ ocrOnly: true, ocrRun: ocr }));
    assert.equal(ocr.reads(), 0, 'the labels are text; nothing needs OCR');
    const facts = (await t.store.get('res:frm')).facts;
    const exact = facts.find((f) => f.scope === 'standalone' && f.metric === 'share_capital');
    assert.equal(exact.status, 'verified'); assert.equal(exact.via, 'data layer'); assert.match(exact.layerField, /tot(AmountPC|NumEquityShareIC)/, 'the form field that holds the number is named');
    const off = facts.find((f) => f.scope === 'consolidated');
    assert.equal(off.status, 'unverified', 'a number that differs from the form by one is not confirmed');
    const turnover = facts.find((f) => f.metric === 'revenue_from_operations');
    assert.equal(turnover.status, 'unverified', 'the form holds no such number');
    // the confirmed figure is stored, the others are in the inbox
    const r = await loadResolver(t.store);
    assert.ok(Object.values(r.facts).some((f) => f.metric === 'share_capital' && f.value === 4.5));
    assert.equal(r.inbox.filter((i) => i.kind === 'unverified_fact').length, 2);
  } finally { await t.close(); }
});
