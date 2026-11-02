import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../lib/config.js';
import { FileStore, RedisStore } from '../lib/store.js';
import { Limiter } from '../lib/limiter.js';
import { Drive } from '../lib/drive.js';
import { Gemini } from '../lib/gemini.js';
import { discover, runQueue, retryFailed, rebuild, loadResolver, requeueFormFiles, recheckParked, recheckStrict, recheckGrouped, recheckPeriods, requeueLockedFiles, FatalError } from '../lib/engine.js';
import { INBOX_COLUMNS, inboxRows, inboxBreakdown, inboxCountByFile } from '../lib/inbox.js';
import { buildRows, toCsv, dailyProgress } from '../lib/manifest.js';
import { fakeClock, makePdf, makeDocx, makeWorkbook, makeZip, makeXfaPdf, makeSignedEnvelope, FORM_XML, PNG, startMockDrive, startMockGemini, startMockRedis, interactionReply } from './helpers.js';

const FOLDER = 'application/vnd.google-apps.folder';
const PDF = 'application/pdf';
const silence = (fn) => async (...a) => { const o = console.log; console.log = () => {}; try { return await fn(...a); } finally { console.log = o; } };

const doc = (type, extra = {}) => ({ type, matches_expected: true, title: 'T ' + type, date: '2026-03-31', parties: ['RPEL'], entity: 'Rays Power Experts Limited', period_covered: 'FY2025-26', summary: 'Summary of ' + type, readable: true, note: null, ...extra });
const ans = (d, facts = [], records = [], flags = [], notes = []) => ({ doc: d, facts, records, notes, flags });
const fact = (metric, scope, period, value, unit, page, quote) => ({ metric, scope, period, value, unit, page, quote, confidence: 'high', entity: null });
const note = (topic, text, page, quote) => ({ topic, text, page, quote, confidence: 'high' });
const rec = (type, title, reference, date, page, quote, extra = {}) => ({ type, title, parties: [], reference, date, status: null, amount: null, amount_unit: null, attrs: [], page, quote, confidence: 'high', ...extra });

async function buildTree() {
  const fsPages = Array.from({ length: 260 }, (_, i) => {
    const n = i + 1;
    if (n === 5) return ['Revenue from operations Rs 120.50 crore for FY 2025-26 as per audited statement'];
    if (n === 98) return ['Total borrowings Rs 55.00 crore as on 31 March 2026 per the balance sheet'];
    if (n === 230) return ['Net worth Rs 40.00 crore as on 31 March 2026 per the balance sheet'];
    return [`Page ${n} of the audited financial statements, filler text so that a text layer exists here`];
  });
  const mk = (id, name, parent, mime, data, extra = {}) => ({ id, name, parent, mime, data, modified: '2026-01-01T00:00:00Z', ...extra });
  const folder = (id, name, parent) => ({ id, name, parent, mime: FOLDER });
  const inner2 = makeZip({ 'deep.txt': Buffer.from('Hearing next on 5 November 2099 before the High Court. Case No 55 of 2025 is listed.') });
  const nodes = [
    folder('F1', 'Financial Information', 'ROOT'),
    folder('F1a', 'Annual report and Audited Report for last 3 years', 'F1'),
    mk('fs', 'Audited FS.pdf', 'F1a', PDF, await makePdf(fsPages)),
    mk('notes', 'Notes.docx', 'F1a', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', makeDocx(['Contingent liabilities: income tax demand of Rs 2.50 crore disputed before CIT(A) for AY 2017-18'])),
    folder('F2', 'Financial Indebtedness', 'ROOT'),
    folder('F2a', 'Sanction letters', 'F2'),
    mk('sanc', 'IOB sanction.pdf', 'F2a', PDF, await makePdf([['Sanction letter. Cash credit limit Rs 25.00 crore. Interest 9.50 percent per annum.']])),
    mk('limits', 'limits.xls', 'F2a', 'application/vnd.ms-excel', makeWorkbook({ Sheet1: [['Lender', 'Facility', 'Limit'], ['IOB', 'Cash credit', 25], ['SBI', 'Term loan', 10]] }, 'biff8')),
    folder('F3', 'Capital Structure', 'ROOT'),
    mk('gdoc', 'Board minutes', 'F3', 'application/vnd.google-apps.document', Buffer.from('x'), { exportData: await makePdf([['Resolved that the Board approves the allotment of 77,90,000 shares at Rs 10 each.']]) }),
    folder('F4', 'Outstanding Litigations and Material Developments', 'ROOT'),
    folder('F4a', 'Litigations involving Company', 'F4'),
    folder('F4b', 'Tax litigations', 'F4a'),
    mk('short', 'shortcut to notice', 'F4b', 'application/vnd.google-apps.shortcut', null, { shortcutTo: 'notice' }),
    mk('notice', 'NOTICE_OF_DEMAND.pdf', 'F4b', PDF, await makePdf([['Income Tax Appeal No 123 of 2024 before CIT(A) demand Rs 2.5 crore for AY 2017-18']])),
    mk('zip', 'bundle.zip', 'F4b', 'application/zip', makeZip({
      'a/inner.pdf': await makePdf([['Appeal No 123 of 2024 filed on 12 June 2024 against the demand order of the Assessing Officer']]),
      'inner2.zip': inner2, '__MACOSX/._x': Buffer.from('j'),
    })),
    mk('png', 'scan.png', 'F4b', 'image/png', PNG),
    mk('mp4', 'clip.mp4', 'F4b', 'video/mp4', Buffer.from('video')),
  ];
  return nodes;
}

// What the pretend Gemini says, by file name.
function respond(call) {
  const n = call.name || '';
  const txt = call.userText;
  const range = /This call: pages (\d+)-(\d+) of (\d+)/.exec(txt);
  if (n === 'Audited FS.pdf') {
    const from = +range[1];
    const f = [];
    if (from === 1) f.push(fact('revenue_from_operations', 'standalone', 'FY2025-26', 120.5, 'INR_crore', 5, 'Revenue from operations Rs 120.50 crore for FY 2025-26'), fact('total_borrowings', 'standalone', '2026-03-31', 55, 'INR_crore', 98, 'Total borrowings Rs 55.00 crore as on 31 March 2026'));
    if (from === 96) f.push(fact('total_borrowings', 'standalone', '2026-03-31', 55, 'INR_crore', 3, 'Total borrowings Rs 55.00 crore as on 31 March 2026'));
    if (from === 191) f.push(fact('net_worth', 'standalone', '2026-03-31', 40, 'INR_crore', 40, 'Net worth Rs 40.00 crore as on 31 March 2026'));
    return interactionReply(ans(doc('audited_financials'), f));
  }
  if (n === 'Notes.docx') return interactionReply(ans(doc('financial_other'), [], [rec('contingent_liability', 'Income tax demand AY 2017-18', null, null, 1, 'income tax demand of Rs 2.50 crore disputed before CIT(A) for AY 2017-18', { amount: 2.5, amount_unit: 'INR_crore' })], [], [note('tax_matters', 'An income tax demand of Rs 2.50 crore for AY 2017-18 is disputed before the CIT(A).', 1, 'income tax demand of Rs 2.50 crore disputed before CIT(A)')]));
  if (n === 'IOB sanction.pdf') return interactionReply(ans(doc('sanction_letter'), [fact('sanctioned_limit', 'IOB cash credit', '2026-03-31', 25, 'INR_crore', 1, 'Cash credit limit Rs 25.00 crore')], [], [], [note('borrowings_and_security', 'The cash credit limit sanctioned by IOB is Rs 25 crore at 9.50 percent a year.', 1, 'Cash credit limit Rs 25.00 crore')]));
  if (n === 'limits.xls') return interactionReply(ans(doc('loan_other'), [fact('sanctioned_limit', 'IOB cash credit', '2026-03-31', 25, 'INR_crore', 1, 'IOB,Cash credit,25'), fact('sanctioned_limit', 'SBI term loan', '2026-03-31', 10, 'INR_crore', 1, 'SBI,Term loan,10')]));
  if (n === 'Board minutes.pdf' || n === 'Board minutes') return interactionReply(ans(doc('minutes'), [], [rec('resolution', 'Allotment approval', null, '2026-03-31', 1, 'the Board approves the allotment of 77,90,000 shares at Rs 10 each')]));
  if (/NOTICE_OF_DEMAND|shortcut to notice/.test(n)) return interactionReply(ans(doc('tax_notice_or_order'), [], [rec('tax_proceeding', 'IT appeal AY 2017-18', 'Appeal No 123 of 2024', '2024-06-12', 1, 'Income Tax Appeal No 123 of 2024 before CIT(A) demand Rs 2.5 crore', { amount: 2.5, amount_unit: 'INR_crore', attrs: [{ name: 'authority', value: 'CIT(A)' }] })]));
  if (n === 'inner.pdf') return interactionReply(ans(doc('pleading_or_reply'), [], [rec('tax_proceeding', 'Appeal 123/2024', 'Appeal No 123 of 2024', '2024-06-12', 1, 'Appeal No 123 of 2024 filed on 12 June 2024 against the demand order', { attrs: [{ name: 'stage', value: 'appeal filed' }] })]));
  if (n === 'deep.txt') return interactionReply(ans(doc('court_order'), [], [rec('litigation', 'Case 55/2025', '55 of 2025', null, 1, 'Hearing next on 5 November 2099 before the High Court. Case No 55 of 2025 is listed.', { attrs: [{ name: 'next_hearing', value: '2099-11-05' }] })], [{ kind: 'deadline', text: 'Hearing on 5 Nov 2099', page: 1, quote: null }]));
  if (n === 'scan.png') return interactionReply(ans(doc('legal_notice'), [], [rec('legal_notice', 'Notice on scan', null, null, 1, 'illegible', {})], [], [note('litigation_and_disputes', 'A legal notice is shown in this scanned image.', 1, 'illegible')]));
  return interactionReply(ans(doc('other')));
}

async function setup({ nodes, dailyCap = 450, handler = respond, clock = fakeClock(), cfgEnv = {}, storeFile, redis } = {}) {
  const drive = await startMockDrive('ROOT', nodes, { pageSize: 4 });
  const gem = await startMockGemini(handler);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'eng-'));
  const cfg = loadConfig({
    GEMINI_API_KEY: 'k', GEMINI_API_BASE: gem.url, GOOGLE_API_BASE: drive.url, GOOGLE_TOKEN_URL: drive.url + '/token',
    GOOGLE_CLIENT_ID: 'id', GOOGLE_CLIENT_SECRET: 'sec', GOOGLE_REFRESH_TOKEN: 'RT', GDRIVE_ROOT_FOLDER_ID: 'ROOT',
    GEMINI_DAILY_CAP: String(dailyCap), INGEST_STATE_FILE: storeFile || path.join(dir, 'store.json'), OCR_CHECK: 'off', ...cfgEnv,
  });
  const store = redis ? new RedisStore(redis.url, 'T') : new FileStore(cfg.stateFile);
  const mkCtx = async (extra = {}) => {
    const limiter = await new Limiter({ store, rpm: cfg.rpm, tpm: cfg.tpm, tpmUse: cfg.tpmUse, dailyCap: cfg.dailyCap, now: clock.now, sleep: clock.sleep }).init();
    return { cfg, store, drive: new Drive(cfg), gemini: new Gemini(cfg), limiter, now: clock.now, sleep: clock.sleep, ...extra };
  };
  const close = async () => { await drive.close(); await gem.close(); };
  return { drive, gem, cfg, store, clock, mkCtx, close, dir };
}

const run = silence(runQueue);
const disc = silence(discover);

test('discovery lists every file once, routes it, and records what will be skipped', async () => {
  const nodes = await buildTree();
  const t = await setup({ nodes });
  try {
    const ctx = await t.mkCtx();
    const d = await disc(ctx);
    assert.equal(d.added, 9); // fs notes sanc limits gdoc notice(+shortcut deduped) zip png mp4
    const files = await t.store.hgetall('files');
    const by = Object.fromEntries(Object.values(files).map((f) => [f.name.replace(/\.pdf$/, ''), f]));
    assert.equal(files.fs.recipe, 'financials');
    assert.equal(files.fs.priority, 1);
    assert.equal(files.sanc.recipe, 'debt');
    assert.equal(files.gdoc.kind, 'pdf');
    assert.equal(files.gdoc.recipe, 'corporate');
    assert.equal(files.mp4.status, 'skipped');
    assert.match(files.mp4.reason, /video\/audio/);
    assert.equal(files.zip.kind, 'zip');
    assert.equal(Object.values(files).filter((f) => /notice/i.test(f.name)).length, 1, 'shortcut and original are one file');
    assert.ok(by['Audited FS']);
    // listing is paged (4 per page) and covered the nested folders
    assert.ok(t.drive.log.lists >= 8);
    // second discovery changes nothing
    const d2 = await disc(await t.mkCtx());
    assert.deepEqual([d2.added, d2.updated, d2.gone, d2.reset], [0, 0, 0, 0]);
  } finally { await t.close(); }
});

