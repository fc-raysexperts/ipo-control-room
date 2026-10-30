import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/config.js';
import { prepare } from '../lib/convert.js';
import { RECIPES, buildSchema } from '../lib/recipes.js';
import { validateAnswer, mergeResults, normDate, normPeriod, scrub, quoteFound, norm, valueInQuote, quoteNumbers, crossCheck, numberTokens, pageIndex, numericQuoteFound, tableQuoteFound, ocrQuoteFound, quoteFoundOnPage, periodFromQuote, fixPeriod } from '../lib/validate.js';
import { makePdf } from './helpers.js';

const cfg = loadConfig({});
const fin = RECIPES.financials;
const baseDoc = { type: 'audited_financials', matches_expected: true, title: 'Audited FS', date: '2026-03-31', parties: ['RPEL'], entity: 'Rays Power Experts Limited', period_covered: 'FY2025-26', summary: 'Audited standalone financial statements of RPEL for FY2025-26.', readable: true, note: null };
const fact = (o) => ({ metric: 'revenue_from_operations', scope: 'standalone', period: 'FY2025-26', value: 120.5, unit: 'INR_crore', page: 1, quote: 'Revenue from operations Rs 120.50 crore', confidence: 'high', ...o });

async function pdfPrep(pageLines) {
  const buf = await makePdf(pageLines);
  return prepare({ kind: 'pdf', buf, name: 'a.pdf' }, cfg);
}

test('dates and periods are normalised to one format', () => {
  assert.equal(normDate('26 Oct 2026'), '2026-10-26');
  assert.equal(normDate('26th October, 2026'), '2026-10-26');
  assert.equal(normDate('October 5, 2025'), '2025-10-05');
  assert.equal(normDate('05/10/2025'), '2025-10-05');
  assert.equal(normDate('2025-13-01'), null);
  assert.equal(normDate('31 Foo 2025'), null);
  assert.equal(normDate('1850-01-01'), null);
  assert.equal(normPeriod('FY 2025-26'), 'FY2025-26');
  assert.equal(normPeriod('2025-26'), 'FY2025-26');
  assert.equal(normPeriod('FY26'), 'FY2025-26');
  assert.equal(normPeriod('FY2025-27'), null);
  assert.equal(normPeriod('31 March 2026'), '2026-03-31');
  assert.equal(normPeriod('last year'), null);
});

test('quote matching ignores case, punctuation and small slips, but not invented text', () => {
  const page = norm('Revenue from operations  Rs. 120.50 crore  for the year ended 31st March 2026. Net worth is Rs 40 crore.');
  assert.ok(quoteFound(page, 'REVENUE FROM OPERATIONS Rs 120.50 crore'));
  assert.ok(quoteFound(page, 'Revenue from operations Rs 120.50 crore for the year ended 31 March 2026 approx'));
  assert.ok(!quoteFound(page, 'Revenue from operations Rs 999.00 crore for the year'));
  assert.ok(!quoteFound(page, 'short'));
  assert.ok(valueInQuote(120.5, 'Rs 120.50 crore'));
  assert.ok(valueInQuote(1205000, 'Rs 12,05,000/-')); // Indian digit grouping is understood
  assert.ok(valueInQuote(12.05, 'Revenue 12.05'));
  assert.ok(!valueInQuote(99, 'Revenue 12.05'));
});

test('personal identifiers are scrubbed', () => {
  assert.equal(scrub('PAN ABCDE1234F, Aadhaar 1234 5678 9012, mail a.b@x.co.in'), 'PAN [removed], Aadhaar [removed], mail [removed]');
});

test('a correct fact is verified against the PDF text layer, converted to Rs crore, and gets its key', async () => {
  const prep = await pdfPrep([['Statement of Profit and Loss'], ['Revenue from operations Rs 120.50 crore for FY 2025-26', 'Profit after tax Rs 47.58 crore']]);
  const r = validateAnswer({ doc: baseDoc, flags: [], records: [], facts: [fact({ page: 2 })] }, { recipe: fin, prep, win: prep.windows[0] });
  assert.equal(r.facts.length, 1);
  const f = r.facts[0];
  assert.equal(f.status, 'verified');
  assert.equal(f.page, 2);
  assert.equal(f.key, 'revenue_from_operations|FY2025-26|rpel|standalone');
  assert.equal(f.entity, 'RPEL');
  assert.equal(f.value, 120.5);
  assert.equal(r.doc.type, 'audited_financials');
});

test('Gemini quoting the wrong page number is still found on the right page', async () => {
  const prep = await pdfPrep([['cover page of the audited financial statements of the company for the year'], ['Revenue from operations Rs 120.50 crore for FY 2025-26']]);
  const r = validateAnswer({ doc: baseDoc, flags: [], records: [], facts: [fact({ page: 1 })] }, { recipe: fin, prep, win: prep.windows[0] });
  assert.equal(r.facts[0].status, 'verified');
  assert.equal(r.facts[0].page, 2);
});

test('lakh, thousand and million amounts are converted by code', async () => {
  const prep = await pdfPrep([['Revenue Rs 1,20,50,000 total and Rs 45,00 thousand and 12.5 million items listed here']]);
  const mk = (value, unit, quote, metric = 'revenue_from_operations') => fact({ metric, value, unit, quote, page: 1 });
  const r = validateAnswer({
    doc: baseDoc, flags: [], records: [],
    facts: [
      mk(12050000, 'INR', 'Revenue Rs 1,20,50,000 total', 'revenue_from_operations'),
      mk(4500, 'INR_thousand', 'Rs 45,00 thousand', 'other_income'),
      mk(12.5, 'INR_million', '12.5 million items listed', 'total_income'),
      mk(1250, 'INR_lakh', 'Revenue Rs 1,20,50,000 total', 'ebitda'),
    ],
  }, { recipe: fin, prep, win: prep.windows[0] });
  const by = Object.fromEntries(r.facts.map((f) => [f.metric, f]));
  assert.equal(by.revenue_from_operations.value, 1.205);
  assert.equal(by.other_income.value, 0.45);
  assert.equal(by.total_income.value, 1.25);
  assert.equal(by.ebitda.value, 12.5);
  assert.equal(by.ebitda.status, 'unverified'); // 1250 is not in that quote
  assert.equal(by.ebitda.reason, 'value_not_in_quote');
  assert.ok(r.facts.every((f) => f.unit === 'INR_crore'));
});

