// Version 1.4.0: the data file for the website (live/data.js). Red flags and legal items must reach the Internal block only.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { FileStore } from '../lib/store.js';
import { buildSnapshot, renderLiveJs, readLiveJs, publishLive, HIDDEN_NOTE_TOPICS, HIDDEN_RECORD_TYPES, RED_STATUS } from '../lib/publish.js';

const tmp = () => fs.mkdtempSync(path.join(os.tmpdir(), 'rpel-pub-'));
const file = (id, over = {}) => ({ id, name: `${id}.pdf`, path: 'Financial Information/Annual report', kind: 'pdf', status: 'done', modified: '2026-10-01T10:00:00Z', doneAt: '2026-10-28T10:00:00Z', docType: 'audited_financials', ...over });
const fact = (metric, period, value, over = {}) => ({
  key: `${metric}|${period}|rays power experts limited|standalone`, metric, period, entity: 'Rays Power Experts Limited', scope: 'standalone', value, unit: 'INR_crore',
  rank: 2, source: { fileId: 'f1', name: 'Audited accounts 2023-24.pdf', path: 'Financial Information', page: 12, quote: 'x' }, also: [], history: [], ...over,
});
const note = (id, topic, text, over = {}) => ({ id, topic, text, status: 'verified', confidence: 'high', sources: [{ fileId: 'f1', name: 'Loan agreement.pdf', page: 3 }], ...over });
const rec = (type, id, title, over = {}) => ({ type, id, title, status: 'verified', attrs: { lender: 'HDFC Bank' }, parties: ['HDFC Bank'], date: '2025-03-12', sources: [{ fileId: 'f2', name: 'Sanction.pdf', page: 1 }], ...over });
const RED = 'Income tax penalty of Rs. 10,16,120/- imposed under section 270A';

function state() {
  return {
    files: {
      f1: file('f1'), f2: file('f2', { path: 'Financial Indebtedness', docType: 'loan_agreement' }),
      f3: file('f3', { status: 'gone' }), f4: file('f4', { status: 'pending', doneAt: null }), f5: file('f5', { status: 'failed' }),
      z1: file('z1', { name: 'pack.zip', kind: 'zip' }), c1: file('c1', { parent: 'z1', path: 'Financial Information/Annual report/pack.zip' }),
    },
    facts: {
      a: fact('revenue_from_operations', 'FY2023-24', 123.45), b: fact('net_worth', 'FY2023-24', 80.5, { rank: 0 }),
      c: { ...fact('profit_after_tax', 'FY2023-24', 9), metric: 'not_a_known_metric' },
    },
    records: {
      loan_facility: { r1: rec('loan_facility', 'r1', 'HDFC cash credit'), r2: rec('loan_facility', 'r2', 'Unchecked loan', { status: 'unverified' }) },
      tax_proceeding: { t1: rec('tax_proceeding', 't1', 'AY 2022-23 demand') },
      litigation: { l1: rec('litigation', 'l1', 'Case against the company') },
      bank_account: { b1: rec('bank_account', 'b1', 'HDFC statement') },
    },
    notes: {
      n1: note('n1', 'borrowings_and_security', 'The cash credit is secured by a first charge on current assets.'),
      n2: note('n2', 'risk_or_red_flag', 'A showcause notice is pending against the company.'),
      n3: note('n3', 'tax_matters', 'Assessment order raised a demand for AY 2022-23.'),
      n4: note('n4', 'insurance', 'Low confidence statement that must not appear.', { confidence: 'low' }),
      n5: note('n5', 'insurance', 'Unchecked statement that must not appear.', { status: 'unverified' }),
      n6: note('n6', 'litigation_and_disputes', 'A civil suit is pending in the Delhi High Court.'),
    },
    inbox: [
      { id: 'i1', kind: 'flag_red_flag', reason: 'red_flag', value: RED, source: { name: 'Paper book.pdf', path: 'Litigation/Tax/Paper book.pdf', page: 24 } },
      { id: 'i2', kind: 'flag_contradiction', reason: 'contradiction', value: 'Dates disagree', source: { name: 'LOI.pdf', path: 'Group/LOI.pdf', page: 1 } },
      { id: 'i3', kind: 'unverified_fact', reason: 'quote_not_found', key: 'interest_rate_percent|FY2025-26|rpel|hdfc', value: 8.85, source: { name: 'MIS.xlsx', path: 'Financial Indebtedness', page: 1 } },
    ],
  };
}
const NOW = Date.parse('2026-11-02T12:00:00Z');