test('full run: every file is sent once, a 260-page PDF goes in 3 windows, archives are opened, results are applied by rank', async () => {
  const nodes = await buildTree();
  const t = await setup({ nodes });
  try {
    const ctx = await t.mkCtx();
    await disc(ctx);
    const s = await run(ctx);
    // calls: fs 3, notes 1, sanc 1, limits 1, gdoc 1, notice 1, inner.pdf 1, deep.txt 1, png 1 = 11 ; zip + nested zip cost nothing
    assert.equal(t.gem.calls.length, 11, t.gem.calls.map((c) => c.name + '|' + (/This call: ([^.]*)\./.exec(c.userText) || [])[1]).join('\n'));
    assert.equal(s.callsThisRun, 11);
    assert.equal(s.callsToday, 11);
    assert.equal(s.totals.pending, 0);
    assert.equal(s.totals.failed, 0);
    assert.equal(s.totals.skipped, 1);
    assert.equal(s.archivesOpened, 2);
    const keys = t.gem.calls.map((c) => c.name + '|' + ((/This call: ([^.]*)\./.exec(c.userText) || [])[1] || ''));
    assert.equal(new Set(keys).size, keys.length, 'no file or window sent twice');
    // each call carries the file's path
    const fsCall = t.gem.calls.find((c) => c.name === 'Audited FS.pdf');
    assert.match(fsCall.userText, /Path: Financial Information\/Annual report and Audited Report for last 3 years/);
    // windows: 1-100, 96-195, 191-260
    const wins = t.gem.calls.filter((c) => c.name === 'Audited FS.pdf').map((c) => /pages (\d+)-(\d+) of 260/.exec(c.userText).slice(1, 3).join('-'));
    assert.deepEqual(wins.sort(), ['1-100', '191-260', '96-195']);
    // each window was sent as a PDF with the right page count
    // (checked in convert tests); here: the documents are base64 PDFs
    assert.ok(fsCall.body.input.some((p) => p.type === 'document' && p.mime_type === 'application/pdf'));

    const r = await loadResolver(t.store);
    const f = r.facts;
    assert.equal(f['revenue_from_operations|FY2025-26|rpel|standalone'].value, 120.5);
    assert.equal(f['revenue_from_operations|FY2025-26|rpel|standalone'].source.page, 5);
    assert.equal(f['net_worth|2026-03-31|rpel|standalone'].source.page, 230);
    assert.equal(f['total_borrowings|2026-03-31|rpel|standalone'].source.page, 98); // seen in two windows, stored once
    assert.equal(f['total_borrowings|2026-03-31|rpel|standalone'].also.length, 0);
    // sanction letter (rank 3) is the source; the spreadsheet (rank 5) with the same number is only an extra source
    const iob = f['sanctioned_limit|2026-03-31|rpel|iob cash credit'];
    assert.equal(iob.rank, 3);
    assert.match(iob.source.name, /IOB sanction/);
    assert.equal(iob.also.length, 1);
    assert.equal(f['sanctioned_limit|2026-03-31|rpel|sbi term loan'].value, 10);
    // the same appeal found in two files is one record with two sources
    const tp = Object.values(r.records.tax_proceeding);
    assert.equal(tp.length, 1);
    assert.equal(tp[0].sources.length, 2);
    assert.equal(tp[0].attrs.authority, 'CIT(A)');
    assert.equal(tp[0].attrs.stage, 'appeal filed');
    assert.equal(tp[0].amount_crore, 2.5);
    // record found inside the nested zip carries the full archive path
    const lit = Object.values(r.records.litigation)[0];
    assert.match(lit.sources[0].path, /bundle\.zip\/inner2\.zip\/deep\.txt$/);
    // image answers cannot be checked, so they are kept as "unverified" and nothing is claimed
    assert.equal(Object.values(r.records.legal_notice)[0].status, 'unverified');
    // flags that matter reached the inbox
    assert.ok(r.inbox.some((i) => i.kind === 'flag_deadline'));
    // files hash shows archive children
    const files = await t.store.hgetall('files');
    assert.ok(files['zip::a/inner.pdf']);
    assert.ok(files['zip::inner2.zip::deep.txt'] || files['zip::inner2.zip'].status === 'done');
    assert.equal(files['zip::inner2.zip'].depth, 1);
    assert.equal(files['zip::inner2.zip::deep.txt'].depth, 2);
    // free-text notes were stored with their source; the one read from a scanned image is marked unverified
    const noteList = Object.values(r.notes);
    assert.equal(noteList.length, 3);
    assert.equal(noteList.find((x) => x.topic === 'borrowings_and_security').status, 'verified');
    assert.equal(noteList.find((x) => x.topic === 'tax_matters').sources[0].page, 1);
    assert.equal(noteList.find((x) => x.topic === 'litigation_and_disputes').status, 'unverified');
    // the register row of each file carries its summary, company and counts
    assert.equal(files.sanc.summary, 'Summary of sanction_letter');
    assert.equal(files.sanc.entity, 'RPEL');
    assert.deepEqual(files.sanc.counts, { facts: 1, records: 0, notes: 1, flags: 0 });
    // first-pass progress is reported and remembered
    assert.equal(s.phase, 'steady');
    assert.equal(s.baseline.pending, 0);
    assert.equal(s.baseline.done, 11);
    assert.equal((await t.store.get('baseline')).total, 9);
    assert.ok((await t.store.get('baseline')).doneAt);
    assert.equal(s.notesStored, 3);
    // saved per-file results exist
    const saved = await t.store.get('res:fs');
    assert.ok(saved && Array.isArray(saved.notes));
    // nothing is queued, so a second run makes zero calls
    const before = t.gem.calls.length;
    const s2 = await run(await t.mkCtx());
    assert.equal(t.gem.calls.length, before);
    assert.equal(s2.callsThisRun, 0);
    assert.equal(s2.stopReason, 'queue finished');
  } finally { await t.close(); }
});

test('daily cap: stops at the cap, never splits a file across days unless it must, and finishes on the next quota day', async () => {
  const nodes = await buildTree();
  const clock = fakeClock('2026-10-26T08:00:00Z'); // 01:00 Pacific
  const t = await setup({ nodes, dailyCap: 5, clock });
  try {
    await disc(await t.mkCtx());
    const day = [];
    for (let d = 0; d < 6; d++) {
      const before = t.gem.calls.length;
      const s = await run(await t.mkCtx());
      day.push(t.gem.calls.length - before);
      assert.ok(t.gem.calls.length - before <= 5, `day ${d + 1} used ${t.gem.calls.length - before}`);
      assert.equal(s.callsToday, t.gem.calls.length - before);
      if (s.totals.pending === 0) break;
      assert.match(s.stopReason, /limit is used|waits for tomorrow/);
      clock.set(new Date(Date.parse('2026-10-27T08:00:00Z') + d * 86400000).toISOString());
    }
    assert.equal(t.gem.calls.length, 11);
    assert.ok(day[0] === 5, 'the first day uses the whole allowance: ' + day.join(','));
    const keys = t.gem.calls.map((c) => c.name + '|' + ((/This call: ([^.]*)\./.exec(c.userText) || [])[1] || ''));
    assert.equal(new Set(keys).size, keys.length, 'no call repeated across days');
    const last = await t.store.get('lastrun');
    assert.equal(last.totals.pending, 0);
  } finally { await t.close(); }
});

test('a file that needs more calls than are left today waits, while smaller files still use the rest', async () => {
  const nodes = await buildTree();
  const t = await setup({ nodes, dailyCap: 5 });
  try {
    await disc(await t.mkCtx());
    // use 3 of 5 calls with a small file set first
    const s = await run(await t.mkCtx(), undefined);
    assert.ok(s.callsToday <= 5);
    const files = await t.store.hgetall('files');
    // the 260-page file has been fully processed or is still pending, never half-done
    const res = await t.store.get('res:fs');
    const fsCalls = t.gem.calls.filter((c) => c.name === 'Audited FS.pdf').length;
    assert.ok(fsCalls === 0 || fsCalls === 3, 'big file is all-or-nothing within a day: ' + fsCalls);
    assert.equal(!!res, fsCalls === 3);
    assert.equal(files.fs.status, fsCalls === 3 ? 'done' : 'pending');
  } finally { await t.close(); }
});

test('the run stops at once when the budget is spent instead of fetching the rest of the queue', async () => {
  const nodes = await buildTree();
  const t = await setup({ nodes, dailyCap: 2 });
  try {
    await disc(await t.mkCtx());
    const s = await run(await t.mkCtx());
    assert.equal(s.callsToday, 2);
    const downloads = t.drive.log.downloads.length;
    assert.ok(downloads <= 6, 'only a few files were downloaded: ' + downloads);
    assert.match(s.stopReason, /call limit is used|waits for tomorrow/);
    // running again the same day does nothing at all
    const before = t.drive.log.downloads.length;
    const s2 = await run(await t.mkCtx());
    assert.equal(s2.callsThisRun, 0);
    assert.equal(t.drive.log.downloads.length, before);
  } finally { await t.close(); }
});

test('rate limits: never more than the set number of calls (11 by default) start in any 60 seconds', async () => {
  const nodes = await buildTree();
  const clock = fakeClock();
  const t = await setup({ nodes, clock });
  const stamps = [];
  try {
    await disc(await t.mkCtx());
    const ctx = await t.mkCtx();
    const orig = ctx.gemini.generate.bind(ctx.gemini);
    ctx.gemini.generate = async (...a) => { stamps.push(clock.now()); return orig(...a); };
    await run(ctx);
    assert.equal(stamps.length, 11);
    for (let i = 0; i < stamps.length; i++) {
      const inMinute = stamps.filter((x) => x >= stamps[i] && x < stamps[i] + 60000).length;
      assert.ok(inMinute <= ctx.cfg.rpm, `${inMinute} calls in one minute`);
    }
    assert.equal(ctx.cfg.rpm, 11);
    for (let i = 1; i < stamps.length; i++) assert.ok(stamps[i] - stamps[i - 1] >= 5440, 'calls are spaced at least 5.5 s apart');
  } finally { await t.close(); }
});

test('a "too many requests" answer from Google pauses the run, repeats the call, and makes the rest of the run slower', async () => {
  const nodes = [{ id: 'F', name: 'Capital Structure', parent: 'ROOT', mime: FOLDER }, ...['a.txt', 'b.txt', 'c.txt'].map((n, i) => ({ id: 'r' + i, name: n, parent: 'F', mime: 'text/plain', data: Buffer.from(`Document ${n}. Share capital of Rs 10 crore.`), modified: '2026-01-01T00:00:00Z' }))];
  const clock = fakeClock();
  let n = 0;
  const handler = () => (++n === 1
    ? { status: 429, json: { error: { message: 'Quota exceeded for metric generate_content_free_tier_input_token_count. Please retry in 25s.' } } }
    : interactionReply(ans(doc('other'))));
  const t = await setup({ nodes, handler, clock });
  const stamps = [];
  try {
    await disc(await t.mkCtx());
    const ctx = await t.mkCtx({ concurrency: 1 });
    const orig = ctx.gemini.generate.bind(ctx.gemini);
    ctx.gemini.generate = async (...a) => { stamps.push(clock.now()); return orig(...a); };
    const s = await run(ctx);
    assert.equal(s.totals.done, 3);
    assert.equal(s.totals.failed, 0);
    assert.equal(stamps.length, 4); // the told-off call is repeated once
    assert.ok(stamps[1] - stamps[0] >= 26000, `repeated after only ${stamps[1] - stamps[0]} ms`);
    assert.equal(s.pace.slowdowns, 1);
    // after that the calls are spaced 25% wider than the normal 60/rpm seconds
    const normal = 60000 / t.cfg.rpm;
    assert.ok(stamps[3] - stamps[2] >= normal * 1.25 - 20, `gap ${stamps[3] - stamps[2]} ms`);
  } finally { await t.close(); }
});

test('a "too many requests" answer that asks for a very long wait is treated like the daily limit: the run stops and the file stays queued', async () => {
  const nodes = textTree(['a.txt', 'b.txt']);
  const handler = (call) => (call.name === 'a.txt'
    ? { status: 429, json: { error: { message: 'Quota exceeded. Please retry in 7200s.' } } }
    : interactionReply(ans(doc('other'))));
  const t = await setup({ nodes, handler });
  try {
    await disc(await t.mkCtx());
    const started = t.clock.now();
    const s = await run(await t.mkCtx({ concurrency: 1 }));
    const files = await t.store.hgetall('files');
    assert.equal(files.t0.status, 'pending');
    assert.equal(files.t1.status, 'pending');
    assert.match(s.stopReason, /wait 120 minutes/);
    assert.ok(t.clock.now() - started < 300000, 'must not sleep for hours');
  } finally { await t.close(); }
});

