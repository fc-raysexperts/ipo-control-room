import test from 'node:test';
import assert from 'node:assert/strict';
import { Resolver, docRank, RANK, cmpDate } from '../lib/resolve.js';

const F = (o) => ({ kind: 'fact', key: 'net_worth|2026-03-31|standalone', metric: 'net_worth', period: '2026-03-31', scope: 'standalone', value: 40, unit: 'INR_crore', page: 3, quote: 'Net worth 40', confidence: 'high', status: 'verified', reason: null, ...o });
const src = (id, extra = {}) => ({ fileId: id, path: 'p/' + id, name: id + '.pdf', docType: 'audited_financials', ...extra });

test('document type decides the source order', () => {
  assert.equal(docRank('audited_financials'), RANK.audited);
  assert.equal(docRank('sanction_letter'), RANK.official);
  assert.equal(docRank('tax_notice_or_order'), RANK.official);
  assert.equal(docRank('presentation'), RANK.earlier);
  assert.equal(docRank('other'), RANK.earlier);
});

test('first verified value is stored with its source', () => {
  const r = new Resolver();
  const s = r.applyFact(F(), src('a'), RANK.audited);
  assert.equal(s.applied, 1);
  assert.equal(r.facts['net_worth|2026-03-31|standalone'].value, 40);
  assert.equal(r.dirty.facts, true);
});

test('a better source replaces the value and keeps the old one in history', () => {
  const r = new Resolver();
  r.applyFact(F({ value: 38 }), src('late', { docType: 'presentation' }), RANK.earlier);
  r.applyFact(F({ value: 40 }), src('aud'), RANK.audited);
  const cur = r.facts['net_worth|2026-03-31|standalone'];
  assert.equal(cur.value, 40);
  assert.equal(cur.rank, RANK.audited);
  assert.equal(cur.history.length, 1);
  assert.equal(cur.history[0].value, 38);
});

test('a lower source never replaces; it is noted as another source', () => {
  const r = new Resolver();
  r.applyFact(F({ value: 40 }), src('aud'), RANK.audited);
  const s = r.applyFact(F({ value: 38 }), src('pres', { docType: 'presentation' }), RANK.earlier);
  assert.equal(s.kept, 1);
  const cur = r.facts['net_worth|2026-03-31|standalone'];
  assert.equal(cur.value, 40);
  assert.equal(cur.also.length, 1);
  assert.equal(r.inbox.length, 0); // no cross-source discrepancy tables
});

test('the same value from the same rank is just another source', () => {
  const r = new Resolver();
  r.applyFact(F(), src('a'), RANK.audited);
  const s = r.applyFact(F(), src('b'), RANK.audited);
  assert.equal(s.kept, 1);
  assert.equal(r.facts['net_worth|2026-03-31|standalone'].also.length, 1);
  assert.equal(r.inbox.length, 0);
});

test('two equal-rank sources that disagree go to the inbox and change nothing', () => {
  const r = new Resolver();
  r.applyFact(F({ value: 40 }), src('a'), RANK.audited);
  const s = r.applyFact(F({ value: 41 }), src('b'), RANK.audited);
  assert.equal(s.inbox, 1);
  assert.equal(r.facts['net_worth|2026-03-31|standalone'].value, 40);
  assert.equal(r.inbox[0].kind, 'conflict');
  // identical conflict again is not duplicated
  r.applyFact(F({ value: 41 }), src('b'), RANK.audited);
  assert.equal(r.inbox.length, 1);
});

test('unverified or low-confidence facts wait in the inbox and never apply', () => {
  const r = new Resolver();
  r.applyFact(F({ status: 'unverified', reason: 'quote_not_found' }), src('a'), RANK.audited);
  r.applyFact(F({ value: 77, confidence: 'low' }), src('b'), RANK.audited);
  assert.equal(Object.keys(r.facts).length, 0);
  assert.deepEqual(r.inbox.map((i) => i.reason), ['quote_not_found', 'low_confidence']);
});

const REC = (o = {}) => ({ kind: 'record', id: 'abc', type: 'litigation', title: 'Case 1', attrs: { forum: 'High Court' }, page: 1, quote: 'q', status: 'verified', reason: null, ...o });

test('the same record seen in several files is stored once and merges what each file adds', () => {
  const r = new Resolver();
  r.applyRecord(REC({ status: 'unverified' }), src('a'));
  r.applyRecord(REC({ attrs: { forum: 'x', stage: 'hearing' } }), src('b'));
  r.applyRecord(REC(), src('b')); // same file and page again: not added twice
  const rec = r.records.litigation.abc;
  assert.equal(rec.sources.length, 2);
  assert.deepEqual(rec.attrs, { forum: 'High Court', stage: 'hearing' }); // first value kept
  assert.equal(rec.status, 'verified');
  assert.ok(r.dirty.records.has('litigation'));
});