test('invented quotes, wrong units, unknown ids, bad periods and impossible numbers never become facts', async () => {
  const prep = await pdfPrep([['Revenue from operations Rs 120.50 crore for FY 2025-26']]);
  const r = validateAnswer({
    doc: baseDoc, flags: [], records: [],
    facts: [
      fact({ quote: 'Revenue from operations Rs 777.00 crore for FY 2025-26 in total', value: 777 }),   // quote not in doc
      fact({ metric: 'made_up_metric' }),
      fact({ metric: 'sanctioned_limit' }),                         // not allowed in this recipe
      fact({ unit: 'percent' }),                                   // money with percent
      fact({ period: 'recently' }),
      fact({ metric: 'employee_count', unit: 'count', value: 12.5 }), // not whole
      fact({ metric: 'eps_basic', unit: 'INR_crore', value: 5 }),
      fact({ value: NaN }),
      fact({ value: 5e9, unit: 'INR_crore' }),
    ],
  }, { recipe: fin, prep, win: prep.windows[0] });
  const verified = r.facts.filter((f) => f.status === 'verified');
  assert.equal(verified.length, 0);
  const why = r.rejected.map((x) => x.why);
  assert.ok(why.includes('metric_not_allowed') && why.includes('unit_mismatch') && why.includes('bad_period') && why.includes('implausible'));
  assert.equal(r.facts.length, 1);               // only the invented-quote one survives, as unverified
  assert.equal(r.facts[0].status, 'unverified');
  assert.equal(r.facts[0].reason, 'quote_not_found');
});

test('facts that need a scope are rejected without one', async () => {
  const prep = await pdfPrep([['Share holding of Rays Holdings is 51 percent as on 31 March 2026 shares']]);
  const rec = RECIPES.corporate;
  const f = { metric: 'holding_percent', scope: null, period: '2026-03-31', value: 51, unit: 'percent', page: 1, quote: 'Share holding of Rays Holdings is 51 percent', confidence: 'high' };
  const r = validateAnswer({ doc: baseDoc, flags: [], records: [], facts: [f, { ...f, scope: 'Rays Holdings' }] }, { recipe: rec, prep, win: prep.windows[0] });
  assert.equal(r.facts.length, 1);
  assert.equal(r.facts[0].scope, 'rays holdings');
  assert.ok(r.rejected.some((x) => x.why === 'scope_required'));
});

test('arithmetic cross-check: PAT must equal PBT minus tax', async () => {
  const prep = await pdfPrep([['Profit before tax 60.00 crore. Tax expense 12.00 crore. Profit after tax 47.58 crore for FY 2025-26 standalone']]);
  const q = (v, w) => `${w} ${v.toFixed(2)} crore`;
  const mk = (metric, value, quote) => fact({ metric, value, quote, page: 1 });
  const r = validateAnswer({
    doc: baseDoc, flags: [], records: [],
    facts: [mk('profit_before_tax', 60, 'Profit before tax 60.00 crore'), mk('tax_expense', 12, 'Tax expense 12.00 crore'), mk('profit_after_tax', 47.58, 'Profit after tax 47.58 crore for FY 2025-26')],
  }, { recipe: fin, prep, win: prep.windows[0] });
  assert.ok(r.facts.every((f) => f.status === 'unverified' && f.reason === 'arithmetic_mismatch'), JSON.stringify(r.facts.map((f) => [f.metric, f.status])));
  const ok = validateAnswer({
    doc: baseDoc, flags: [], records: [],
    facts: [mk('profit_before_tax', 60, 'Profit before tax 60.00 crore'), mk('tax_expense', 12, 'Tax expense 12.00 crore'), mk('profit_after_tax', 48, 'Profit after tax 47.58 crore for FY 2025-26')],
  }, { recipe: fin, prep, win: prep.windows[0] });
  assert.ok(q(1, 'x'));
  assert.ok(ok.facts.filter((f) => f.metric !== 'profit_after_tax').every((f) => f.status === 'verified'));
});

test('scanned PDFs and images cannot be checked, so their facts wait as unverified', async () => {
  const buf = await makePdf([[''], ['']], { blank: true });
  const prep = await prepare({ kind: 'pdf', buf, name: 's.pdf' }, cfg);
  const r = validateAnswer({ doc: baseDoc, flags: [], records: [], facts: [fact()] }, { recipe: fin, prep, win: prep.windows[0] });
  assert.equal(r.facts[0].status, 'unverified');
  assert.equal(r.facts[0].reason, 'no_text_layer');
});

test('window page numbers are turned into whole-file page numbers', async () => {
  const small = { ...cfg, wholeFileMaxPages: 3, windowPages: 4, overlapPages: 1, maxWindows: 10 };
  const pages = Array.from({ length: 8 }, (_, i) => [i === 5 ? 'Revenue from operations Rs 120.50 crore for FY 2025-26' : `filler page number ${i + 1} with quite a lot of other text in it so the page has a text layer`]);
  const prep = await prepare({ kind: 'pdf', buf: await makePdf(pages), name: 'w.pdf' }, small);
  assert.deepEqual(prep.windows.map((w) => [w.from, w.to]), [[1, 4], [4, 7], [7, 8]]);
  // page 6 of the file is page 3 of window 2 (pages 4-7)
  const r = validateAnswer({ doc: baseDoc, flags: [], records: [], facts: [fact({ page: 3 })] }, { recipe: fin, prep, win: prep.windows[1] });
  assert.equal(r.facts[0].status, 'verified');
  assert.equal(r.facts[0].page, 6);
});

test('text files (Word/Excel) are checked against their own extracted text', async () => {
  const prep = await prepare({ kind: 'text', buf: Buffer.from('Sanction letter\nLimit Rs 25.00 crore cash credit facility with IOB\nRate 9.5 percent'), name: 'a.txt' }, cfg);
  const rec = RECIPES.debt;
  const f = { metric: 'sanctioned_limit', scope: 'iob cash credit', period: '2026-03-31', value: 25, unit: 'INR_crore', page: 1, quote: 'Limit Rs 25.00 crore cash credit facility with IOB', confidence: 'high' };
  const r = validateAnswer({ doc: { ...baseDoc, type: 'sanction_letter' }, flags: [], records: [], facts: [f, { ...f, metric: 'interest_rate_percent', unit: 'percent', value: 11, quote: 'Rate 9.5 percent' }] }, { recipe: rec, prep, win: prep.windows[0] });
  assert.equal(r.facts[0].status, 'verified');
  assert.equal(r.facts[1].status, 'unverified');
  assert.equal(r.facts[1].reason, 'value_not_in_quote');
});