test('the run summary carries a pace check: busiest minute and how far the token estimate had to be corrected', async () => {
  const nodes = textTree(['a.txt', 'b.txt', 'c.txt']);
  // every answer says it really used 60,000 input tokens, far more than our estimate for a short text file
  const handler = () => interactionReply(ans(doc('other')), { total_input_tokens: 60000, total_output_tokens: 200, total_tokens: 60200 });
  const t = await setup({ nodes, handler });
  try {
    await disc(await t.mkCtx());
    const s = await run(await t.mkCtx({ concurrency: 1 }));
    assert.equal(s.totals.done, 3);
    assert.equal(s.pace.scale, 4);
    assert.ok(s.pace.peakStarts >= 1 && s.pace.peakStarts <= t.cfg.rpm, `peak starts ${s.pace.peakStarts}`);
    assert.ok(s.pace.peakTokens > 60000, `peak tokens ${s.pace.peakTokens}`);
    assert.ok(s.pace.peakTokens <= 60200 * 3 + 1);
  } finally { await t.close(); }
});

// ----- failure handling -----
function textTree(names) {
  const mk = (id, name, data) => ({ id, name, parent: 'F', mime: 'text/plain', data: Buffer.from(data), modified: '2026-01-01T00:00:00Z' });
  return [{ id: 'F', name: 'Capital Structure', parent: 'ROOT', mime: FOLDER }, ...names.map((n, i) => mk('t' + i, n, `Document ${n}. Share capital of Rs 10 crore is stated here for the record.`))];
}
const okReply = (call) => interactionReply(ans(doc('other')));

test('bad JSON is retried, blocked answers fail for good, server errors are retried, and a daily 429 stops the run with the file still queued', async () => {
  const nodes = textTree(['a.txt', 'b.txt', 'c.txt', 'd.txt', 'e.txt']);
  const seen = {};
  const handler = (call) => {
    seen[call.name] = (seen[call.name] || 0) + 1;
    const n = seen[call.name];
    if (call.name === 'a.txt') return n === 1 ? interactionReply('this is not json') : okReply(call);
    if (call.name === 'b.txt') return { status: 200, json: { status: 'failed', errors: [{ message: 'blocked: safety' }] } };
    if (call.name === 'c.txt') return n <= 2 ? { status: 500, json: { error: { message: 'boom' } } } : okReply(call);
    if (call.name === 'd.txt') return { status: 429, json: { error: { message: 'Quota exceeded for requests per day' } } };
    return okReply(call);
  };
  const t = await setup({ nodes, handler });
  try {
    await disc(await t.mkCtx());
    const s = await run(await t.mkCtx({ concurrency: 1 }));
    const files = await t.store.hgetall('files');
    assert.equal(files.t0.status, 'done');                // a: retried once after bad JSON
    assert.equal(seen['a.txt'], 2);
    assert.equal(files.t1.status, 'failed');              // b: blocked, permanent
    assert.equal(files.t1.permanent, true);
    assert.equal(seen['b.txt'], 1);
    assert.equal(files.t2.status, 'done');                // c: two 500s then fine
    assert.equal(seen['c.txt'], 3);
    assert.equal(files.t3.status, 'pending');             // d: Google says the day is over
    assert.match(s.stopReason, /quota is used/);
    assert.equal(seen['d.txt'], 1);
    assert.equal(files.t4.status, 'pending');             // e: not started, waits for the next day
    assert.equal(seen['e.txt'], undefined);
    assert.equal(s.totals.failed, 1);
    assert.match(s.failures[0], /b\.txt/);
    // rebuild leaves everything consistent and uses no calls
    const before = t.gem.calls.length;
    const rb = await rebuild(t.store);
    assert.equal(rb.files, 2);
    assert.equal(t.gem.calls.length, before);
  } finally { await t.close(); }
});

test('a rejected key stops the whole run with a clear message; three refused requests in a row also stop it', async () => {
  const nodes = textTree(['a.txt', 'b.txt', 'c.txt', 'd.txt']);
  let t = await setup({ nodes, handler: () => ({ status: 400, json: { error: { message: 'API key not valid. Please pass a valid API key.' } } }) });
  try {
    await disc(await t.mkCtx());
    await assert.rejects(run(await t.mkCtx({ concurrency: 1 })), (e) => e instanceof FatalError && /rejected the key/.test(e.message) && !!e.summary);
    const files = await t.store.hgetall('files');
    assert.ok(Object.values(files).every((f) => f.status === 'pending'), 'no file was marked failed because of a bad key');
    assert.equal(t.gem.calls.length, 1);
  } finally { await t.close(); }
  t = await setup({ nodes, handler: () => ({ status: 400, json: { error: { message: 'Invalid JSON payload received. Unknown name "thinking_level"' } } }) });
  try {
    await disc(await t.mkCtx());
    await assert.rejects(run(await t.mkCtx({ concurrency: 1 })), (e) => e instanceof FatalError && /doctor/.test(e.message));
    assert.equal(t.gem.calls.length, 3);
  } finally { await t.close(); }
});

test('a truncated answer is retried on each half of the file; a file with no readable text fails without a call', async () => {
  const long = Array.from({ length: 800 }, (_, i) => `Line ${i} of the long text file with some words in it to fill the space.`).join('\n');
  const nodes = [
    { id: 'F', name: 'Capital Structure', parent: 'ROOT', mime: FOLDER },
    { id: 'big', name: 'big.txt', parent: 'F', mime: 'text/plain', data: Buffer.from(long), modified: 'x' },
    { id: 'empty', name: 'empty.docx', parent: 'F', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', data: makeDocx(['  ']), modified: 'x' },
  ];
  let first = true;
  const handler = (call) => {
    if (call.name === 'big.txt' && first) { first = false; return interactionReply('{"doc":', undefined, 'incomplete'); }
    return okReply(call);
  };
  const t = await setup({ nodes, handler });
  try {
    await disc(await t.mkCtx());
    const s = await run(await t.mkCtx({ concurrency: 1 }));
    const calls = t.gem.calls.filter((c) => c.name === 'big.txt');
    assert.equal(calls.length, 3, 'one cut-off call, then two halves');
    const files = await t.store.hgetall('files');
    assert.equal(files.big.status, 'done');
    assert.equal(files.empty.status, 'failed');
    assert.match(files.empty.error, /no readable text/);
    assert.equal(t.gem.calls.filter((c) => c.name === 'empty.docx').length, 0);
    assert.equal(s.callsThisRun, 3);
    assert.equal((await t.store.get('res:big')).windows, 1);
  } finally { await t.close(); }
});

test('a changed file is read again, only that file; a deleted file is marked gone; failed files can be re-queued', async () => {
  const nodes = textTree(['a.txt', 'b.txt', 'c.txt']);
  let failC = true;
  const handler = (call) => (call.name === 'c.txt' && failC ? { status: 200, json: { status: 'failed', errors: [{ message: 'blocked' }] } } : okReply(call));
  const t = await setup({ nodes, handler });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    assert.equal(t.gem.calls.length, 3);
    // change a.txt, delete b.txt
    const a = t.drive.nodes.get('t0');
    a.data = Buffer.from('New text for a. Share capital of Rs 12 crore.'); a.version = 2;
    t.drive.nodes.get('t1').parent = 'TRASH';
    const d = await disc(await t.mkCtx());
    assert.deepEqual([d.updated, d.gone], [1, 1]);
    failC = false;
    assert.equal(await retryFailed(t.store), 0, 'permanent failures are not re-queued automatically');
    const s = await run(await t.mkCtx());
    assert.equal(t.gem.calls.length, 4, 'only the changed file was sent again');
    assert.equal(t.gem.calls[3].name, 'a.txt');
    const files = await t.store.hgetall('files');
    assert.equal(files.t1.status, 'gone');
    assert.equal(s.totals.gone, 1);
  } finally { await t.close(); }
});

test('SKIP_PATHS is empty by default (everything is sent) and works when set', async () => {
  const nodes = textTree(['a.txt', 'secret.txt']);
  let t = await setup({ nodes });
  try {
    await disc(await t.mkCtx());
    const files = await t.store.hgetall('files');
    assert.ok(Object.values(files).every((f) => f.status === 'pending'));
  } finally { await t.close(); }
  t = await setup({ nodes, cfgEnv: { SKIP_PATHS: 'secret' } });
  try {
    await disc(await t.mkCtx());
    const files = await t.store.hgetall('files');
    assert.equal(files.t1.status, 'skipped');
    assert.equal(files.t0.status, 'pending');
  } finally { await t.close(); }
});

test('a run that crosses midnight Pacific reloads the day count instead of using yesterday\'s', async () => {
  const nodes = textTree(['a.txt', 'b.txt', 'c.txt']);
  const clock = fakeClock('2026-10-27T06:59:00Z'); // 23:59 Pacific on the 26th
  const t = await setup({ nodes, dailyCap: 2, clock });
  try {
    await disc(await t.mkCtx());
    const ctx = await t.mkCtx();
    ctx.limit = 2;
    const s1 = await run(ctx);
    assert.equal(s1.callsToday, 2);
    clock.set('2026-10-27T07:01:00Z'); // 00:01 Pacific on the 27th
    ctx.limit = undefined;
    const s2 = await run(ctx);                    // same Limiter object, no restart
    assert.equal(s2.callsToday, 1);
    assert.equal(t.gem.calls.length, 3);
  } finally { await t.close(); }
});

test('the whole flow also works through the Upstash store, and uses few commands', async () => {
  const nodes = await buildTree();
  const redis = await startMockRedis('T');
  const t = await setup({ nodes, redis });
  try {
    await disc(await t.mkCtx());
    const s = await run(await t.mkCtx());
    assert.equal(s.callsThisRun, 11);
    assert.equal(s.totals.pending, 0);
    const r = await loadResolver(t.store);
    assert.equal(r.facts['net_worth|2026-03-31|rpel|standalone'].value, 40);
    assert.equal(Object.values(r.records.tax_proceeding).length, 1);
    assert.equal(Object.keys(r.notes).length, 3, 'notes survive the round trip through the sharded Upstash keys');
    assert.ok(redis.log.every((c) => c[0] !== 'GET' || String(c[1]).startsWith('rpel:')));
    const perFile = redis.log.length / 12;
    console.error(`# upstash commands for 12 files / 11 calls: ${redis.log.length} (${perFile.toFixed(1)} per file)`);
    assert.ok(redis.log.length < 250, 'commands used: ' + redis.log.length);
    // a rebuilt state equals the live state
    const rb = await rebuild(t.store);
    assert.equal(rb.facts, Object.keys(r.facts).length);
  } finally { await t.close(); await redis.close(); }
});

// ----- v1.1: order of work, edits, removals, the file register -----
const capText = (name, n) => `Document ${name}. Share capital of Rs ${n} crore is stated here for the record.`;
function capHandler(say) {
  return (call) => {
    const n = say[call.name];
    return interactionReply(ans(doc('other'), [fact('paid_up_share_capital', null, '2026-03-31', n, 'INR_crore', 1, `Share capital of Rs ${n} crore`)], [], [],
      [note('capital_and_shareholding', `Statement from ${call.name} about the paid-up share capital of Rs ${n} crore.`, 1, `Share capital of Rs ${n} crore`)]));
  };
}
const CAP_KEY = 'paid_up_share_capital|2026-03-31|rpel|unspecified';
const newText = (id, name, text) => ({ id, name, parent: 'F', mime: 'text/plain', data: Buffer.from(text), modified: '2026-01-01T00:00:00Z' });

test('the first pass is finished completely before edited files and newly added files are touched', async () => {
  const nodes = textTree(['a.txt', 'b.txt', 'c.txt']);
  const t = await setup({ nodes, cfgEnv: { INGEST_CONCURRENCY: '1' } });
  try {
    const d0 = await disc(await t.mkCtx());
    assert.equal(d0.baseline, true);
    assert.equal((await t.store.get('baseline')).total, 3);
    const c1 = await t.mkCtx(); c1.limit = 1;
    await run(c1);
    assert.deepEqual(t.gem.calls.map((c) => c.name), ['a.txt']);
    // a.txt is edited and d.txt is added while b.txt and c.txt are still waiting
    const a = t.drive.nodes.get('t0'); a.data = Buffer.from('Edited a. Share capital of Rs 12 crore.'); a.version = 2;
    const d = newText('t3', 'd.txt', 'Document d. Share capital of Rs 10 crore is stated here for the record.');
    nodes.push(d); t.drive.nodes.set(d.id, d);
    const d1 = await disc(await t.mkCtx());
    assert.deepEqual([d1.baseline, d1.added, d1.updated], [false, 1, 1]);
    const files = await t.store.hgetall('files');
    assert.deepEqual([files.t0.batch, files.t1.batch, files.t3.batch], ['update', 'baseline', 'new']);
    assert.ok(files.t0.changedAt && files.t3.addedAt);
    assert.equal((await t.store.get('baseline')).total, 3, 'the remembered first-pass size does not change');
    const s = await run(await t.mkCtx());
    assert.deepEqual(t.gem.calls.map((c) => c.name), ['a.txt', 'b.txt', 'c.txt', 'a.txt', 'd.txt'], 'first pass, then the edited file, then the new file');
    assert.equal(s.phase, 'steady');
    assert.equal(s.totals.pending, 0);
  } finally { await t.close(); }
});