test('applying a whole file: flags that matter reach the inbox; unreadable files are reported', () => {
  const r = new Resolver();
  const res = {
    doc: { type: 'audited_financials', readable: true, matches_expected: true, title: 'FS', date: '2026-03-31' },
    facts: [F()], records: [REC()], flags: [{ kind: 'deadline', text: 'Pay by 31 Oct', page: 2, quote: null }, { kind: 'other', text: 'colourful cover', page: 1, quote: null }, { kind: 'other', text: 'Penal charge applies', page: 1, quote: null }],
  };
  const s = r.applyFile(res, { fileId: 'f1', path: 'p', name: 'n' });
  assert.deepEqual({ ...s, replaced: undefined }, { facts: 1, factsKept: 0, factsInbox: 0, records: 1, notes: 0, flags: 2, replaced: undefined });
  r.applyFile({ doc: { type: 'other', readable: false, matches_expected: true, title: 't', note: 'blurry' }, facts: [], records: [], flags: [] }, { fileId: 'f2', path: 'p2', name: 'n2' });
  assert.ok(r.inbox.some((i) => i.kind === 'unreadable_file'));
});

test('state round-trips: a new Resolver built from saved state behaves the same', () => {
  const a = new Resolver();
  a.applyFact(F(), src('a'), RANK.audited);
  a.applyFact(F({ value: 99 }), src('b'), RANK.audited);
  const b = new Resolver(JSON.parse(JSON.stringify({ facts: a.facts, inbox: a.inbox, records: a.records })));
  b.applyFact(F({ value: 99 }), src('b'), RANK.audited);
  assert.equal(b.inbox.length, 1); // conflict already known
});

test('the inbox is capped', () => {
  const r = new Resolver();
  for (let i = 0; i < 5100; i++) r.applyFact(F({ status: 'unverified', reason: 'x', value: i }), src('f' + i), RANK.earlier);
  assert.equal(r.inbox.length, 5000);
});

const NOTE = (o = {}) => ({ kind: 'note', id: 'a1b2c3d4e5f60718', topic: 'borrowings_and_security', text: 'The company may not create a charge without lender consent.', page: 2, quote: 'shall not create any charge', confidence: 'high', status: 'verified', reason: null, ...o });

test('cmpDate compares at the precision both dates have, and says "cannot tell" otherwise', () => {
  assert.equal(cmpDate('2026-06-30', '2025-06-30'), 1);
  assert.equal(cmpDate('2025-05', '2025-06-30'), -1);
  assert.equal(cmpDate('2025-06', '2025-06-30'), 0);
  assert.equal(cmpDate('2026', '2025-12-31'), 1);
  assert.equal(cmpDate(null, '2025-06-30'), 0);
  assert.equal(cmpDate('', ''), 0);
});

test('two audited statements that differ: the later-dated one wins, in either order of arrival', () => {
  for (const order of [['old', 'new'], ['new', 'old']]) {
    const r = new Resolver();
    const give = { old: [F({ value: 40 }), src('old', { docDate: '2025-09-30' })], new: [F({ value: 41 }), src('new', { docDate: '2026-09-30' })] };
    for (const k of order) r.applyFact(give[k][0], give[k][1], RANK.audited);
    const cur = r.facts['net_worth|2026-03-31|standalone'];
    assert.equal(cur.value, 41, order.join('>'));
    assert.equal(cur.source.fileId, 'new');
    assert.deepEqual(cur.history.map((h) => h.value), [40]);
    assert.equal(r.inbox.length, 0);
  }
});

test('audited statements with equal or missing dates, and other same-rank papers, still go to a human', () => {
  const r = new Resolver();
  r.applyFact(F({ value: 40 }), src('a', { docDate: '2026-03-31' }), RANK.audited);
  r.applyFact(F({ value: 41 }), src('b', { docDate: '2026-03-31' }), RANK.audited);
  r.applyFact(F({ value: 42 }), src('c'), RANK.audited);
  assert.equal(r.inbox.length, 2);
  const o = new Resolver();
  o.applyFact(F({ value: 40 }), src('a', { docDate: '2025-01-01', docType: 'loan_agreement' }), RANK.official);
  o.applyFact(F({ value: 41 }), src('b', { docDate: '2026-01-01', docType: 'loan_agreement' }), RANK.official);
  assert.equal(o.facts['net_worth|2026-03-31|standalone'].value, 40);
  assert.equal(o.inbox.length, 1);
});

test('notes are stored once; another file adds a source; a verified copy upgrades an unverified one', () => {
  const r = new Resolver();
  r.applyNote(NOTE({ status: 'unverified', reason: 'quote_not_found', topic: 'other', confidence: 'low' }), src('a'));
  r.applyNote(NOTE(), src('b'));
  r.applyNote(NOTE(), src('b')); // same file and page: no duplicate
  const n = r.notes['a1b2c3d4e5f60718'];
  assert.equal(n.sources.length, 2);
  assert.equal(n.status, 'verified');
  assert.equal(n.topic, 'borrowings_and_security');
  assert.equal(n.confidence, 'high');
  assert.ok(r.dirty.notes.has('a'));
});