test('records: allowed types only, ids are stable, personal attributes are dropped, amounts converted', async () => {
  const prep = await pdfPrep([['Income Tax Appeal No 123 of 2024 before CIT(A) demand Rs 2.5 crore for AY 2017-18']]);
  const rec = RECIPES.litigation;
  const r1 = {
    type: 'tax_proceeding', title: 'Income tax appeal AY 2017-18', parties: ['Rays Power Experts Limited', 'Income Tax Department'], reference: 'Appeal No 123 of 2024',
    date: '12 June 2024', status: 'pending', amount: 250, amount_unit: 'INR_lakh',
    attrs: [{ name: 'Assessment Year', value: '2017-18' }, { name: 'pan', value: 'ABCDE1234F' }, { name: 'Phone No', value: '9999999999' }, { name: 'authority', value: 'CIT(A) mail me@x.com' }],
    page: 1, quote: 'Income Tax Appeal No 123 of 2024 before CIT(A) demand Rs 2.5 crore', confidence: 'high',
  };
  const out = validateAnswer({ doc: { ...baseDoc, type: 'tax_notice_or_order' }, flags: [], facts: [], records: [r1, { ...r1, type: 'contract' }, { ...r1, title: '' }] }, { recipe: rec, prep, win: prep.windows[0] });
  assert.equal(out.records.length, 1);
  const x = out.records[0];
  assert.equal(x.status, 'verified');
  assert.equal(x.date, '2024-06-12');
  assert.equal(x.amount_crore, 2.5);
  assert.deepEqual(Object.keys(x.attrs).sort(), ['assessment_year', 'authority']);
  assert.equal(x.attrs.authority, 'CIT(A) mail [removed]');
  assert.equal(out.rejected.filter((y) => y.why === 'record_type_not_allowed').length, 1);
  assert.equal(out.rejected.filter((y) => y.why === 'no_title').length, 1);
  // same case seen again gets the same id, and formatting differences in the title don't matter when reference is the same
  const out2 = validateAnswer({ doc: baseDoc, flags: [], facts: [], records: [{ ...r1, title: 'IT appeal (AY 2017-18)' }] }, { recipe: rec, prep, win: prep.windows[0] });
  assert.equal(out2.records[0].id, x.id);
});

test('flags keep their kind and the document type is closed to the known list', async () => {
  const prep = await pdfPrep([['Some text on a page here for the layer to exist okay']]);
  const r = validateAnswer({ doc: { ...baseDoc, type: 'wild_guess' }, facts: [], records: [], flags: [{ kind: 'deadline', text: 'Pay by 31 Oct 2026', page: 1, quote: null }, { kind: 'weird', text: 'x', page: null, quote: null }, { kind: 'other' }] }, { recipe: fin, prep, win: prep.windows[0] });
  assert.equal(r.doc.type, 'other');
  assert.deepEqual(r.flags.map((f) => f.kind), ['deadline', 'other']);
});

test('garbage input does not crash the validator', async () => {
  const prep = await pdfPrep([['Some text on a page here for the layer to exist okay']]);
  for (const bad of [null, 'text', 42, [], { facts: 'no', records: 5, flags: {} }, { doc: 7 }]) {
    const r = validateAnswer(bad, { recipe: fin, prep, win: prep.windows[0] });
    assert.deepEqual([r.facts.length, r.records.length, r.flags.length], [0, 0, 0]);
  }
});

test('answers for several windows of one file are merged without duplicates', async () => {
  const prep = await pdfPrep([['Revenue from operations Rs 120.50 crore for FY 2025-26'], ['Revenue from operations Rs 120.50 crore for FY 2025-26']]);
  const v = (page, extra = {}) => validateAnswer({ doc: { ...baseDoc, ...extra }, flags: [{ kind: 'deadline', text: 'Same flag', page: 1, quote: null }], records: [], facts: [fact({ page })] }, { recipe: fin, prep, win: prep.windows[0] });
  const merged = mergeResults([v(1, { readable: false, note: 'first part blurry' }), v(2, { note: 'second part ok' })]);
  assert.equal(merged.facts.length, 1);
  assert.equal(merged.flags.length, 1);
  assert.equal(merged.doc.readable, true);
  assert.match(merged.doc.note, /first part blurry \| second part ok/);
});

test('the JSON schema sent to Gemini is valid for every recipe and lists only that recipe\'s ids', () => {
  for (const [id, r] of Object.entries(RECIPES)) {
    const s = buildSchema(r);
    assert.deepEqual(s.required, ['doc', 'facts', 'records', 'notes', 'flags']);
    assert.ok(s.properties.notes.items.properties.topic.enum.includes('litigation_and_disputes'));
    assert.ok(s.properties.facts.items.required.includes('entity'));
    assert.deepEqual(s.properties.records.items.properties.type.enum, r.records);
    assert.ok(s.properties.facts.items.properties.metric.enum.length >= 1, id);
    JSON.stringify(s);
  }
});

test('figures are tied to the company they belong to; group companies never share a key', async () => {
  const prep = await pdfPrep([['Revenue from operations Rs 120.50 crore for FY 2025-26 and Revenue from operations Rs 9.10 crore for FY 2025-26']]);
  const facts = [
    fact({ entity: 'Rays Power Experts Limited', value: 120.5, quote: 'Revenue from operations Rs 120.50 crore for FY 2025-26' }),
    fact({ entity: 'Rays O&M Experts Private Limited', value: 9.1, quote: 'Revenue from operations Rs 9.10 crore for FY 2025-26' }),
    fact({ entity: null, value: 9.1, quote: 'Revenue from operations Rs 9.10 crore for FY 2025-26' }),
  ];
  const r = validateAnswer({ doc: { ...baseDoc, entity: null }, flags: [], records: [], facts }, { recipe: fin, prep, win: prep.windows[0] });
  assert.deepEqual(r.facts.map((f) => f.key), [
    'revenue_from_operations|FY2025-26|rpel|standalone',
    'revenue_from_operations|FY2025-26|rays o&m experts|standalone',
    'revenue_from_operations|FY2025-26|unspecified|standalone',
  ]);
  // with no company on the figure, the company named on the document is used
  const r2 = validateAnswer({ doc: baseDoc, flags: [], records: [], facts: [fact({ entity: null })] }, { recipe: fin, prep, win: prep.windows[0] });
  assert.equal(r2.facts[0].entity, 'RPEL');
});