test('while the first pass is running the status says so and counts what is left', async () => {
  const nodes = textTree(['a.txt', 'b.txt', 'c.txt', 'd.txt']);
  const t = await setup({ nodes });
  try {
    await disc(await t.mkCtx());
    const c = await t.mkCtx(); c.limit = 3;
    const s = await run(c);
    assert.equal(s.phase, 'baseline');
    assert.deepEqual([s.baseline.total, s.baseline.done, s.baseline.pending], [4, 3, 1]);
    assert.deepEqual(s.pendingByBatch, { baseline: 1 });
    assert.equal(await t.store.get('baseline').then((b) => b.doneAt), undefined);
  } finally { await t.close(); }
});

test('a file that leaves Drive has its figures and notes withdrawn; when it returns it is read again', async () => {
  const nodes = textTree(['a.txt', 'b.txt']);
  const say = { 'a.txt': 10, 'b.txt': 10 };
  const t = await setup({ nodes, handler: capHandler(say) });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    let r = await loadResolver(t.store);
    assert.equal(r.facts[CAP_KEY].source.name, 'a.txt');
    assert.equal(r.facts[CAP_KEY].also.length, 1);
    assert.equal(Object.keys(r.notes).length, 2);
    // a.txt is removed
    t.drive.nodes.get('t0').parent = 'TRASH';
    assert.equal((await disc(await t.mkCtx())).gone, 1);
    const s = await run(await t.mkCtx());
    assert.equal(s.withdrawn, 1);
    assert.equal(t.gem.calls.length, 2, 'nothing is sent to Gemini for a removal');
    r = await loadResolver(t.store);
    assert.equal(r.facts[CAP_KEY].source.name, 'b.txt', 'the other file now supports the figure');
    assert.equal(r.facts[CAP_KEY].also.length, 0);
    assert.deepEqual(Object.values(r.notes).map((n) => n.sources[0].name), ['b.txt']);
    let files = await t.store.hgetall('files');
    assert.equal(files.t0.status, 'gone');
    assert.equal(files.t0.dropped, true);
    assert.equal(await t.store.get('res:t0'), null);
    // a second run does not withdraw it twice
    assert.equal((await run(await t.mkCtx())).withdrawn, 0);
    // it comes back unchanged: its data was withdrawn, so it is read again in the "edited later" round
    t.drive.nodes.get('t0').parent = 'F';
    await disc(await t.mkCtx());
    files = await t.store.hgetall('files');
    assert.deepEqual([files.t0.status, files.t0.batch, files.t0.dropped], ['pending', 'update', false]);
    await run(await t.mkCtx());
    assert.equal(t.gem.calls.length, 3);
    r = await loadResolver(t.store);
    assert.equal(Object.keys(r.notes).length, 2);
    assert.equal(r.facts[CAP_KEY].also.length + 1, 2, 'both files support the figure again');
  } finally { await t.close(); }
});

test('an edited file replaces what it said before; old figures and notes of that file do not linger', async () => {
  const nodes = textTree(['a.txt']);
  const say = { 'a.txt': 10 };
  const t = await setup({ nodes, handler: capHandler(say) });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    let r = await loadResolver(t.store);
    assert.equal(r.facts[CAP_KEY].value, 10);
    const before = Object.keys(r.notes);
    say['a.txt'] = 12;
    const a = t.drive.nodes.get('t0'); a.data = Buffer.from(capText('a.txt', 12)); a.version = 2;
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    r = await loadResolver(t.store);
    assert.equal(r.facts[CAP_KEY].value, 12);
    assert.equal(r.facts[CAP_KEY].history.length, 0, 'the old reading of the same file is not kept as history');
    assert.equal(Object.keys(r.notes).length, 1);
    assert.notDeepEqual(Object.keys(r.notes), before, 'the note was re-created from the new reading');
  } finally { await t.close(); }
});

test('the file register lists every file in work order with plain-word status, planned day and a CSV that Excel can open', async () => {
  const nodes = await buildTree();
  const t = await setup({ nodes });
  try {
    await disc(await t.mkCtx());
    let files = Object.values(await t.store.hgetall('files'));
    let rows = buildRows(files, { dailyCap: 5 });
    assert.equal(rows.length, 9);
    assert.equal(rows[0].name, 'Audited FS.pdf');
    assert.equal(rows[0].status, 'Waiting');
    assert.equal(rows[0].batch, 'First pass');
    assert.equal(rows[0].planned, 'Day 1');
    assert.equal(rows.filter((x) => x.planned === 'Day 1').length, 5);
    assert.equal(rows.filter((x) => x.planned === 'Day 2').length, 3);
    assert.equal(rows.find((x) => x.name === 'clip.mp4').status, 'Skipped');
    assert.deepEqual(rows.map((x) => x.no), [1, 2, 3, 4, 5, 6, 7, 8, 9]);

    await run(await t.mkCtx());
    files = Object.values(await t.store.hgetall('files'));
    rows = buildRows(files, { dailyCap: 450 });
    assert.equal(rows.length, 12, 'files found inside archives are listed too');
    const byName = Object.fromEntries(rows.map((x) => [x.name, x]));
    assert.equal(byName['Audited FS.pdf'].status, 'Analysis done');
    assert.equal(byName['Audited FS.pdf'].calls, 3);
    assert.equal(byName['Audited FS.pdf'].company, 'RPEL');
    assert.equal(byName['Audited FS.pdf'].figures, 3);
    assert.equal(byName['IOB sanction.pdf'].notes, 1);
    assert.match(byName['IOB sanction.pdf'].summary, /sanction_letter/);
    assert.match(byName['bundle.zip'].status, /Archive opened/);
    assert.equal(byName['deep.txt'].folder, 'Outstanding Litigations and Material Developments/Litigations involving Company/Tax litigations/bundle.zip/inner2.zip');
    assert.ok(rows.every((x) => x.planned === ''), 'nothing is waiting any more');
    assert.match(byName['Audited FS.pdf'].analysedOn, /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}$/);
    const days = dailyProgress(files);
    assert.equal(days.length, 1);
    assert.equal(days[0].files, 9, 'archives are not counted as analysed files');

    const csv = toCsv(rows);
    assert.equal(csv.charCodeAt(0), 0xfeff, 'byte-order mark so Excel reads UTF-8');
    const lines = csv.replace(/^\ufeff/, '').trim().split('\r\n');
    assert.equal(lines.length, 13);
    assert.match(lines[0], /^No\.,Round,Status,Planned day/);
    const tricky = toCsv([{ ...rows[0], name: 'Report, final "v2".pdf', summary: 'line one\nline two' }]);
    assert.match(tricky, /"Report, final ""v2""\.pdf"/);
    assert.match(tricky, /"line one\nline two"/);
  } finally { await t.close(); }
});

test('an edited file that is still waiting shows that in the register', () => {
  const rows = buildRows([{ id: 'x', name: 'x.pdf', path: 'P', status: 'pending', doneAt: '2026-10-26T10:00:00Z', kind: 'pdf', priority: 1, batch: 'update', nWindows: 2 }], { dailyCap: 450 });
  assert.equal(rows[0].status, 'Waiting (edited since last analysis)');
  assert.equal(rows[0].batch, 'Edited later');
  assert.equal(rows[0].planned, 'Day 1');
});


// ---------- version 1.2: MCA e-forms, the one-time re-queue, the inbox list ----------
const formNodes = async () => [
  { id: 'F3', name: 'Capital Structure', parent: 'ROOT', mime: FOLDER },
  { id: 'F3a', name: 'ROC docs', parent: 'F3', mime: FOLDER },
  { id: 'xfa', name: 'Form MGT-7.pdf', parent: 'F3a', mime: PDF, data: await makeXfaPdf(FORM_XML), modified: '2026-01-01T00:00:00Z' },
  { id: 'env', name: 'Copy of [16]_[30-Dec-2015]_Form MGT-7-311215.OCT.pdf', parent: 'F3a', mime: PDF, data: makeSignedEnvelope({ 'EFORMDATA/x/Form_MGT-7.pdf': await makeXfaPdf(FORM_XML) }), modified: '2026-01-01T00:00:00Z' },
];
const formHandler = (call) => interactionReply(ans(doc('roc_form'), [fact('paid_up_share_capital', null, '2015-03-31', 45000000, 'INR', 1, 'totAmountPC: 45000000')]));

test('MCA e-forms and their signed certified copies are read from the form data layer and their figures are checked against it', async () => {
  const t = await setup({ nodes: await formNodes(), handler: formHandler });
  try {
    const ctx = await t.mkCtx();
    await disc(ctx);
    const s = await run(ctx);
    assert.equal(s.totals.done, 2);
    assert.equal(s.totals.failed, 0);
    const files = await t.store.hgetall('files');
    assert.equal(files.xfa.status, 'done');
    assert.match(files.xfa.note, /Read from the form data layer/);
    assert.match(files.env.note, /signed form, data layer/);
    assert.equal(files.xfa.readable, true);
    const resolver = await loadResolver(t.store);
    const f = Object.values(resolver.facts).find((x) => x.metric === 'paid_up_share_capital');
    assert.equal(f.value, 4.5); // 4,50,00,000 rupees = 4.5 crore
    assert.equal(f.source.quote, 'totAmountPC: 45000000');
    assert.equal(f.also.length, 1, 'the second copy of the same figure is recorded as a second source');
    assert.equal(resolver.inbox.length, 0, 'the quote was found in the form data, so nothing went to the inbox');
  } finally { await t.close(); }
});

test('one-time re-queue: files that failed or came back empty because they were e-forms are put back once, others are left alone', async () => {
  const t = await setup({ nodes: await formNodes(), handler: formHandler });
  try {
    await disc(await t.mkCtx());
    const bad = 'PDF could not be read: Failed to parse PDF document (line:6684 col:627 offset=891704): No PDF header found';
    const files = await t.store.hgetall('files');
    await t.store.hset('files', {
      env: { ...files.env, status: 'failed', permanent: true, error: bad, tries: 3, calls: 0 },
      xfa: { ...files.xfa, status: 'done', doneAt: '2026-10-27T09:00:00Z', calls: 1, counts: { facts: 0, records: 0, notes: 0, flags: 1 }, summary: 'This document is an unrendered PDF placeholder stating Please wait.' },
      keep1: { id: 'keep1', name: 'a.pdf', path: 'x', kind: 'pdf', status: 'done', counts: { facts: 0, records: 0, notes: 2, flags: 0 }, summary: 'placeholder text but it has notes' },
      keep2: { id: 'keep2', name: 'b.pdf', path: 'x', kind: 'pdf', status: 'done', counts: { facts: 0, records: 0, notes: 0, flags: 0 }, summary: 'A board resolution about allotment.' },
      keep3: { id: 'keep3', name: 'c.pdf', path: 'x', kind: 'pdf', status: 'failed', permanent: true, error: 'PDF is password-protected' },
    });
    const all = await t.store.hgetall('files');
    assert.equal(await requeueFormFiles(t.store, all), 2);
    assert.equal(all.env.status, 'pending'); assert.equal(all.xfa.status, 'pending');
    assert.equal(all.env.permanent, false); assert.equal(all.xfa.doneAt, null);
    for (const k of ['keep1', 'keep2', 'keep3']) assert.notEqual(all[k].status, 'pending');
    assert.equal(await requeueFormFiles(t.store, all), 0, 'only once');
    const rows = buildRows(Object.values(all));
    assert.equal(rows.find((r) => r.name === 'Form MGT-7.pdf').status, 'Waiting');
    await t.store.set('migrated', { ...(await t.store.get('migrated')), locked1: 'x' }); // the lock re-queue (1.2.1) is tested separately
    // and the next run reads them
    const s = await run(await t.mkCtx());
    assert.equal(s.totals.pending, 0);
    assert.equal((await t.store.hgetall('files')).env.status, 'done');
  } finally { await t.close(); }
});

test('a run that finds old e-form failures re-queues them by itself', async () => {
  const t = await setup({ nodes: await formNodes(), handler: formHandler });
  try {
    await disc(await t.mkCtx());
    const files = await t.store.hgetall('files');
    await t.store.hset('files', { env: { ...files.env, status: 'failed', permanent: true, error: 'PDF could not be read: ... No PDF header found', tries: 3 } });
    const s = await run(await t.mkCtx());
    assert.equal(s.totals.failed, 0);
    assert.equal(s.totals.done, 2);
    assert.ok((await t.store.get('migrated')).formdata1);
  } finally { await t.close(); }
});