test('withdrawing a file: its only figure disappears, a lower source takes over, or the previous value returns', () => {
  const r = new Resolver();
  const k = 'net_worth|2026-03-31|standalone';
  r.applyFact(F({ value: 40 }), src('solo'), RANK.audited);
  r.dropFile('solo');
  assert.equal(r.facts[k], undefined);

  // a lower-ranked source steps up when the audited one is withdrawn
  r.applyFact(F({ value: 40 }), src('aud'), RANK.audited);
  r.applyFact(F({ value: 38 }), src('pres', { docType: 'presentation' }), RANK.earlier);
  r.dropFile('aud');
  assert.equal(r.facts[k].value, 38);
  assert.equal(r.facts[k].source.fileId, 'pres');
  assert.equal(r.facts[k].rank, RANK.earlier);
  assert.equal(r.facts[k].also.length, 0);

  // an earlier value that had been replaced returns when its replacement is withdrawn
  const h = new Resolver();
  h.applyFact(F({ value: 38 }), src('pres', { docType: 'presentation' }), RANK.earlier);
  h.applyFact(F({ value: 40 }), src('aud'), RANK.audited);
  assert.equal(h.facts[k].history.length, 1);
  h.dropFile('aud');
  assert.equal(h.facts[k].value, 38);
  assert.equal(h.facts[k].history.length, 0);

  // a file that was only a secondary source just leaves
  const a = new Resolver();
  a.applyFact(F({ value: 40 }), src('aud'), RANK.audited);
  a.applyFact(F({ value: 40 }), src('copy'), RANK.audited);
  a.dropFile('copy');
  assert.equal(a.facts[k].value, 40);
  assert.equal(a.facts[k].also.length, 0);
});

test('withdrawing a file clears its register entries, notes and inbox items', () => {
  const r = new Resolver();
  r.applyRecord(REC({ id: 'only' }), src('a'));
  r.applyRecord(REC({ id: 'shared' }), src('a'));
  r.applyRecord(REC({ id: 'shared' }), src('b'));
  r.applyNote(NOTE({ id: 'f000000000000001' }), src('a'));
  r.applyNote(NOTE({ id: '0000000000000002' }), src('a'));
  r.applyNote(NOTE({ id: '0000000000000002' }), src('b'));
  r.applyFact(F({ status: 'unverified', reason: 'quote_not_found' }), src('a'), RANK.audited);
  r.applyFact(F({ value: 40 }), src('b'), RANK.audited);
  r.applyFact(F({ value: 41 }), src('c'), RANK.audited); // conflict against b, recorded with source c
  const s = r.dropFile('a');
  assert.equal(s.records, 2);
  assert.equal(s.sharedRecords, 1);
  assert.equal(r.records.litigation.only, undefined);
  assert.equal(r.records.litigation.shared.sources.length, 1);
  assert.equal(r.notes['f000000000000001'], undefined);
  assert.equal(r.notes['0000000000000002'].sources.length, 1);
  assert.equal(s.inbox, 1);
  assert.ok(r.inbox.every((i) => i.source.fileId !== 'a'));
  // dropping b marks the conflict raised against its number as no longer current, but keeps it visible
  r.dropFile('b');
  assert.equal(r.inbox.find((i) => i.kind === 'conflict').stale, true);
  // the same inbox item can be raised again later
  r.applyFact(F({ status: 'unverified', reason: 'quote_not_found' }), src('a'), RANK.audited);
  assert.ok(r.inbox.some((i) => i.kind === 'unverified_fact'));
});

test('an edited file is applied from scratch: old figures, notes and register entries from it do not survive', () => {
  const r = new Resolver();
  const doc = { type: 'audited_financials', readable: true, matches_expected: true, title: 'FS', date: '2026-03-31' };
  const k1 = 'net_worth|2026-03-31|standalone', k2 = 'revenue_from_operations|FY2025-26|standalone';
  r.applyFile({ doc, facts: [F({ value: 40 }), F({ key: k2, metric: 'revenue_from_operations', value: 120 })], records: [REC()], notes: [NOTE()], flags: [] }, { fileId: 'f1', path: 'p', name: 'n' });
  // the edited version no longer has revenue or the case or the note, and net worth changed
  const s = r.applyFile({ doc, facts: [F({ value: 45 })], records: [], notes: [NOTE({ id: '9999999999999999', text: 'A new statement that is long enough.' })], flags: [] }, { fileId: 'f1', path: 'p', name: 'n' });
  assert.equal(r.facts[k1].value, 45);
  assert.equal(r.facts[k1].history.length, 0);
  assert.equal(r.facts[k2], undefined);
  assert.equal(r.records.litigation.abc, undefined);
  assert.deepEqual(Object.keys(r.notes), ['9999999999999999']);
  assert.equal(s.replaced.facts, 2);
});