test('quantities such as installed MW are accepted only with unit "other"', async () => {
  const prep = await pdfPrep([['Our installed capacity is 12.5 MW across all plants in the state']]);
  const biz = RECIPES.business;
  const q = (o) => ({ metric: 'installed_capacity_mw', scope: null, period: '2026-03-31', value: 12.5, unit: 'other', page: 1, quote: 'Our installed capacity is 12.5 MW across all plants', confidence: 'high', entity: null, ...o });
  const r = validateAnswer({ doc: { ...baseDoc, type: 'other' }, flags: [], records: [], facts: [q(), q({ unit: 'INR_crore' })] }, { recipe: biz, prep, win: prep.windows[0] });
  assert.equal(r.facts.length, 1);
  assert.equal(r.facts[0].status, 'verified');
  assert.equal(r.rejected.filter((y) => y.why === 'unit_mismatch').length, 1);
});

test('notes: topic is closed to the list, quotes are checked, personal data is removed, tiny notes are dropped', async () => {
  const prep = await pdfPrep([['The company shall not create any charge on its assets without the written consent of the lender. Contact a.b@x.co.in']]);
  const n = (o) => ({ topic: 'borrowings_and_security', text: 'The company may not create any charge on its assets without the lender\'s written consent.', page: 1, quote: 'shall not create any charge on its assets without the written consent of the lender', confidence: 'high', ...o });
  const r = validateAnswer({
    doc: baseDoc, flags: [], facts: [], records: [],
    notes: [n(), n({ topic: 'made_up_topic', text: 'Lender consent is needed for any new charge; contact a.b@x.co.in for the form.', quote: 'This sentence is not in the document at all anywhere' }), n({ text: 'Too short' }), 'junk', null],
  }, { recipe: RECIPES.debt, prep, win: prep.windows[0] });
  assert.equal(r.notes.length, 2);
  assert.equal(r.notes[0].status, 'verified');
  assert.equal(r.notes[0].topic, 'borrowings_and_security');
  assert.equal(r.notes[1].status, 'unverified');
  assert.equal(r.notes[1].topic, 'other');
  assert.ok(!/@/.test(r.notes[1].text), 'e-mail removed');
  assert.equal(r.rejected.filter((y) => y.why === 'note_too_short').length, 1);
  assert.match(r.doc.summary, /Audited standalone/);
  assert.equal(r.doc.entity, 'RPEL');
  // the same statement gets the same id, however it is spaced
  const again = validateAnswer({ doc: baseDoc, flags: [], facts: [], records: [], notes: [n({ text: '  The company may not create any charge on its assets   without the lender\'s written consent. ' })] }, { recipe: RECIPES.debt, prep, win: prep.windows[0] });
  assert.equal(again.notes[0].id, r.notes[0].id);
});

test('at most 20 notes are kept per answer', async () => {
  const prep = await pdfPrep([['Some text on a page here for the layer to exist okay']]);
  const many = Array.from({ length: 30 }, (_, i) => ({ topic: 'other', text: `Statement number ${i} that is long enough to count`, page: 1, quote: 'Some text on a page here', confidence: 'medium' }));
  const r = validateAnswer({ doc: baseDoc, flags: [], facts: [], records: [], notes: many }, { recipe: fin, prep, win: prep.windows[0] });
  assert.equal(r.notes.length, 20);
});

test('windows of one file: notes are merged without duplicates and summaries are joined', async () => {
  const prep = await pdfPrep([['Some text on a page here for the layer to exist okay'], ['Some text on a page here for the layer to exist okay']]);
  const note = (t) => ({ topic: 'other', text: t, page: 1, quote: 'Some text on a page here', confidence: 'high' });
  const a = validateAnswer({ doc: { ...baseDoc, summary: 'Part one covers the first schedule.' }, flags: [], facts: [], records: [], notes: [note('A statement long enough to keep'), note('Another statement long enough')] }, { recipe: fin, prep, win: prep.windows[0] });
  const b = validateAnswer({ doc: { ...baseDoc, summary: 'Part two covers the second schedule.' }, flags: [], facts: [], records: [], notes: [note('A statement long enough to keep'), note('A third statement long enough')] }, { recipe: fin, prep, win: prep.windows[0] });
  const m = mergeResults([a, b]);
  assert.equal(m.notes.length, 3);
  assert.match(m.doc.summary, /Part one.*Part two/);
});

test('company names: one spelling for Pvt. Ltd. / Private Limited and for capitals, and the figure key ignores case and hyphens', async () => {
  const { canonEntity, tidyCompany } = await import('../lib/validate.js');
  assert.equal(canonEntity('Purshotam Rays Power Pvt. Ltd.'), 'Purshotam Rays Power Private Limited');
  assert.equal(canonEntity('PURSHOTAM RAYS POWER PRIVATE LIMITED'), 'Purshotam Rays Power Private Limited');
  assert.equal(canonEntity('RAYS ROOFTOP SPV PRIVATE LIMITED'), 'Rays Rooftop SPV Private Limited');
  assert.equal(canonEntity('Cyrun Infra Projects Llp'), 'Cyrun Infra Projects LLP');
  assert.equal(canonEntity('Rays Power Experts Private Limited'), 'RPEL'); // the six group names are unchanged
  assert.equal(tidyCompany('Soltown Infra Private Limited'), 'Soltown Infra Private Limited');
  const run = (entity) => validateAnswer({ doc: { type: 'other', readable: true }, facts: [{ metric: 'paid_up_share_capital', scope: null, period: '2026-03-31', value: 1, unit: 'INR_crore', page: 1, quote: 'Paid up share capital Rs 1 crore', confidence: 'high', entity }], records: [], notes: [], flags: [] },
    { recipe: RECIPES.corporate, prep: { mode: 'text', fullText: 'Paid up share capital Rs 1 crore' }, win: { from: 1, to: 1, text: 'Paid up share capital Rs 1 crore' } }).facts[0].key;
  assert.equal(run('CYRUN-INFRA PROJECTS LLP'), run('Cyrun Infra Projects Llp'));
  assert.equal(run('RPEL'), 'paid_up_share_capital|2026-03-31|rpel|unspecified');
});


// ---------- version 1.2.1: better figure and quote checks ----------
test('a number inside a comma separated table row is found (the comma is not a thousands mark there)', () => {
  assert.ok(valueInQuote(90000, '1201770100895458,90000,SURYA PRAKASH GUPTA'));
  assert.ok(valueInQuote(1201770100895458, '1201770100895458,90000,SURYA PRAKASH GUPTA'));
  assert.ok(valueInQuote(1205000, 'Rs 12,05,000/- paid'), 'Indian digit grouping still works');
  assert.ok(valueInQuote(1.75, 'REINA R JAISINGHANI Post Private Placement Capital: 1.75%'));
  assert.ok(!valueInQuote(89000, 'REINA R JAISINGHANI Post Private Placement Capital: 1.75%'), 'a number that is not there is still not found');
  assert.ok(quoteNumbers('a,12,34,567.5 and 90000,x').includes(1234567.5));
  assert.ok(quoteNumbers('a,12,34,567.5 and 90000,x').includes(90000));
});