test('the inbox list explains each item in words, counts them by reason and by file, and opens in Excel', () => {
  const items = [
    { id: 'a', kind: 'unverified_fact', key: 'revenue_from_operations|FY2025-26|rpel|standalone', value: 120.5, unit: 'INR_crore', reason: 'quote_not_found', source: { fileId: 'f1', path: 'Financial Information/Audited FS.pdf', name: 'Audited FS.pdf', page: 5, quote: 'Revenue from operations, "12,05"' } },
    { id: 'b', kind: 'unverified_fact', key: 'net_worth|2026-03-31|rpel|unspecified', value: 40, unit: 'INR_crore', reason: 'quote_not_found', source: { fileId: 'f1', path: 'Financial Information/Audited FS.pdf', name: 'Audited FS.pdf', page: 9, quote: 'Net worth' } },
    { id: 'c', kind: 'conflict', key: 'total_borrowings|2026-03-31|rpel|standalone', value: 55, unit: 'INR_crore', current: { value: 50 }, reason: 'same-rank sources disagree', source: { fileId: 'f2', path: 'A/B/c.pdf', name: 'c.pdf', page: 2, quote: 'q' } },
    { id: 'd', kind: 'flag_deadline', value: 'Hearing on 5 Nov 2099', reason: 'deadline', source: { fileId: 'f2', path: 'A/B/c.pdf', name: 'c.pdf' } },
    { id: 'e', kind: 'unreadable_file', value: 'x', reason: 'roc_form', source: { fileId: 'f3', path: 'A/d.pdf', name: 'd.pdf' } },
  ];
  assert.deepEqual(inboxBreakdown(items)[0], { label: 'Figure not confirmed: quote not found on the page', count: 2 });
  assert.equal(inboxBreakdown(items).length, 4);
  assert.deepEqual(inboxCountByFile(items), { f1: 2, f2: 2, f3: 1 });
  const rows = inboxRows(items);
  const r = rows.find((x) => x.metric === 'total_borrowings');
  assert.equal(r.why, 'Two equally ranked sources give different numbers');
  assert.equal(r.current, 50); assert.equal(r.folder, 'A/B'); assert.equal(r.file, 'c.pdf'); assert.equal(r.scope, 'standalone');
  const csv = toCsv(rows, INBOX_COLUMNS);
  assert.ok(csv.startsWith('\ufeffWhy it is in the inbox,'));
  assert.match(csv, /"Revenue from operations, ""12,05"""/);
  // the file register shows the count per file and says plainly when a "done" file had nothing readable
  const reg = buildRows([
    { id: 'f1', name: 'Audited FS.pdf', path: 'F', kind: 'pdf', status: 'done', doneAt: '2026-10-27T10:00:00Z', counts: { facts: 3, records: 0, notes: 0, flags: 0 }, priority: 1 },
    { id: 'f3', name: 'd.pdf', path: 'A', kind: 'pdf', status: 'done', readable: false, doneAt: '2026-10-27T10:00:00Z', counts: { facts: 0, records: 0, notes: 0, flags: 1 }, priority: 2 },
  ], { inboxByFile: inboxCountByFile(items) });
  assert.equal(reg[0].inbox, 2);
  assert.equal(reg[1].status, 'Analysis done (nothing readable inside)');
});


// ---------- version 1.2.1: the one-time re-check of parked figures ----------
const recheckNodes = async () => [
  { id: 'F3', name: 'Capital Structure', parent: 'ROOT', mime: FOLDER },
  { id: 'sh', name: 'List of shareholders.txt', parent: 'F3', mime: 'text/plain', modified: '2026-01-01T00:00:00Z',
    data: Buffer.from('Folio,Shares,Name\n1201770100895458,90000,SURYA PRAKASH GUPTA\nPaid up share capital Rs. 12,05,00,000 at year end\nPaid up share capital 99 was typed wrongly here\n') },
  { id: 'mgt', name: 'Form MGT-7.pdf', parent: 'F3', mime: PDF, modified: '2026-01-01T00:00:00Z', data: await makePdf([['Form MGT-7 annual return. Paid up share capital Rs. 4,50,00,000 at year end.']]) },
  { id: 'sh7', name: 'Form SH-7.pdf', parent: 'F3', mime: PDF, modified: '2026-01-01T00:00:00Z', data: await makePdf([['Form SH-7 notice. Authorised capital Rs. 5,00,00,000 divided into shares.']]) },
  { id: 'afs', name: 'Audited FS.pdf', parent: 'F3', mime: PDF, modified: '2026-01-01T00:00:00Z', data: await makePdf([['Audited statements. Net worth Rs. 40.00 crore at year end.']]) },
];
function recheckHandler(seen) {
  return (call) => {
    seen[call.name] = (seen[call.name] || 0) + 1;
    if (call.name === 'List of shareholders.txt') {
      return interactionReply(ans(doc('shareholding_pattern'), [
        fact('shares_held', 'surya prakash gupta', '2024-09-30', 90000, 'shares', 1, '1201770100895458,90000,SURYA PRAKASH GUPTA'),
        fact('paid_up_share_capital', null, '2026-03-31', 12.05, 'INR_crore', 1, 'Paid up share capital Rs. 12,05,00,000 at year end'),
        fact('paid_up_share_capital', 'typo', '2026-03-31', 77, 'INR_crore', 1, 'Paid up share capital 99 was typed wrongly here'),
      ]));
    }
    if (call.name === 'Form MGT-7.pdf') {
      // first reading quotes something that is not on the page; the second reading (after the re-queue) quotes the page
      const quote = seen[call.name] === 1 ? 'totAmountPC: 45000000' : 'Paid up share capital Rs. 4,50,00,000 at year end';
      return interactionReply(ans(doc('roc_form'), [fact('paid_up_share_capital', null, '2026-03-31', 45000000, 'INR', 1, quote)]));
    }
    if (call.name === 'Form SH-7.pdf') return interactionReply(ans(doc('roc_form'), [fact('authorised_share_capital', null, '2026-03-31', 5, 'INR_crore', 1, 'Authorised capital Rs. 5,00,00,000 divided into shares')]));
    return interactionReply(ans(doc('audited_financials'), [fact('net_worth', 'standalone', '2026-03-31', 40, 'INR_crore', 1, 'Net worth: forty crore')]));
  };
}

test('version 1.2.1 re-checks parked figures once: confirms what the new check accepts, rebuilds, and re-queues only e-forms with an unfound quote', async () => {
  const seen = {};
  const t = await setup({ nodes: await recheckNodes(), handler: recheckHandler(seen) });
  try {
    await disc(await t.mkCtx());
    const s1 = await run(await t.mkCtx());
    assert.equal(s1.totals.done, 4);
    // Pretend the figures were parked by the old checker (version 1.2.0 refused them as "number not inside the quote").
    const files0 = await t.store.hgetall('files');
    const res = await t.store.get('res:sh');
    assert.equal(res.facts.length, 3);
    for (const f of res.facts) if (f.scope !== 'typo') assert.equal(f.status, 'verified', 'the new checker accepts them when they are first read');
    for (const f of res.facts) if (f.scope !== 'typo') { f.status = 'unverified'; f.reason = 'value_not_in_quote'; }
    await t.store.set('res:sh', res);
    await rebuild(t.store);
    let r0 = await loadResolver(t.store);
    assert.ok(!Object.values(r0.facts).some((f) => f.metric === 'shares_held'), 'parked, so not stored');
    await t.store.set('migrated', { formdata1: 'x' }); // as if only version 1.2 had run
    assert.equal(files0.mgt.status, 'done');
    // the MGT-7 and the audited statement both have a figure parked for "quote not found"
    for (const id of ['mgt', 'afs']) {
      const x = await t.store.get('res:' + id);
      assert.ok(x.facts.every((f) => f.status === 'verified' || f.reason === 'quote_not_found' || f.reason === 'value_not_in_quote'));
    }
    const mgt = await t.store.get('res:mgt');
    mgt.facts[0].status = 'unverified'; mgt.facts[0].reason = 'quote_not_found';
    await t.store.set('res:mgt', mgt);
    const afs = await t.store.get('res:afs');
    afs.facts[0].status = 'unverified'; afs.facts[0].reason = 'quote_not_found';
    await t.store.set('res:afs', afs);

    const files = await t.store.hgetall('files');
    const out = await recheckParked(t.store, files);
    assert.equal(out.fixed, 2);        // shares_held and the crore/rupee capital; the typed-wrongly one stays parked
    assert.equal(out.files, 1);
    assert.equal(out.requeued, 1);     // only Form MGT-7: an e-form with an unfound quote. Not the audited FS, not SH-7.
    assert.equal(files.mgt.status, 'pending');
    assert.equal(files.afs.status, 'done'); assert.equal(files.sh7.status, 'done'); assert.equal(files.sh.status, 'done');
    assert.match(files.mgt.note, /1\.2\.1/);
    const r1 = await loadResolver(t.store);
    const shares = Object.values(r1.facts).find((f) => f.metric === 'shares_held');
    assert.equal(shares.value, 90000);
    const cap = Object.values(r1.facts).filter((f) => f.metric === 'paid_up_share_capital' && f.source.fileId === 'sh');
    assert.equal(cap.length, 1); assert.equal(cap[0].value, 12.05);
    assert.ok(r1.inbox.some((i) => i.reason === 'value_not_in_quote' && i.value === 77), 'the wrong one is still in the inbox');
    assert.ok(!r1.inbox.some((i) => i.reason === 'value_not_in_quote' && i.value === 90000));
    const m = await t.store.get('migrated');
    assert.ok(m.recheck1 && m.formdata1 === 'x'); assert.equal(m.recheck1Fixed, 2); assert.equal(m.recheck1Requeued, 1);
    // only once
    const again = await recheckParked(t.store, await t.store.hgetall('files'));
    assert.equal(again.skipped, true); assert.equal(again.fixed, 0);

    // the next run reads the e-form again (and only that file)
    const before = { ...seen };
    const s2 = await run(await t.mkCtx());
    assert.equal(seen['Form MGT-7.pdf'], before['Form MGT-7.pdf'] + 1);
    assert.equal(seen['Form SH-7.pdf'], before['Form SH-7.pdf']);
    assert.equal(seen['Audited FS.pdf'], before['Audited FS.pdf']);
    assert.equal(s2.totals.pending, 0);
    const again2 = await t.store.get('res:mgt');
    assert.equal(again2.facts[0].status, 'verified', 'the second reading found its quote');
    assert.equal((await t.store.hgetall('files')).mgt.status, 'done');
  } finally { await t.close(); }
});

test('version 1.2.1: a run does the re-check by itself at its start, and a half finished attempt is completed by the next one', async () => {
  const seen = {};
  const t = await setup({ nodes: await recheckNodes(), handler: recheckHandler(seen) });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    const res = await t.store.get('res:sh');
    for (const f of res.facts) if (f.scope !== 'typo') { f.status = 'unverified'; f.reason = 'value_not_in_quote'; }
    await t.store.set('res:sh', res);
    await rebuild(t.store);
    // an earlier attempt corrected the saved results but stopped before rebuilding
    const fixedRes = await t.store.get('res:sh');
    for (const f of fixedRes.facts) if (f.scope !== 'typo') { f.status = 'verified'; f.reason = null; }
    await t.store.set('res:sh', fixedRes);
    await t.store.set('migrated', { formdata1: 'x', recheck1Started: '2026-10-28T08:00:00Z' });
    assert.ok(!Object.values((await loadResolver(t.store)).facts).some((f) => f.metric === 'shares_held'));
    await run(await t.mkCtx());
    const r = await loadResolver(t.store);
    assert.ok(Object.values(r.facts).some((f) => f.metric === 'shares_held' && f.value === 90000), 'the rebuild happened');
    assert.ok((await t.store.get('migrated')).recheck1);
  } finally { await t.close(); }
});

test('rebuild keeps the "file too long, only part was read" items in the inbox', async () => {
  const t = await setup({ nodes: await recheckNodes() });
  try {
    await t.store.hset('files', { p1: { id: 'p1', name: 'big.pdf', path: 'X', kind: 'pdf', status: 'done', priority: 1, recipe: 'corporate', batch: 'first' } });
    await t.store.set('res:p1', { id: 'p1', path: 'X/big.pdf', doc: doc('other'), facts: [], records: [], notes: [], flags: [], partial: true, note: 'Only the first 300 pages were read' });
    await rebuild(t.store);
    const r = await loadResolver(t.store);
    assert.equal(r.inbox.filter((i) => i.kind === 'partial_file').length, 1);
  } finally { await t.close(); }
});


// ---------- version 1.2.1: PDFs with only an edit/copy lock ----------
const lockedPdf = (name) => fs.readFileSync(new URL(`./fixtures/${name}`, import.meta.url));
const lockedNodes = () => [
  { id: 'F1', name: 'Financial Information', parent: 'ROOT', mime: FOLDER },
  { id: 'F1a', name: 'ITR Rays', parent: 'F1', mime: FOLDER },
  { id: 'itr', name: 'Rays Computation.pdf', parent: 'F1a', mime: PDF, data: lockedPdf('locked-owner-rc4.pdf'), modified: '2026-01-01T00:00:00Z' },
  { id: 'pw', name: 'Needs a password.pdf', parent: 'F1a', mime: PDF, data: lockedPdf('locked-password.pdf'), modified: '2026-01-01T00:00:00Z' },
];
const lockedHandler = (call) => interactionReply(ans(doc('tax_return'), [fact('profit_before_tax', 'standalone', 'FY2023-24', 38877951, 'INR', 1, 'Profit as per Profit and Loss account 38877951 rupees')]));