test('progress counts direct files only, not archive contents or removed files', () => {
  const s = buildSnapshot({ ...state(), now: NOW });
  assert.equal(s.prog.all, 6); // everything but the removed file
  assert.equal(s.prog.direct, 5); // without the file inside the zip
  assert.equal(s.prog.done, 4); // f1 f2 z1 c1
  assert.equal(s.prog.doneDirect, 3);
  assert.equal(s.prog.failed, 1);
  assert.equal(s.prog.waiting, 1);
  assert.equal(s.prog.archives, 1);
  assert.equal(s.prog.lastRead, '2026-10-28');
  const fin = s.folders.find((f) => f[0] === 'Financial Information/Annual report');
  assert.deepEqual(fin.slice(1, 3), [4, 2]); // f1, f4, f5, z1 direct; f1 and z1 done
});

test('the file index lists only read files that are not archives', () => {
  const s = buildSnapshot({ ...state(), now: NOW });
  const names = s.idx.map((x) => x[0]).sort();
  assert.deepEqual(names, ['c1.pdf', 'f1.pdf', 'f2.pdf']);
  assert.equal(s.typ[s.idx.find((x) => x[0] === 'f2.pdf')[2]], 'loan_agreement');
});

test('figures: known metrics only, with entity, rank and source', () => {
  const s = buildSnapshot({ ...state(), now: NOW });
  assert.equal(s.figs.length, 2);
  const [mi, period, ei, scope, value, unit, rank, si, page] = s.figs.find((x) => x[4] === 123.45);
  assert.equal(s.metrics[mi][0], 'revenue_from_operations');
  assert.equal(period, 'FY2023-24'); assert.equal(s.ent[ei], 'Rays Power Experts Limited'); assert.equal(scope, 'standalone');
  assert.equal(unit, 'cr'); assert.equal(rank, 2); assert.equal(s.nm[si], 'Audited accounts 2023-24.pdf'); assert.equal(page, 12);
  assert.equal(s.rankWords[0], 'Signed off');
});

test('written details: checked notes only, and nothing about disputes, tax or risk in the main block', () => {
  const s = buildSnapshot({ ...state(), now: NOW });
  const main = JSON.stringify([s.topics, s.regs, s.figs, s.prog, s.folders, s.idx, s.metrics]);
  assert.ok(main.includes('first charge on current assets'));
  for (const bad of ['showcause', 'Assessment order', 'Delhi High Court', 'Low confidence', 'Unchecked statement', 'Unchecked loan', RED, 'AY 2022-23 demand', 'Case against the company']) {
    assert.ok(!main.includes(bad), `main block must not contain: ${bad}`);
  }
  assert.deepEqual(s.topics.map((t) => t[0]), ['borrowings_and_security']);
  assert.equal(s.topics[0][1], 'Borrowings and security');
});

test('red flags, legal and tax entries and dispute notes go to the internal block only', () => {
  const s = buildSnapshot({ ...state(), now: NOW });
  assert.equal(s.internal.flags.length, 2);
  assert.equal(s.internal.flags[0][0], 'Red flag');
  assert.ok(s.internal.flags[0][1].includes('270A'));
  assert.deepEqual(s.internal.legal.map((r) => r[1]).sort(), ['AY 2022-23 demand', 'Case against the company']);
  assert.equal(s.internal.notes.length, 3);
  assert.equal(s.internal.openTotal, 3);
  assert.ok(HIDDEN_NOTE_TOPICS.has('risk_or_red_flag') && HIDDEN_RECORD_TYPES.has('litigation'));
});

test('papers about cases and settlements, expired entries and contingent liabilities stay off the main views', () => {
  const st = state();
  st.files.c2 = file('c2', { name: 'Order of the High Court.pdf', docType: 'court_order' });
  st.files.c3 = file('c3', { name: 'OTS offer SBI.pdf', docType: 'sanction_letter' });
  st.files.c4 = file('c4', { name: 'Sanction letter HDFC.pdf', docType: 'sanction_letter' });
  st.records.contingent_liability = { k1: rec('contingent_liability', 'k1', 'Disputed demand under appeal') };
  st.records.guarantee = {
    g1: rec('guarantee', 'g1', 'Bank guarantee to Airport Authority', { status_text: 'Expired on 30 Jun 2025' }),
    g2: rec('guarantee', 'g2', 'Bank guarantee to RVUNL', { status_text: 'Valid till 2027' }),
  };
  const s = buildSnapshot({ ...st, now: NOW });
  assert.ok(!s.idx.some((x) => /High Court|OTS/.test(x[0])), 'the file index must not name case or settlement papers');
  assert.ok(s.idx.some((x) => x[0] === 'Sanction letter HDFC.pdf'));
  assert.equal(s.prog.doneDirect, 6); // they are still counted as read
  const main = JSON.stringify([s.topics, s.regs, s.figs, s.idx]);
  assert.ok(!main.includes('Disputed demand') && !main.includes('Airport Authority'));
  assert.ok(main.includes('RVUNL'));
  assert.ok(s.internal.legal.some((r) => r[1] === 'Disputed demand under appeal'));
  assert.ok(s.internal.legal.some((r) => r[1] === 'Bank guarantee to Airport Authority'));
  assert.equal(s.regs.find((r) => r[0] === 'guarantee')[2], 1);
  assert.ok(RED_STATUS.test('Overdue') && !RED_STATUS.test('Valid till 2027') && !RED_STATUS.test('In force'));
});