test('money may be written in another unit in the quote, or be a total of amounts that are all in the quote', () => {
  assert.ok(valueInQuote(12.05, 'Share capital Rs. 12,05,00,000', 'INR_crore'), 'crore figure, rupees in the quote');
  assert.ok(valueInQuote(1205, 'Share capital Rs. 12,05,00,000', 'INR_lakh'), 'lakh figure, rupees in the quote');
  assert.ok(valueInQuote(4.5, 'Equity 3,00,00,000 Preference 1,50,00,000', 'INR_crore'), 'total of two amounts in the quote');
  assert.ok(valueInQuote(6, 'A 1,00,00,000 B 2,00,00,000 C 3,00,00,000', 'INR_crore'), 'total of three');
  assert.ok(!valueInQuote(4.6, 'Equity 3,00,00,000 Preference 1,50,00,000', 'INR_crore'), 'a total that does not add up is refused');
  assert.ok(!valueInQuote(12.05, 'Share capital Rs. 12,05,00,000'), 'without a money unit only the same number counts');
  assert.ok(!valueInQuote(45, 'Equity 30 Preference 15', 'INR_crore'), 'small numbers are never added up');
  assert.ok(!valueInQuote(0, 'nothing here 1,00,00,000', 'INR_crore'));
});

test('a quote shortened with "..." is found when every piece is on the page in the same order', () => {
  const page = norm('Total borrowings of the company stood at Rs 55.00 crore as on 31 March 2026 including the working capital limits from the bank');
  assert.ok(quoteFound(page, 'Total borrowings of the company ... as on 31 March 2026'));
  assert.ok(quoteFound(page, 'Total borrowings of the company \u2026 as on 31 March 2026'));
  assert.ok(quoteFound(page, 'Total borrowings of the company stood at Rs 55.00 crore ... including the working capital limits'));
  assert.ok(!quoteFound(page, 'as on 31 March 2026 ... Total borrowings of the company'), 'pieces in the wrong order');
  assert.ok(!quoteFound(page, 'Total borrowings of the company ... as on 31 March 2031'), 'one piece is not on the page');
  assert.ok(!quoteFound(page, 'abc ... def'), 'pieces too short to mean anything');
  assert.ok(!quoteFound('', 'Total borrowings of the company ... as on 31 March 2026'));
  // dot leaders in a table of contents still work as before
  assert.ok(quoteFound(norm('Note 5 ........ 12 Other items'), 'Note 5 ........ 12'));
});

test('the new checks are used when a fact is validated: unit change, comma table cell and shortened quote', async () => {
  const prep = await pdfPrep([['Paid up share capital Rs. 12,05,00,000 as per the balance sheet of the company at year end', 'Folio,Shares,Name', '1201770100895458,90000,SURYA PRAKASH GUPTA']]);
  const rec = RECIPES.corporate;
  const f1 = { metric: 'paid_up_share_capital', scope: null, period: '2026-03-31', value: 12.05, unit: 'INR_crore', page: 1, quote: 'Paid up share capital Rs. 12,05,00,000', confidence: 'high' };
  const f2 = { metric: 'shares_held', scope: 'Surya Prakash Gupta', period: '2024-09-30', value: 90000, unit: 'shares', page: 1, quote: '1201770100895458,90000,SURYA PRAKASH GUPTA', confidence: 'high' };
  const f3 = { metric: 'paid_up_share_capital', scope: 'old', period: '2026-03-31', value: 99, unit: 'INR_crore', page: 1, quote: 'Paid up share capital Rs. 12,05,00,000 as per the balance sheet', confidence: 'high' };
  const f4 = { metric: 'paid_up_share_capital', scope: 'cut', period: '2026-03-31', value: 12.05, unit: 'INR_crore', page: 1, quote: 'Paid up share capital Rs. 12,05,00,000 ... balance sheet of the company at year end', confidence: 'high' };
  const r = validateAnswer({ doc: { ...baseDoc, type: 'shareholding_pattern' }, flags: [], records: [], facts: [f1, f2, f3, f4] }, { recipe: rec, prep, win: prep.windows[0] });
  const by = Object.fromEntries(r.facts.map((x) => [x.metric + '|' + x.scope, x]));
  assert.equal(by['paid_up_share_capital|unspecified'].status, 'verified');
  assert.equal(by['shares_held|surya prakash gupta'].status, 'verified');
  assert.equal(by['paid_up_share_capital|old'].status, 'unverified');
  assert.equal(by['paid_up_share_capital|old'].reason, 'value_not_in_quote');
  assert.equal(by['paid_up_share_capital|cut'].status, 'verified', 'a shortened quote is checked piece by piece');
});

test('pieces of a grouped number are not numbers of their own (50 crore is not "found" in a quote about 5 crore)', () => {
  const q = 'so that the Authorized Share Capital shall be Rs. 5,00,00,000 (Rupees Five Crore) divided into 50,00,000 (fifty Lacs) Equity Share of Rs 10/- each';
  assert.ok(!valueInQuote(50, q, 'INR_crore'), 'the 50 of 50,00,000 is not a figure of 50 crore');
  assert.ok(valueInQuote(5, q, 'INR_crore'), '5,00,00,000 rupees is 5 crore');
  assert.ok(valueInQuote(50, q, 'INR_lakh'), '50,00,000 rupees is 50 lakh');
  assert.ok(valueInQuote(1000000, 'paid Rs.10,00,000/- in full'), 'a full stop in front of the number does not break it');
  assert.deepEqual(quoteNumbers('Rs. 5,00,00,000 and 50,00,000').sort((a, b) => a - b), [5000000, 50000000]);
  assert.deepEqual(numberTokens('1201770100895458,90000,NAME').sort((a, b) => a - b), [90000, 1201770100895458]);
  assert.deepEqual(numberTokens('x,12,34,567.5 y').sort(), [1234567.5]);
  assert.deepEqual(numberTokens('Total 4,50,00,000 4,50,00,000').sort(), [45000000, 45000000]);
});