test('a PDF with only an edit/copy lock is read (its figure is checked against its text); one that needs a password fails before any Gemini call', async () => {
  const calls = [];
  const t = await setup({ nodes: lockedNodes(), handler: (c) => { calls.push(c.name); return lockedHandler(c); } });
  try {
    await disc(await t.mkCtx());
    const s = await run(await t.mkCtx());
    const files = await t.store.hgetall('files');
    assert.equal(files.itr.status, 'done');
    assert.match(files.itr.note, /edit\/copy lock/);
    assert.equal(files.pw.status, 'failed');
    assert.match(files.pw.error, /password-protected/);
    assert.deepEqual(calls, ['Rays Computation.pdf'], 'the password-protected file cost no Gemini call');
    const r = await loadResolver(t.store);
    const f = Object.values(r.facts).find((x) => x.metric === 'profit_before_tax');
    assert.equal(f.value, 3.887795); // rupees to crore, kept to 6 decimals
    assert.equal(r.inbox.filter((i) => i.kind === 'unverified_fact').length, 0, 'the quote was found in the text of the locked PDF');
    assert.equal(s.totals.failed, 1);
  } finally { await t.close(); }
});

test('one-time re-queue: PDFs that failed as "password-protected" are put back once so the lock fix can read them', async () => {
  const t = await setup({ nodes: lockedNodes(), handler: lockedHandler });
  try {
    await disc(await t.mkCtx());
    const files = await t.store.hgetall('files');
    const bad = { status: 'failed', permanent: true, tries: 1, error: 'PDF is password-protected' };
    await t.store.hset('files', {
      itr: { ...files.itr, ...bad },
      other: { id: 'other', name: 'z.pdf', path: 'x', kind: 'pdf', status: 'failed', permanent: true, error: 'PDF could not be read: Failed to parse PDF document' },
      docx: { id: 'docx', name: 'q.docx', path: 'x', kind: 'docx', status: 'failed', permanent: true, error: 'file is password-protected' },
    });
    const all = await t.store.hgetall('files');
    assert.equal(await requeueLockedFiles(t.store, all), 1);
    assert.equal(all.itr.status, 'pending'); assert.equal(all.itr.permanent, false); assert.equal(all.itr.error, null);
    assert.equal(all.other.status, 'failed'); assert.equal(all.docx.status, 'failed');
    assert.equal(await requeueLockedFiles(t.store, all), 0, 'only once');
    assert.equal((await t.store.get('migrated')).locked1Files, 1);
    const s = await run(await t.mkCtx());
    assert.equal((await t.store.hgetall('files')).itr.status, 'done');
    assert.equal(s.totals.done >= 1, true);
  } finally { await t.close(); }
});


// ---------- version 1.2.4: the one-time check of saved figures with the improved quote check ----------
test('version 1.2.4 re-checks saved figures once: parks what was confirmed through a piece of a grouped number, confirms XBRL fractions, re-queues only files with a quote the new check can find', async () => {
  const seen = {};
  const t = await setup({ nodes: await recheckNodes(), handler: recheckHandler(seen) });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    const sh = await t.store.get('res:sh');
    const base = sh.facts.find((f) => f.metric === 'paid_up_share_capital' && f.status === 'verified');
    assert.ok(base);
    const wrong = { ...base, metric: 'authorised_share_capital', scope: 'unspecified', key: 'authorised_share_capital|2014-09-30|rpel|unspecified', period: '2014-09-30', value: 50, rawValue: 50, unit: 'INR_crore', rawUnit: 'INR_crore',
      quote: 'Authorized Share Capital shall be Rs. 5,00,00,000 (Rupees Five Crore) divided into 50,00,000 Equity Share of Rs 10/- each', status: 'verified', reason: null };
    const frac = { ...base, metric: 'holding_percent', scope: 'rahul gupta', key: 'holding_percent|2014-03-31|rpel|rahul gupta', period: '2014-03-31', value: 0.7, rawValue: 0.7, unit: 'percent', rawUnit: 'percent',
      quote: 'PercentageOfShareholdingInCompany [at 2014-03-31]: 0.7 Pure', status: 'unverified', reason: 'value_not_in_quote' };
    sh.facts.push(wrong, frac);
    await t.store.set('res:sh', sh);
    const mgt = await t.store.get('res:mgt');
    mgt.facts[0].status = 'unverified'; mgt.facts[0].reason = 'quote_not_found'; mgt.facts[0].quote = '45000000';   // a bare number: the new check can find it
    await t.store.set('res:mgt', mgt);
    const afs = await t.store.get('res:afs');
    afs.facts[0].status = 'unverified'; afs.facts[0].reason = 'quote_not_found';                                   // a sentence: nothing new for it
    await t.store.set('res:afs', afs);
    await t.store.set('migrated', { recheck1: 'x', formdata1: 'x' });
    await rebuild(t.store);
    // a file that failed only because it has a .pdf name but is not a PDF is read again; any other failure stays failed
    await t.store.hset('files', {
      bad: { id: 'bad', name: 'Hearing Notice.pdf', path: 'L', kind: 'pdf', status: 'failed', error: 'The file is not a readable PDF (no PDF header, and no signed form inside it)', tries: 3, permanent: true, priority: 9, recipe: 'general', batch: 'first' },
      oth: { id: 'oth', name: 'Other.pdf', path: 'L', kind: 'pdf', status: 'failed', error: 'Google refused the file', tries: 3, permanent: true, priority: 9, recipe: 'general', batch: 'first' },
    });

    const files = await t.store.hgetall('files');
    const out = await recheckStrict(t.store, files);
    assert.equal(files.bad.status, 'pending'); assert.equal(files.bad.tries, 0); assert.equal(files.oth.status, 'failed');
    assert.equal(out.demoted, 1, 'the 50 crore taken out of 50,00,000');
    assert.equal(out.promoted, 1, '0.7 Pure');
    assert.equal(out.requeued, 2, 'Form MGT-7 and the misnamed notice');
    assert.equal(files.mgt.status, 'pending'); assert.equal(files.afs.status, 'done'); assert.equal(files.sh.status, 'done');
    assert.match(files.mgt.note, /1\.2\.4/);
    const x = await t.store.get('res:sh');
    const w = x.facts.find((f) => f.metric === 'authorised_share_capital'), p = x.facts.find((f) => f.metric === 'holding_percent');
    assert.equal(w.status, 'unverified'); assert.equal(w.reason, 'value_not_in_quote');
    assert.equal(p.status, 'verified'); assert.equal(p.value, 70);
    const r = await loadResolver(t.store);
    assert.ok(!Object.values(r.facts).some((f) => f.metric === 'authorised_share_capital' && f.value === 50), '50 crore is no longer stored (the 5 crore of Form SH-7 is)');
    assert.ok(Object.values(r.facts).some((f) => f.metric === 'holding_percent' && f.value === 70), 'stored as 70 percent');
    assert.ok(r.inbox.some((i) => i.reason === 'value_not_in_quote' && i.value === 50));
    const m = await t.store.get('migrated');
    assert.ok(m.strict1 && m.recheck1 === 'x'); assert.equal(m.strict1Demoted, 1); assert.equal(m.strict1Promoted, 1); assert.equal(m.strict1Requeued, 2);
    // only once
    const again = await recheckStrict(t.store, await t.store.hgetall('files'));
    assert.equal(again.skipped, true);
  } finally { await t.close(); }
});

test('version 1.2.4: a half finished attempt is completed by the next run, and a clipped quote is never parked for a number that may have been cut off', async () => {
  const seen = {};
  const t = await setup({ nodes: await recheckNodes(), handler: recheckHandler(seen) });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    const sh = await t.store.get('res:sh');
    const base = sh.facts.find((f) => f.metric === 'paid_up_share_capital' && f.status === 'verified');
    const long = { ...base, scope: 'long', key: base.key + '|long', value: 77, rawValue: 77, quote: 'x'.repeat(295) + ' 12,05,00,000', status: 'verified', reason: null };
    sh.facts.push(long);
    await t.store.set('res:sh', sh);
    // an earlier attempt corrected the saved results (parked the wrong one) but stopped before rebuilding
    const wrong = { ...base, metric: 'authorised_share_capital', scope: 'unspecified', key: 'authorised_share_capital|2014-09-30|rpel|unspecified', period: '2014-09-30', value: 50, rawValue: 50, unit: 'INR_crore', rawUnit: 'INR_crore',
      quote: 'Rs. 5,00,00,000 divided into 50,00,000 shares', status: 'unverified', reason: 'value_not_in_quote' };
    sh.facts.push(wrong);
    await t.store.set('res:sh', sh);
    await t.store.set('migrated', { recheck1: 'x', formdata1: 'x', strict1Started: '2026-10-28T08:00:00Z' });
    const out = await recheckStrict(t.store, await t.store.hgetall('files'));
    assert.equal(out.demoted, 0, 'the clipped quote is left alone');
    const r = await loadResolver(t.store);
    assert.ok(r.inbox.some((i) => i.reason === 'value_not_in_quote' && i.value === 50), 'the retry rebuilt the stored figures');
    assert.ok((await t.store.get('migrated')).strict1);
  } finally { await t.close(); }
});

// ---------- scanned pages: the free OCR check (version 1.2.5) ----------
async function ocrNodes() {
  const mk = (id, name, parent, mime, data) => ({ id, name, parent, mime, data, modified: '2026-01-01T00:00:00Z' });
  const folder = (id, name, parent) => ({ id, name, parent, mime: FOLDER });
  return [
    folder('F1', 'Financial Information', 'ROOT'),
    folder('F1a', 'Annual report and Audited Report for last 3 years', 'F1'),
    mk('scan', 'Scanned FS.pdf', 'F1a', PDF, await makePdf([[], [], [], [], []], { blank: true })),                             // 5 pages, no text layer
    mk('dig', 'Digital FS.pdf', 'F1a', PDF, await makePdf([['Page 1 of the digital statements with a real text layer in it, long enough to count'], ['Page 2 of the digital statements with a real text layer in it, long enough to count']])),
    folder('F4', 'Outstanding Litigations and Material Developments', 'ROOT'),
    mk('png', 'scan.png', 'F4', 'image/png', PNG),
  ];
}
function ocrHandler(call) {
  const n = call.name;
  if (n === 'Scanned FS.pdf') {
    return interactionReply(ans(doc('audited_financials'), [
      fact('revenue_from_operations', 'standalone', 'FY2025-26', 120.5, 'INR_crore', 2, 'Revenue from operations Rs. 120.50 crore'),           // on page 2 of the OCR text
      fact('total_borrowings', 'standalone', '2026-03-31', 55, 'INR_crore', 3, 'Total borrowings Rs 55.00 crore as on 31 March 2026'),   // the page says something else
      fact('net_worth', 'standalone', '2026-03-31', 40, 'INR_crore', 5, 'Net worth Rs 40.00 crore as on 31 March 2026'),                // page 5 and its neighbour cannot be read at all
    ], [rec('contingent_liability', 'Income tax demand AY 2017-18', null, null, 2, 'income tax demand of Rs 2.50 crore disputed before CIT(A)', { amount: 2.5, amount_unit: 'INR_crore' })], [],
    [note('tax_matters', 'An income tax demand of Rs 2.50 crore for AY 2017-18 is disputed before the CIT(A).', 2, 'income tax demand of Rs 2.50 crore disputed before CIT(A)')]));
  }
  if (n === 'Digital FS.pdf') return interactionReply(ans(doc('audited_financials'), [fact('total_borrowings', 'consolidated', '2025-03-31', 99, 'INR_crore', 1, 'Total borrowings Rs 99.00 crore as on 31 March 2025')]));
  if (n === 'scan.png') return interactionReply(ans(doc('legal_notice'), [], [rec('legal_notice', 'Notice on scan', null, null, 1, 'illegible', {})], [], [note('litigation_and_disputes', 'A legal notice is shown in this scanned image.', 1, 'illegible')]));
  return interactionReply(ans(doc('other')));
}
const OCR_PAGES = {
  1: '\n \n',
  2: 'STATEMENT OF PROFIT AND LOSS\nRevenue from operations Rs. 120.50 crore\nNote 14: an income tax demand of Rs 2.50 crore disputed before CIT(A) for AY 2017-18\n',
  3: 'BALANCE SHEET\nTotal borrowings Rs 56.00 crore as on 31 March 2026\nOther liabilities and provisions of the company\n',
};
function pretendOcr({ missing = false } = {}) {
  const calls = [];
  const run = async (cmd, args) => {
    calls.push([cmd, ...args]);
    if (missing) throw new Error('ENOENT');
    if (cmd === 'tesseract' && args[0] !== '--version') {
      const m = /p(\d+)\.png$/.exec(args[0]);
      return { stdout: m ? (OCR_PAGES[+m[1]] ?? '') : 'LEGAL NOTICE\nthe stamp on the page is illegible\n' };
    }
    return { stdout: '', stderr: '' };
  };
  run.calls = calls;
  run.reads = () => calls.filter((c) => c[0] === 'tesseract' && c[1] !== '--version').length;
  return run;
}