test('bank statements are counted, not listed', () => {
  const s = buildSnapshot({ ...state(), now: NOW });
  assert.ok(!s.regs.some((r) => r[0] === 'bank_account'));
  assert.equal(s.recCounts.bank_account, 1);
  assert.equal(s.regs.find((r) => r[0] === 'loan_facility')[2], 1); // the unchecked loan is left out
});

test('the hash does not depend on the clock, but changes with the content', () => {
  const a = buildSnapshot({ ...state(), now: 1 }), b = buildSnapshot({ ...state(), now: 999999999 });
  assert.equal(a.h, b.h);
  const st = state(); st.facts.a.value = 124;
  assert.notEqual(buildSnapshot({ ...st, now: 1 }).h, a.h);
});

test('the data file can be read back', () => {
  const dir = tmp(); const f = path.join(dir, 'live', 'data.js');
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const s = buildSnapshot({ ...state(), now: NOW });
  fs.writeFileSync(f, renderLiveJs(s));
  assert.ok(fs.readFileSync(f, 'utf8').startsWith('/* Written by the data room reader'));
  assert.deepEqual(readLiveJs(f), JSON.parse(JSON.stringify(s)));
  assert.equal(readLiveJs(path.join(dir, 'missing.js')), null);
});

async function storeWith(st, dir) {
  const store = new FileStore(path.join(dir, 'store.json'));
  await store.hset('files', st.files);
  await store.set('facts', st.facts);
  await store.set('inbox', st.inbox);
  await store.set('rec_types', Object.keys(st.records));
  for (const [t, v] of Object.entries(st.records)) await store.set(`rec:${t}`, v);
  const shards = {};
  for (const n of Object.values(st.notes)) (shards[n.id[0]] ||= {})[n.id] = n;
  for (const [c, v] of Object.entries(shards)) await store.set(`notes:${c}`, v);
  return store;
}

test('publish writes once, then reports unchanged, then writes again after a change', async () => {
  const dir = tmp(); const f = path.join(dir, 'live', 'data.js');
  const store = await storeWith(state(), dir);
  const r1 = await publishLive(store, f, { allowLocal: true, now: NOW });
  assert.equal(r1.written, true);
  const r2 = await publishLive(store, f, { allowLocal: true, now: NOW + 86400000 });
  assert.equal(r2.written, false); assert.equal(r2.reason, 'unchanged');
  assert.equal(readLiveJs(f).at, '2026-11-02T12:00:00.000Z'); // the time stays at the last real change
  const facts = await store.get('facts'); facts.a.value = 130; await store.set('facts', facts);
  const r3 = await publishLive(store, f, { allowLocal: true, now: NOW + 2 * 86400000 });
  assert.equal(r3.written, true);
  assert.equal(readLiveJs(f).figs.find((x) => x[0] === 0)[4], 130);
});

test('publish refuses to run on a local file database, and on an empty one', async () => {
  const dir = tmp(); const f = path.join(dir, 'live', 'data.js');
  const store = await storeWith(state(), dir);
  await assert.rejects(() => publishLive(store, f, { now: NOW }), /needs the Upstash database/);
  const empty = new FileStore(path.join(dir, 'empty.json'));
  await assert.rejects(() => publishLive(empty, f, { allowLocal: true, now: NOW }), /no files yet/);
  assert.equal(fs.existsSync(f), false);
});

test('publish does not replace a good file with a much smaller one unless forced', async () => {
  const dir = tmp(); const f = path.join(dir, 'live', 'data.js');
  const big = state();
  for (let i = 0; i < 300; i++) big.notes[`a${i}`] = note(`a${i}`, 'insurance', `Cover statement number ${i} about the policy period and sums insured.`);
  const store = await storeWith(big, dir);
  await publishLive(store, f, { allowLocal: true, now: NOW });
  const small = await storeWith(state(), tmp());
  await assert.rejects(() => publishLive(small, f, { allowLocal: true, now: NOW + 1 }), /less than half/);
  assert.ok(readLiveJs(f).n.notes >= 300);
  const r = await publishLive(small, f, { allowLocal: true, force: true, now: NOW + 2 });
  assert.equal(r.written, true);
});