test('a quote that is only a number is found when the page holds the same number, written in any way', () => {
  const idx = pageIndex('Outstanding 9529109.17 as on 31 March. Share capital 4,50,00,000 and 4,500,000 shares. Rate 8.9 and 10');
  assert.ok(numericQuoteFound(idx, '9529109'), 'the page has decimals the quote left out');
  assert.ok(numericQuoteFound(idx, '45000000'), 'Indian grouping on the page');
  assert.ok(numericQuoteFound(idx, 'Rs. 4,500,000/-'));
  assert.ok(!numericQuoteFound(idx, '9529110'), 'a number that is not there');
  assert.ok(!numericQuoteFound(idx, '10'), 'fewer than four digits never counts');
  assert.ok(!numericQuoteFound(idx, '8.9'), 'fewer than four digits never counts');
  assert.ok(!numericQuoteFound(idx, 'about 9529109'), 'a quote with words is checked the normal way');
  assert.ok(!numericQuoteFound(pageIndex(''), '9529109'));
});

test('a table row with its cells in another order is found only when every word and number is close together on the page', () => {
  const page = pageIndex('List of directors Name Designation DIN Shares held RAHUL GUPTA Director 02585172 3150000 NIDHI GUPTA Director 03354277 1350000 Total 4500000');
  assert.ok(tableQuoteFound(page, 'RAHUL GUPTA | 02585172 | Director | 3150000'));
  assert.ok(tableQuoteFound(page, 'Director | NIDHI GUPTA | 1350000 | 03354277'), 'cells in another order');
  assert.ok(!tableQuoteFound(page, 'RAHUL GUPTA | 02585172 | Director | 3150001'), 'one number is not on the page');
  assert.ok(!tableQuoteFound(page, 'Total shares of Rahul Gupta director 4500000'), 'a sentence of its own is not a table row (one number only)');
  const far = pageIndex('RAHUL GUPTA ' + 'filler word '.repeat(200) + ' Director 02585172 3150000');
  assert.ok(!tableQuoteFound(far, 'RAHUL GUPTA | 02585172 | Director | 3150000'), 'far apart on the page');
});

test('quotes of both new kinds are used when a fact is validated, in a spreadsheet and in a PDF', async () => {
  const sheet = await prepare({ kind: 'text', buf: Buffer.from('Lender,Outstanding,Rate\nHDFC,9529109.17,8.9\nIOB,1387926,8.75\n'), name: 'mis.csv' }, cfg);
  const debt = RECIPES.debt;
  const f1 = { metric: 'outstanding_amount', scope: 'hdfc', period: '2025-03-31', value: 0.952911, unit: 'INR_crore', page: 1, quote: '9529109', confidence: 'high' };
  const f2 = { metric: 'outstanding_amount', scope: 'iob', period: '2025-03-31', value: 0.138793, unit: 'INR_crore', page: 1, quote: '1387926', confidence: 'high' };
  const f3 = { metric: 'outstanding_amount', scope: 'axis', period: '2025-03-31', value: 0.5, unit: 'INR_crore', page: 1, quote: '5000000', confidence: 'high' };
  const r = validateAnswer({ doc: { ...baseDoc, type: 'other' }, flags: [], records: [], facts: [f1, f2, f3] }, { recipe: debt, prep: sheet, win: sheet.windows[0] });
  const by = Object.fromEntries(r.facts.map((x) => [x.scope, x]));
  assert.equal(by.hdfc.status, 'verified');
  assert.equal(by.iob.status, 'verified');
  assert.equal(by.axis.status, 'unverified');
  assert.equal(by.axis.reason, 'quote_not_found');

  const prep = await pdfPrep([['Directors and shareholding', 'Name DIN Designation Shares', 'RAHUL GUPTA 02585172 Director 3150000', 'Paid up capital 4,50,00,000']]);
  const people = RECIPES.people;
  const g1 = { metric: 'shares_held', scope: 'rahul gupta', period: '2016-03-31', value: 3150000, unit: 'shares', page: 1, quote: 'RAHUL GUPTA | 02585172 | Director | 3150000', confidence: 'high' };
  const g2 = { metric: 'shares_held', scope: 'rahul gupta 2', period: '2016-03-31', value: 3150001, unit: 'shares', page: 1, quote: 'RAHUL GUPTA | 02585172 | Director | 3150001', confidence: 'high' };
  const r2 = validateAnswer({ doc: { ...baseDoc, type: 'shareholding_pattern' }, flags: [], records: [], facts: [g1, g2] }, { recipe: people, prep, win: prep.windows[0] });
  const by2 = Object.fromEntries(r2.facts.map((x) => [x.scope, x]));
  assert.equal(by2['rahul gupta'].status, 'verified');
  assert.equal(by2['rahul gupta 2'].status, 'unverified');
  // notes and records keep the strict check: a table-row style quote is not enough for them
  const r3 = validateAnswer({ doc: { ...baseDoc, type: 'shareholding_pattern' }, flags: [], facts: [], records: [],
    notes: [{ topic: 'other', text: 'Rahul Gupta holds shares as a director', page: 1, quote: 'Director RAHUL GUPTA | 3150000 | 02585172', confidence: 'high' }] }, { recipe: people, prep, win: prep.windows[0] });
  assert.equal(r3.notes[0].status, 'unverified');
});

test('a share printed as a fraction ("0.7 Pure" in an XBRL form) is stored as a percent', async () => {
  const prep = await pdfPrep([['PercentageOfShareholdingInCompany [at 2014-03-31]: 0.7 Pure']]);
  const people = RECIPES.people;
  const quote = 'PercentageOfShareholdingInCompany [at 2014-03-31]: 0.7 Pure';
  const a = { metric: 'holding_percent', scope: 'rahul gupta', period: '2014-03-31', value: 0.7, unit: 'percent', page: 1, quote, confidence: 'high' };
  const b = { metric: 'holding_percent', scope: 'nidhi gupta', period: '2014-03-31', value: 70, unit: 'percent', page: 1, quote, confidence: 'high' };
  const c = { metric: 'holding_percent', scope: 'plain', period: '2014-03-31', value: 0.7, unit: 'percent', page: 1, quote: 'PercentageOfShareholdingInCompany [at 2014-03-31]: 0.7', confidence: 'high' };
  const r = validateAnswer({ doc: { ...baseDoc, type: 'roc_form' }, flags: [], records: [], facts: [a, b, c] }, { recipe: people, prep, win: prep.windows[0] });
  const by = Object.fromEntries(r.facts.map((x) => [x.scope, x]));
  assert.equal(by['rahul gupta'].value, 70);
  assert.equal(by['rahul gupta'].status, 'verified');
  assert.equal(by['nidhi gupta'].value, 70);
  assert.equal(by['nidhi gupta'].status, 'verified');
  assert.equal(by.plain.value, 0.7, 'without the word "Pure" the number is left as printed');
});