test('version 1.2.5: figures from scanned pages are checked against OCR text at the end of a run, and what is not on the page stays in the inbox with a clear reason', async () => {
  const t = await setup({ nodes: await ocrNodes(), handler: ocrHandler });
  try {
    await disc(await t.mkCtx());
    t.cfg.ocr = false;                                  // as in version 1.2.4: nothing checks the scanned pages
    await run(await t.mkCtx());
    let r = await loadResolver(t.store);
    const parked = (reason) => r.inbox.filter((i) => i.kind === 'unverified_fact' && i.reason === reason);
    assert.equal(parked('no_text_layer').length, 3, 'all three figures of the scanned file wait');
    assert.equal(parked('quote_not_found').length, 1, 'and the digital file has one whose quote is not on its page');
    assert.equal((await t.store.get('res:png')).records[0].reason, 'image_not_checkable');
    const callsBefore = t.gem.calls.length;

    // now the check: only this, no Gemini call and no Drive listing
    t.cfg.ocr = true;
    const ocrRun = pretendOcr();
    const s = await run(await t.mkCtx({ ocrOnly: true, ocrRun }));
    assert.equal(t.gem.calls.length, callsBefore, 'no Gemini call');
    assert.match(s.stopReason, /scanned-page check/);
    assert.ok(s.ocr && s.ocr.files === 3 && s.ocr.confirmed >= 4, JSON.stringify(s.ocr));
    // the scanned file
    const x = await t.store.get('res:scan');
    const by = Object.fromEntries(x.facts.map((f) => [f.metric, f]));
    assert.equal(by.revenue_from_operations.status, 'verified'); assert.equal(by.revenue_from_operations.via, 'ocr'); assert.equal(by.revenue_from_operations.page, 2);
    assert.equal(by.total_borrowings.status, 'unverified'); assert.equal(by.total_borrowings.reason, 'ocr_no_match', 'the page says 56.00, not 55.00');
    assert.equal(by.net_worth.status, 'unverified'); assert.equal(by.net_worth.reason, 'ocr_no_text', 'pages 4 and 5 gave no text at all');
    assert.equal(x.records[0].status, 'verified'); assert.equal(x.notes[0].status, 'verified');
    r = await loadResolver(t.store);
    const stored = Object.values(r.facts).find((f) => f.metric === 'revenue_from_operations');
    assert.equal(stored.value, 120.5, 'the confirmed figure is stored now');
    assert.ok(r.inbox.some((i) => i.reason === 'ocr_no_match' && i.value === 55));
    assert.ok(!r.inbox.some((i) => i.reason === 'no_text_layer'));
    assert.ok(Object.values(r.records.contingent_liability || {}).some((c) => c.status === 'verified'));
    // the picture file
    const png = await t.store.get('res:png');
    assert.equal(png.records[0].status, 'verified'); assert.equal(png.records[0].via, 'ocr');
    // the digital file: its page has a text layer, the quote is simply not there. Left alone, and nothing was read from it
    const dig = await t.store.get('res:dig');
    assert.equal(dig.facts[0].reason, 'quote_not_found');
    const files = await t.store.hgetall('files');
    for (const id of ['scan', 'dig', 'png']) assert.ok(files[id].ocrAt, `${id} is marked as checked`);
    assert.match(files.scan.note, /Scanned-page check \(OCR\): 3 confirmed, 1 not found on the page, 1 on pages that could not be read/);
    // the 5 pages of the scanned file + the picture were read, never the digital file
    assert.equal(ocrRun.reads(), 6);

    // a second run (and the register) does not read anything again
    const s2 = await run(await t.mkCtx({ ocrOnly: true, ocrRun }));
    assert.equal(ocrRun.reads(), 6);
    assert.equal(s2.ocr.files, 0);

    // reading the file with Gemini again starts a new check
    await t.store.hset('files', { scan: { ...files.scan, status: 'pending', doneAt: null } });
    await run(await t.mkCtx({ ocrRun }));
    assert.ok(ocrRun.reads() > 6);
    assert.ok((await t.store.hgetall('files')).scan.ocrAt);
    // the file register shows the remark
    const rows = buildRows(Object.values(await t.store.hgetall('files')), { inboxByFile: {} });
    assert.match(rows.find((x) => x.name === 'Scanned FS.pdf').remark, /Scanned-page check/);
  } finally { await t.close(); }
});

test('version 1.2.5: when the OCR programs are missing, the run says so, changes nothing, and the files are checked at a later run; OCR_CHECK=off never touches them', async () => {
  const t = await setup({ nodes: await ocrNodes(), handler: ocrHandler });
  try {
    await disc(await t.mkCtx());
    t.cfg.ocr = true; t.cfg.ocrInstall = false;
    const none = pretendOcr({ missing: true });
    const s = await run(await t.mkCtx({ ocrRun: none }));
    assert.ok(s.ocr.unavailable && /not installed/.test(s.ocr.unavailable));
    assert.equal(s.ocr.files, 0);
    assert.ok(s.ocr.filesLeft >= 3);
    let files = await t.store.hgetall('files');
    assert.ok(!files.scan.ocrAt && !files.png.ocrAt, 'not marked, so they are tried again');
    assert.equal((await t.store.get('res:scan')).facts[0].reason, 'no_text_layer');
    // the same run with the programs there
    const ok = pretendOcr();
    const s2 = await run(await t.mkCtx({ ocrRun: ok }));
    assert.ok(s2.ocr.files >= 3 && s2.ocr.confirmed >= 4);
    // switched off: nothing is looked at
    const t2 = await setup({ nodes: await ocrNodes(), handler: ocrHandler, cfgEnv: { OCR_CHECK: 'off' } });
    try {
      await disc(await t2.mkCtx());
      const off = pretendOcr();
      const s3 = await run(await t2.mkCtx({ ocrRun: off }));
      assert.equal(off.calls.length, 0);
      assert.equal(s3.ocr.files, 0);
    } finally { await t2.close(); }
  } finally { await t.close(); }
});

test('version 1.2.5: a time limit stops the check between files, and it carries on at the next run', async () => {
  const t = await setup({ nodes: await ocrNodes(), handler: ocrHandler });
  try {
    await disc(await t.mkCtx());
    t.cfg.ocr = false;
    await run(await t.mkCtx());
    t.cfg.ocr = true; t.cfg.ocrMinutes = 1;
    // every OCR page takes 90 seconds on the pretend clock, so the one-minute limit ends the check after the first file
    const slow = pretendOcr();
    const clock = t.clock;
    const inner = slow;
    const run2 = async (cmd, args) => { if (cmd === 'tesseract' && args[0] !== '--version') clock.advance(90000); return inner(cmd, args); };
    run2.calls = inner.calls;
    const s = await run(await t.mkCtx({ ocrOnly: true, ocrRun: run2 }));
    assert.ok(s.ocr.files >= 1 && s.ocr.filesLeft >= 1, JSON.stringify(s.ocr));
    const marked = Object.values(await t.store.hgetall('files')).filter((f) => f.ocrAt).length;
    assert.ok(marked < 3);
    t.cfg.ocrMinutes = 25;
    const s2 = await run(await t.mkCtx({ ocrOnly: true, ocrRun: pretendOcr() }));
    assert.ok(s2.ocr.files >= 1);
    assert.equal(Object.values(await t.store.hgetall('files')).filter((f) => f.ocrAt).length, 3);
  } finally { await t.close(); }
});

const realOcr = await (await import('../lib/ocr.js')).ocrTools({ install: false }).then((r) => r.ok);
test('version 1.2.5 with the real tesseract: a scanned balance sheet (a picture inside a PDF) gets its figures confirmed from the page, and a misread digit does not', { skip: realOcr ? false : 'tesseract / pdftoppm are not installed here' }, async () => {
  const { PDFDocument } = await import('pdf-lib');
  const png = fs.readFileSync(new URL('./fixtures/scan-balance-sheet.png', import.meta.url));
  const d = await PDFDocument.create();
  const img = await d.embedPng(png);
  d.addPage([595, 842]).drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
  const scanned = Buffer.from(await d.save());
  const nodes = [
    { id: 'F1', name: 'Financial Information', parent: 'ROOT', mime: FOLDER },
    { id: 'F1a', name: 'Annual report and Audited Report for last 3 years', parent: 'F1', mime: FOLDER },
    { id: 'bs', name: 'Balance sheet scan.pdf', parent: 'F1a', mime: PDF, data: scanned, modified: '2026-01-01T00:00:00Z' },
  ];
  const handler = () => interactionReply(ans(doc('audited_financials'), [
    fact('reserves_and_surplus', 'standalone', '2022-03-31', 22.1671105, 'INR_crore', 1, 'Reserves and Surplus 22,16,71,105 17,02,45,201'),
    fact('total_borrowings', 'standalone', '2022-03-31', 25.1067201, 'INR_crore', 1, 'Total Borrowings 25,10,67,201'),   // one digit misread by "Gemini"
  ]));
  const t = await setup({ nodes, handler, cfgEnv: { OCR_CHECK: 'on' } });
  try {
    await disc(await t.mkCtx());
    const s = await run(await t.mkCtx());
    assert.equal(s.ocr.files, 1); assert.equal(s.ocr.pages, 1);
    const x = await t.store.get('res:bs');
    const by = Object.fromEntries(x.facts.map((f) => [f.metric, f]));
    assert.equal(by.reserves_and_surplus.status, 'verified'); assert.equal(by.reserves_and_surplus.via, 'ocr');
    assert.equal(by.total_borrowings.status, 'unverified'); assert.equal(by.total_borrowings.reason, 'ocr_no_match');
    const r = await loadResolver(t.store);
    assert.ok(Object.values(r.facts).some((f) => f.metric === 'reserves_and_surplus'));
    assert.ok(!Object.values(r.facts).some((f) => f.metric === 'total_borrowings'));
  } finally { await t.close(); }
});

// ---------- version 1.2.6: numbers with international grouping, checked once from the saved results ----------
test('version 1.2.6 re-checks saved figures once for international grouping: confirms figures parked only because 284,008,500 was cut in pieces, parks a piece-confirmed one', async () => {
  const seen = {};
  const t = await setup({ nodes: await recheckNodes(), handler: recheckHandler(seen) });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    const sh = await t.store.get('res:sh');
    const base = sh.facts.find((f) => f.metric === 'paid_up_share_capital' && f.status === 'verified');
    assert.ok(base);
    const parked = { ...base, metric: 'trade_receivables', scope: 'standalone', key: 'trade_receivables|2022-03-31|rpel|standalone', period: '2022-03-31', value: 28.40085, rawValue: 28.40085, unit: 'INR_crore', rawUnit: 'INR_crore',
      quote: '(c) Trade receivable 284,008,500', status: 'unverified', reason: 'value_not_in_quote' };
    const piece = { ...base, metric: 'inventories', scope: 'standalone', key: 'inventories|2022-03-31|rpel|standalone', period: '2022-03-31', value: 0.0284008, rawValue: 284008, unit: 'INR_crore', rawUnit: 'INR',
      quote: 'Inventories 284,008,500', status: 'verified', reason: null };
    const real = { ...base, metric: 'other_income', scope: 'standalone', key: 'other_income|2024-03-31|rpel|standalone', period: '2024-03-31', value: 0.000001, rawValue: 0.000001, unit: 'INR_crore', rawUnit: 'INR_crore',
      quote: 'Other Income 12,338,687', status: 'unverified', reason: 'value_not_in_quote' };
    sh.facts.push(parked, piece, real);
    await t.store.set('res:sh', sh);
    await t.store.set('migrated', { recheck1: 'x', formdata1: 'x', strict1: 'x' });
    const files = await t.store.hgetall('files');
    const out = await recheckGrouped(t.store, files);
    assert.equal(out.promoted, 1, 'the receivables');
    assert.equal(out.demoted, 1, 'the inventories confirmed through 284,008');
    const x = await t.store.get('res:sh');
    const f = (m) => x.facts.find((q) => q.metric === m);
    assert.equal(f('trade_receivables').status, 'verified'); assert.equal(f('trade_receivables').reason, null);
    assert.equal(f('inventories').status, 'unverified'); assert.equal(f('inventories').reason, 'value_not_in_quote');
    assert.equal(f('other_income').status, 'unverified', 'a really wrong figure stays parked');
    const r = await loadResolver(t.store);
    assert.ok(Object.values(r.facts).some((q) => q.metric === 'trade_receivables' && q.value === 28.40085), 'stored');
    assert.ok(!Object.values(r.facts).some((q) => q.metric === 'inventories' && q.rawValue === 284008), 'no longer stored');
    const m = await t.store.get('migrated');
    assert.ok(m.group1 && m.strict1 === 'x'); assert.equal(m.group1Promoted, 1); assert.equal(m.group1Demoted, 1);
    const again = await recheckGrouped(t.store, await t.store.hgetall('files'));
    assert.equal(again.skipped, true, 'only once');
  } finally { await t.close(); }
});