// ---------- pages read by OCR (version 1.2.5) ----------
const SCAN = [
  'BALANCE SHEET AS AT 31ST MARCH 2022',
  'Share Capital 4,50,00,000 4,50,00,000',
  'Reserves and Surplus 22,16,71,105 17,02,45,201',
  'Total Borrowings 25,10,67,200 19,91,53,861',
  'Note: Authorised Share Capital Rs. 5,00,00,000 divided into',
  '50,00,000 Equity Shares of Rs. 10/- each.',
].join('\n');

test('OCR check: a quote that is on the scanned page is found, also with the small slips OCR makes', () => {
  const page = pageIndex(SCAN);
  assert.equal(ocrQuoteFound(page, 'Reserves and Surplus 22,16,71,105'), true, 'exact');
  // one wrong letter in two words, and the commas of a number turned into points
  const slipped = pageIndex(SCAN.replace('Reserves', 'Reserver').replace('Borrowings', 'Borrow1ngs').replace('25,10,67,200', '25.10.67.200'));
  assert.equal(ocrQuoteFound(slipped, 'Reserves and Surplus 22,16,71,105'), true);
  assert.equal(ocrQuoteFound(slipped, 'Total Borrowings 25,10,67,200'), true, 'five or more digits: commas and points do not matter');
  // the page text split a word
  assert.equal(ocrQuoteFound(pageIndex(SCAN.replace('Authorised', 'Author ised')), 'Authorised Share Capital Rs. 5,00,00,000'), true);
});

test('OCR check: a number that is not on the page, or words that are not on the page, never pass', () => {
  const page = pageIndex(SCAN);
  assert.equal(ocrQuoteFound(page, 'Reserves and Surplus 22,16,71,106'), false, 'one digit different');
  assert.equal(ocrQuoteFound(page, 'Reserves and Surplus 1,22,16,71,105'), false, 'a digit more');
  assert.equal(ocrQuoteFound(page, 'Revenue from operations 22,16,71,105'), false, 'the number is there, the words are not');
  assert.equal(ocrQuoteFound(page, 'The company has been profitable for many years running'), false, 'a sentence that is not there');
  assert.equal(ocrQuoteFound(page, 'Total Borrowings of the company'), false, 'a short sentence without a number is too little to go on');
  assert.equal(ocrQuoteFound(page, 'Total Borrowings'), true, 'the exact words are on the page (the ordinary check)');
  assert.equal(ocrQuoteFound(pageIndex(''), 'Share Capital 4,50,00,000'), false, 'nothing was read from the page');
  assert.equal(ocrQuoteFound(pageIndex('Total 3 lines on this page'), '98765432'), false);
});

test('OCR check: a quote that is only a number is found even when OCR changed its commas', () => {
  const page = pageIndex('Rs. 4,50,00.000 paid up');
  assert.equal(ocrQuoteFound(page, '4,50,00,000'), true);
  assert.equal(ocrQuoteFound(page, '4,50,00,001'), false);
  assert.equal(ocrQuoteFound(page, '450'), false, 'a short number alone says nothing');
});

test('version 1.2.5: in the loose matches too, every number of the quote must be a whole number of the page (a piece of another number does not count)', () => {
  const page = pageIndex('Reserves and Surplus 22,16,71,105 17,02,45,201\nTotal Borrowings 25,10,67,200 19,91,53,861\nOther Income 1,23,38,687 98,12,440');
  // "201" ends another number of the page, "25 10 67" and the words are all there: still a different number
  assert.equal(quoteFoundOnPage(page, 'Total Borrowings 25,10,67,201', true), false);
  assert.equal(quoteFoundOnPage(page, 'Total Borrowings 25,10,67,200', true), true);
  assert.equal(quoteFoundOnPage(page, 'Total Borrowings 25,10,67,200 19,91,53,861', true), true);
  // a table row with the cells in another order is still found when its numbers are the page's numbers
  assert.equal(tableQuoteFound(page, '19,91,53,861 | 25,10,67,200 | Total Borrowings'), true);
  assert.equal(tableQuoteFound(page, '19,91,53,861 | 25,10,67,201 | Total Borrowings'), false);
  // the loose word match no longer lets a quote through with a number that is nowhere on the page
  assert.equal(quoteFound(norm('Reserves and Surplus 22 16 71 105 17 02 45 201 and more'), 'Reserves and Surplus 22,16,71,105 17,02,45,299'), false);
});

test('version 1.2.6: a number with international grouping (284,008,500) is ONE number, like the Indian form (28,40,08,500)', () => {
  assert.deepEqual(numberTokens('Trade receivable 284,008,500'), [284008500]);
  assert.deepEqual(numberTokens('Nidhi Gupta 1,350,000'), [1350000]);
  assert.deepEqual(numberTokens('Total Expenses | 3,650,946.47 | 3,515,479.59'), [3650946.47, 3515479.59]);
  assert.deepEqual(numberTokens('Net Cash used (38,437,357)'), [38437357]);
  assert.deepEqual(numberTokens('Trade receivable 28,40,08,500'), [284008500]);
  assert.deepEqual(numberTokens('Rs. 5,00,00,000 divided into 50,00,000 shares'), [50000000, 5000000]);
  assert.deepEqual(numberTokens('1201770100895458,90000,NAME'), [1201770100895458, 90000], 'table cells are still separate numbers');
  // the figure is in the quote when the quote is written in either way
  assert.equal(valueInQuote(28.40085, '(c) Trade receivable 284,008,500', 'INR_crore'), true);
  assert.equal(valueInQuote(28.40085, '(c) Trade receivable 28,40,08,500', 'INR_crore'), true);
  assert.equal(valueInQuote(1350000, 'Nidhi Gupta 1,350,000', 'shares'), true);
  assert.equal(valueInQuote(0.272202, '2,722,024.55 | 2,706,816.91', 'INR_crore'), true);
  assert.equal(valueInQuote(3.843736, 'Net Cash used in Investing Activities(B) (38,437,357)', 'INR_crore'), true, 'the sign is not part of the quote');
  // and a piece of it is still not the figure
  assert.equal(valueInQuote(0.0284008, 'Trade receivable 284,008,500', 'INR_crore'), false);
  assert.equal(valueInQuote(284008, 'Trade receivable 284,008,500', 'INR'), false, 'the 284,008 inside 284,008,500');
  assert.equal(valueInQuote(0.000001, 'Other Income 12,338,687', 'INR_crore'), false, 'a really wrong figure is still caught');
  assert.equal(valueInQuote(1.8, 'Sanctioned Amount : Rs.18,00,00,000/-', 'INR_crore'), false, '18 crore is not 1.8 crore');
  // a quote written with international grouping is found on a page written the same way
  const page = pageIndex('Trade receivable 284,008,500 261,119,300\nRevenue From Operations 329,066,203');
  assert.equal(quoteFoundOnPage(page, 'Revenue From Operations 329,066,203', true), true);
  assert.equal(quoteFoundOnPage(page, 'Revenue From Operations 329,066,204', true), false);
});

// ---------- version 1.2.7: the financial year stated by an MCA e-form quote wins over the model's label ----------
test('version 1.2.7: periodFromQuote reads a whole Indian financial year or a date from an e-form quote, and nothing else', () => {
  assert.equal(periodFromQuote('RevenueFromOperations [2022-04-01 to 2023-03-31]: 329066203 INR'), 'FY2022-23');
  assert.equal(periodFromQuote('ShareholdersFunds [at 2023-03-31]: 272202455 INR'), '2023-03-31');
  assert.equal(periodFromQuote('Revenue [2022-04-01 to 2022-09-30]: 100 INR'), null, 'half a year is not a financial year');
  assert.equal(periodFromQuote('Revenue [2021-04-01 to 2022-03-31] 5 and [2022-04-01 to 2023-03-31] 6'), null, 'two periods in one quote: nothing safe to say');
  assert.equal(periodFromQuote('Revenue from operations Rs 120.50 crore for FY 2025-26'), null);
  assert.equal(periodFromQuote(''), null); assert.equal(periodFromQuote(null), null);
});

test('version 1.2.7: fixPeriod changes a year for a year and a date for a date, never one kind into the other', () => {
  const q = 'RevenueFromOperations [2022-04-01 to 2023-03-31]: 329066203 INR';
  assert.equal(fixPeriod('FY2025-26', q), 'FY2022-23');
  assert.equal(fixPeriod('FY2022-23', q), 'FY2022-23');
  assert.equal(fixPeriod('2023-03-31', q), '2023-03-31', 'a date label is not turned into a year');
  assert.equal(fixPeriod('2024-03-31', 'ShareholdersFunds [at 2023-03-31]: 272202455 INR'), '2023-03-31');
  assert.equal(fixPeriod('FY2025-26', 'ShareholdersFunds [at 2023-03-31]: 272202455 INR'), 'FY2025-26', 'a year label is not turned into a date');
  assert.equal(fixPeriod('FY2025-26', 'Revenue from operations Rs 120.50 crore'), 'FY2025-26', 'no period in the quote: the label stays');
});

test('version 1.2.7: a figure whose e-form quote says FY2022-23 is stored under FY2022-23 even when the model wrote the example year', async () => {
  const quote = 'RevenueFromOperations [2022-04-01 to 2023-03-31]: 329066203 INR';
  const prep = await pdfPrep([[quote]]);
  const r = validateAnswer({ doc: baseDoc, flags: [], records: [], facts: [fact({ period: 'FY2025-26', value: 329066203, unit: 'INR', quote })] }, { recipe: fin, prep, win: prep.windows[0] });
  assert.equal(r.facts.length, 1);
  const f = r.facts[0];
  assert.equal(f.period, 'FY2022-23');
  assert.equal(f.periodWas, 'FY2025-26');
  assert.equal(f.key, 'revenue_from_operations|FY2022-23|rpel|standalone');
  assert.equal(f.value, 32.90662);
  assert.equal(f.status, 'verified');
  const plain = validateAnswer({ doc: baseDoc, flags: [], records: [], facts: [fact({ period: 'FY2022-23', value: 329066203, unit: 'INR', quote })] }, { recipe: fin, prep, win: prep.windows[0] });
  assert.equal(plain.facts[0].period, 'FY2022-23', 'a correct label stays correct');
  assert.equal('periodWas' in plain.facts[0], false);
});

test('version 1.2.7: the Indian form with a three-digit first group (184,46,18,140, as e-form text prints it) is ONE number', () => {
  assert.deepEqual(numberTokens('Total revenue from operations 184,46,18,140'), [1844618140]);
  assert.deepEqual(numberTokens('Total revenue 807,06,43,054 116,64,82,359'), [8070643054, 1166482359]);
  assert.deepEqual(numberTokens('Total 1,23,45,678 and 12,345,678 and 284,008,500 and 50,00,000'), [12345678, 12345678, 284008500, 5000000]);
  assert.ok(valueInQuote(1844618140, 'Total revenue from operations 184,46,18,140', 'INR'));
  assert.ok(valueInQuote(184.461814, 'Total revenue from operations 184,46,18,140', 'INR_crore'));
  assert.ok(!valueInQuote(18.4461814, 'Total revenue from operations 184,46,18,140', 'INR_crore'), 'a figure ten times too small is still caught');
  assert.ok(!valueInQuote(184, 'Total revenue from operations 184,46,18,140', 'INR_crore'), 'and so is a piece of the number');
  const pg = pageIndex('Total revenue from operations 184,46,18,140 for the year');
  assert.equal(quoteFoundOnPage(pg, 'Total revenue from operations 184,46,18,140', true), true);
  assert.equal(quoteFoundOnPage(pg, 'Total revenue from operations 184,46,18,141', true), false);
});

test('version 1.2.7: "Amount in hundreds" has its own unit, so 3,290,662.03 printed in hundreds is Rs. 32.9 crore and not Rs. 3.29 lakh', async () => {
  const quote = 'Total Revenue 3,290,662.03';
  const prep = await pdfPrep([['Statement of Profit and Loss Account for the year ended March 31, 2023', '(Amount in hundreds, unless otherwise stated)', quote]]);
  const r = validateAnswer({ doc: baseDoc, flags: [], records: [], facts: [fact({ metric: 'total_income', value: 3290662.03, unit: 'INR_hundred', quote })] }, { recipe: fin, prep, win: prep.windows[0] });
  assert.equal(r.facts.length, 1);
  assert.equal(r.facts[0].unit, 'INR_crore');
  assert.equal(r.facts[0].value, 32.906620);
  assert.equal(r.facts[0].status, 'verified');
  assert.ok(valueInQuote(3290662.03, quote, 'INR_hundred'));
  assert.ok(!valueInQuote(329066203, quote, 'INR_hundred'), 'a number that is not in the quote is still caught');
});