test('version 1.2.6: a run does the one-time check by itself, before anything else', async () => {
  const seen = {};
  const t = await setup({ nodes: await recheckNodes(), handler: recheckHandler(seen) });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    const sh = await t.store.get('res:sh');
    const base = sh.facts.find((f) => f.metric === 'paid_up_share_capital' && f.status === 'verified');
    sh.facts.push({ ...base, metric: 'trade_receivables', scope: 'standalone', key: 'trade_receivables|2022-03-31|rpel|standalone', period: '2022-03-31', value: 28.40085, rawValue: 28.40085, unit: 'INR_crore', rawUnit: 'INR_crore',
      quote: '(c) Trade receivable 284,008,500', status: 'unverified', reason: 'value_not_in_quote' });
    await t.store.set('res:sh', sh);
    await t.store.set('migrated', { recheck1: 'x', formdata1: 'x', strict1: 'x', locked1: 'x' });
    await run(await t.mkCtx());
    assert.ok((await t.store.get('migrated')).group1);
    const r = await loadResolver(t.store);
    assert.ok(Object.values(r.facts).some((q) => q.metric === 'trade_receivables' && q.value === 28.40085));
  } finally { await t.close(); }
});

// ---------- version 1.2.7: files that wait to be read again keep their figures; the financial year is corrected once ----------
test('version 1.2.7: rebuild keeps the saved figures of a file that waits to be read again, and takes out only files that are gone', async () => {
  const seen = {};
  const t = await setup({ nodes: await recheckNodes(), handler: recheckHandler(seen) });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    const before = await loadResolver(t.store);
    assert.ok(Object.values(before.facts).some((f) => f.source.fileId === 'sh7') && Object.values(before.facts).some((f) => f.source.fileId === 'sh'));
    const files = await t.store.hgetall('files');
    await t.store.hset('files', { sh7: { ...files.sh7, status: 'pending' }, sh: { ...files.sh, status: 'gone' } });
    await rebuild(t.store);
    const after = await loadResolver(t.store);
    assert.ok(Object.values(after.facts).some((f) => f.metric === 'authorised_share_capital' && f.source.fileId === 'sh7'), 'the waiting file keeps its figures');
    assert.ok(!Object.values(after.facts).some((f) => f.source.fileId === 'sh'), 'a file that is gone does not');
  } finally { await t.close(); }
});

async function periodSetup() {
  const seen = {};
  const t = await setup({ nodes: await recheckNodes(), handler: recheckHandler(seen) });
  await disc(await t.mkCtx());
  await run(await t.mkCtx());
  const sh = await t.store.get('res:sh');
  const base = sh.facts.find((f) => f.metric === 'paid_up_share_capital' && f.status === 'verified');
  const mk = (metric, period, quote, extra = {}) => ({ ...base, metric, scope: 'standalone', key: `${metric}|${period}|rpel|standalone`, period, value: 32.90662, rawValue: 32.90662, unit: 'INR_crore', rawUnit: 'INR_crore', quote, status: 'verified', reason: null, ...extra });
  sh.doc = { ...sh.doc, date: '2023-09-07' };
  sh.facts.push(
    mk('revenue_from_operations', 'FY2025-26', 'RevenueFromOperations [2022-04-01 to 2023-03-31]: 329066203 INR', { rawValue: 329066203, rawUnit: 'INR' }),
    mk('total_income', 'FY2025-26', 'Total income 37,37,91,815'),
  );
  await t.store.set('res:sh', sh);
  const afs = await t.store.get('res:afs');
  afs.doc = { ...afs.doc, date: '2026-06-30' };
  afs.facts.push(mk('profit_after_tax', 'FY2025-26', 'Profit after tax Rs 47.58 crore'));
  await t.store.set('res:afs', afs);
  const files = await t.store.hgetall('files');
  await t.store.hset('files', { sh7: { ...files.sh7, status: 'pending' } });
  await t.store.set('migrated', { recheck1: 'x', formdata1: 'x', strict1: 'x', locked1: 'x', group1: 'x' });
  return t;
}

test('version 1.2.7 one-time check: corrects the year the quote states, parks a wrong-looking example year in an old document and queues that file again, leaves a document dated after the year alone, brings back a waiting file', async () => {
  const t = await periodSetup();
  try {
    const out = await recheckPeriods(t.store, await t.store.hgetall('files'));
    assert.equal(out.fixed, 1, 'the e-form figure');
    assert.equal(out.parked, 1, 'the plain figure in the 2023 document');
    assert.equal(out.requeued, 1, 'that file is read again');
    assert.equal(out.restored, 1, 'the waiting file');
    const sh = await t.store.get('res:sh');
    const rev = sh.facts.find((f) => f.metric === 'revenue_from_operations');
    assert.equal(rev.period, 'FY2022-23'); assert.equal(rev.periodWas, 'FY2025-26'); assert.equal(rev.key, 'revenue_from_operations|FY2022-23|rpel|standalone'); assert.equal(rev.status, 'verified');
    const inc = sh.facts.find((f) => f.metric === 'total_income');
    assert.equal(inc.status, 'unverified'); assert.equal(inc.reason, 'period_doubtful'); assert.equal(inc.period, 'FY2025-26');
    const afs = await t.store.get('res:afs');
    assert.equal(afs.facts.find((f) => f.metric === 'profit_after_tax').status, 'verified', 'a document dated after the year ended is left alone');
    const files = await t.store.hgetall('files');
    assert.equal(files.sh.status, 'pending'); assert.equal(files.afs.status, 'done');
    const r = await loadResolver(t.store);
    const facts = Object.values(r.facts);
    assert.ok(facts.some((f) => f.metric === 'revenue_from_operations' && f.period === 'FY2022-23' && f.value === 32.90662), 'stored under the right year');
    assert.ok(!facts.some((f) => f.metric === 'revenue_from_operations' && f.period === 'FY2025-26'), 'no longer under the example year');
    assert.ok(!facts.some((f) => f.metric === 'total_income'), 'the doubtful figure is not stored');
    assert.ok(facts.some((f) => f.metric === 'profit_after_tax' && f.period === 'FY2025-26'));
    assert.ok(facts.some((f) => f.metric === 'authorised_share_capital' && f.source.fileId === 'sh7'), 'the figures of the waiting file are back');
    assert.ok(r.inbox.some((i) => i.kind === 'unverified_fact' && i.reason === 'period_doubtful'), 'and it is in the inbox until the file is read again');
    const m = await t.store.get('migrated');
    assert.ok(m.period1 && m.group1 === 'x'); assert.equal(m.period1Fixed, 1); assert.equal(m.period1Parked, 1); assert.equal(m.period1Requeued, 1); assert.equal(m.period1Restored, 1);
    const again = await recheckPeriods(t.store, await t.store.hgetall('files'));
    assert.equal(again.skipped, true, 'only once');
  } finally { await t.close(); }
});

test('version 1.2.7: a run does the one-time check by itself, before reading anything, and the file that was queued again is read again', async () => {
  const t = await periodSetup();
  try {
    const summary = await run(await t.mkCtx());
    assert.ok(summary.repairs.some((x) => /financial year/.test(x) && /1 year\(s\) corrected/.test(x)), 'the run summary says what the one-time check did');
    const m = await t.store.get('migrated');
    assert.ok(m.period1 && m.group2); assert.equal(m.period1Requeued, 1); assert.equal(m.period1Restored, 1);
    const files = await t.store.hgetall('files');
    assert.equal(files.sh.status, 'done', 'read again in the same run');
    assert.equal(files.sh7.status, 'done');
    const r = await loadResolver(t.store);
    assert.ok(!Object.values(r.facts).some((f) => f.metric === 'revenue_from_operations' && f.period === 'FY2025-26'));
  } finally { await t.close(); }
});

test('version 1.2.7: the number check is run once more for figures like 184,46,18,140 that 1.2.6 parked, and only once', async () => {
  const seen = {};
  const t = await setup({ nodes: await recheckNodes(), handler: recheckHandler(seen) });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    const sh = await t.store.get('res:sh');
    const base = sh.facts.find((f) => f.metric === 'paid_up_share_capital' && f.status === 'verified');
    sh.facts.push({ ...base, metric: 'total_assets', scope: 'standalone', key: 'total_assets|2015-03-31|rpel|standalone', period: '2015-03-31', value: 114.923333, rawValue: 1149233332, unit: 'INR_crore', rawUnit: 'INR',
      quote: 'Total assets 114,92,33,332', status: 'unverified', reason: 'value_not_in_quote' });
    sh.facts.push({ ...base, metric: 'current_assets', scope: 'standalone', key: 'current_assets|2015-03-31|rpel|standalone', period: '2015-03-31', value: 10.642201, rawValue: 106422015, unit: 'INR_crore', rawUnit: 'INR',
      quote: 'Total current assets 106,42,20,150', status: 'unverified', reason: 'value_not_in_quote' }); // really ten times too small
    await t.store.set('res:sh', sh);
    await t.store.set('migrated', { recheck1: 'x', formdata1: 'x', strict1: 'x', locked1: 'x', group1: 'x' });
    const out = await recheckGrouped(t.store, await t.store.hgetall('files'), 'group2');
    assert.equal(out.promoted, 1); assert.equal(out.demoted, 0);
    const x = await t.store.get('res:sh');
    assert.equal(x.facts.find((f) => f.metric === 'total_assets').status, 'verified');
    assert.equal(x.facts.find((f) => f.metric === 'current_assets').status, 'unverified');
    const m = await t.store.get('migrated');
    assert.ok(m.group2 && m.group1 === 'x'); assert.equal(m.group2Promoted, 1);
    const r = await loadResolver(t.store);
    assert.ok(Object.values(r.facts).some((f) => f.metric === 'total_assets' && f.value === 114.923333));
    assert.equal((await recheckGrouped(t.store, await t.store.hgetall('files'), 'group2')).skipped, true, 'only once');
    assert.equal((await recheckGrouped(t.store, await t.store.hgetall('files'))).skipped, true, 'the 1.2.6 check is not repeated either');
  } finally { await t.close(); }
});

test('version 1.2.7: two sources of the same rank that differ by exactly 100 (a statement "in hundreds") are both put back in the queue; other differences are left alone', async () => {
  const seen = {};
  const t = await setup({ nodes: await recheckNodes(), handler: recheckHandler(seen) });
  try {
    await disc(await t.mkCtx());
    await run(await t.mkCtx());
    const sh = await t.store.get('res:sh'), afs = await t.store.get('res:afs'), mgt = await t.store.get('res:mgt');
    const base = sh.facts.find((f) => f.metric === 'paid_up_share_capital' && f.status === 'verified');
    const mk = (metric, value, quote) => ({ ...base, metric, scope: 'standalone', key: `${metric}|2023-03-31|rpel|standalone`, period: '2023-03-31', value, rawValue: value, unit: 'INR_crore', rawUnit: 'INR_crore', quote, status: 'verified', reason: null });
    for (const x of [sh, afs, mgt]) x.doc = { ...x.doc, type: 'audited_financials', date: '2023-09-07' };
    sh.facts.push(mk('total_assets', 0.605431, 'Total 605,430.64'), mk('inventories', 2.0, 'Inventories 2.00 crore'));
    afs.facts.push(mk('total_assets', 60.543064, 'Total assets 6,05,43,06,400'), mk('inventories', 2.5, 'Inventories 2.50 crore'));
    await t.store.set('res:sh', sh); await t.store.set('res:afs', afs); await t.store.set('res:mgt', mgt);
    await t.store.set('migrated', { recheck1: 'x', formdata1: 'x', strict1: 'x', locked1: 'x', group1: 'x', group2: 'x' });
    await rebuild(t.store);
    const before = await loadResolver(t.store);
    const conflicts = before.inbox.filter((i) => i.kind === 'conflict');
    assert.equal(conflicts.length, 2, 'the two disagreements are in the inbox: total assets (100 times) and inventories (not 100 times)');
    const out = await recheckPeriods(t.store, await t.store.hgetall('files'));
    assert.equal(out.requeued, 2, 'the two files whose total assets differ by exactly 100');
    const files = await t.store.hgetall('files');
    assert.equal(files.sh.status, 'pending'); assert.equal(files.afs.status, 'pending');
    assert.equal(files.mgt.status, 'done', 'the file with no such conflict stays');
    assert.match(files.sh.note, /hundreds/);
  } finally { await t.close(); }
});
