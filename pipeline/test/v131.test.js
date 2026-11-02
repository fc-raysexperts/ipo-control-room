// Version 1.3.1: more signed-off figures, an unscoped reading of a decided number is closed with it, and a person can reject a wrong reading.
import test from 'node:test';
import assert from 'node:assert/strict';
import { Resolver, RANK } from '../lib/resolve.js';
import { parseDecisions, readDecisions, seedDecisions, compareDecisions, DECISION_COLUMNS, DECISIONS_FILE } from '../lib/decisions.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const HEAD = DECISION_COLUMNS.join(',');
const row = (o = {}) => {
  const r = { figure: 'authorised_share_capital', period: '2024-05-22', company: 'RPEL', scope: 'standalone', value: '6', page: '39', basis: 'EGM minutes of 22/05/2024', decided_on: '2026-11-02', note: '', ...o };
  return DECISION_COLUMNS.map((c) => (/[",\n]/.test(r[c]) ? `"${String(r[c]).replace(/"/g, '""')}"` : r[c])).join(',');
};
const KEY = 'authorised_share_capital|2024-05-22|rpel|standalone';
const UNSCOPED = 'authorised_share_capital|2024-05-22|rpel|unspecified';
const F = (o = {}) => ({ kind: 'fact', key: UNSCOPED, metric: 'authorised_share_capital', period: '2024-05-22', entity: 'RPEL', scope: 'unspecified', value: 6, unit: 'INR_crore', page: 7, quote: 'The share capital of the company is 60000000 rupees', confidence: 'high', status: 'unverified', reason: 'quote_not_found', ...o });
const src = (id) => ({ fileId: id, path: 'Section-I', name: id + '.pdf', docType: 'incorporation_document' });

test('an unscoped reading that states the decided number is closed with the decision', () => {
  const r = new Resolver({});
  r.applyFact(F(), src('emoa'), RANK.official);
  assert.equal(r.inbox.length, 1);
  const out = seedDecisions(r, parseDecisions(`${HEAD}\n${row()}\n`).decisions);
  assert.equal(out.closed, 1);
  assert.equal(r.inbox.length, 0);
  assert.equal(r.facts[KEY].value, 6);
});

test('an unscoped reading with another number stays in the inbox; so does one about another period or figure', () => {
  const r = new Resolver({});
  r.applyFact(F({ value: 5 }), src('old'), RANK.official);
  r.applyFact(F({ key: 'authorised_share_capital|2015-03-20|rpel|unspecified', period: '2015-03-20' }), src('mid'), RANK.official);
  r.applyFact(F({ key: 'paid_up_share_capital|2024-05-22|rpel|unspecified', metric: 'paid_up_share_capital' }), src('pu'), RANK.official);
  assert.equal(r.inbox.length, 3);
  seedDecisions(r, parseDecisions(`${HEAD}\n${row()}\n`).decisions);
  assert.equal(r.inbox.length, 3);
});

test('a scoped reading of another holder or facility is never closed by an unrelated decision', () => {
  const r = new Resolver({});
  r.applyFact(F({ key: 'authorised_share_capital|2024-05-22|rpel|rahul gupta', scope: 'rahul gupta' }), src('x'), RANK.official);
  seedDecisions(r, parseDecisions(`${HEAD}\n${row()}\n`).decisions);
  assert.equal(r.inbox.length, 1);
});

test('the shipped decisions.csv stays valid', () => {
  const r = readDecisions(DECISIONS_FILE);
  assert.deepEqual(r.problems, []);
  assert.ok(r.decisions.length >= 10);
  assert.equal(new Set(r.decisions.map((d) => d.key)).size, r.decisions.length, 'no figure decided twice');
});

// ---------------------------------------------------------------- reject rows
const BAD = 'shares_held|2024-05-23|rpel|rahul gupta';
const rej = (o = {}) => row({ figure: 'shares_held', period: '2024-05-23', company: 'RPEL', scope: 'rahul gupta', value: 'reject', page: '', basis: 'The letter says he intends to sell 1,95,750 shares; that is not his holding', note: '', ...o });
const G = (o = {}) => F({ key: BAD, metric: 'shares_held', period: '2024-05-23', scope: 'rahul gupta', value: 195750, unit: 'count', quote: 'I intent to transfer approx 1,95,750 shares', ...o });

test('the word reject in the value column is a signed-off "no": it needs evidence but no number', () => {
  const ok = parseDecisions(`${HEAD}\n${rej()}\n${rej({ period: '2024-05-24', value: 'Rejected' })}\n`);
  assert.deepEqual(ok.problems, []);
  assert.equal(ok.decisions.length, 2);
  assert.equal(ok.decisions[0].rejected, true);
  assert.equal(ok.decisions[0].value, null);
  assert.equal(ok.decisions[0].key, BAD);
  const noBasis = parseDecisions(`${HEAD}\n${rej({ basis: '' })}\n`);
  assert.equal(noBasis.decisions.length, 0);
  assert.match(noBasis.problems[0], /basis/);
  const typo = parseDecisions(`${HEAD}\n${rej({ value: 'rejct' })}\n`);
  assert.equal(typo.decisions.length, 0);
  assert.match(typo.problems[0], /reject/);
  const twice = parseDecisions(`${HEAD}\n${rej()}\n${row({ figure: 'shares_held', period: '2024-05-23', scope: 'rahul gupta', value: '3150000' })}\n`);
  assert.equal(twice.decisions.length, 1, 'a key is either decided or rejected, not both');
});

test('a rejected reading leaves the inbox, nothing is stored for it, and other readings stay', () => {
  const r = new Resolver({});
  r.applyFact(G(), src('letter'), RANK.official);
  r.applyFact(G({ key: 'shares_held|2024-05-23|rpel|nidhi gupta', scope: 'nidhi gupta' }), src('other'), RANK.official);
  assert.equal(r.inbox.length, 2);
  const out = seedDecisions(r, parseDecisions(`${HEAD}\n${rej()}\n`).decisions);
  assert.deepEqual([out.set, out.closed, out.rejected], [0, 1, 1]);
  assert.equal(r.inbox.length, 1);
  assert.equal(r.inbox[0].key, 'shares_held|2024-05-23|rpel|nidhi gupta');
  assert.equal(Object.keys(r.facts).length, 0, 'a rejection never stores a figure');
});

test('a rejected reading is not parked again when the paper is read again (rebuild order: decisions first)', () => {
  const r = new Resolver({});
  seedDecisions(r, parseDecisions(`${HEAD}\n${rej()}\n`).decisions);
  const stats = r.applyFact(G(), src('letter'), RANK.official);
  assert.equal(r.inbox.length, 0);
  assert.equal(stats.inbox, 0);
  // a verified figure under the same key is still stored: the rejection only hides unverified readings
  r.applyFact(G({ status: 'verified', value: 3150000 }), src('fs'), RANK.audited);
  assert.equal(r.facts[BAD].value, 3150000);
});

test('a conflict between two papers is never closed by a rejection', () => {
  const r = new Resolver({});
  r.applyFact(G({ status: 'verified', value: 1 }), src('a'), RANK.official);
  r.applyFact(G({ status: 'verified', value: 2 }), src('b'), RANK.official);
  assert.equal(r.inbox.filter((i) => i.kind === 'conflict').length, 1);
  seedDecisions(r, parseDecisions(`${HEAD}\n${rej()}\n`).decisions);
  assert.equal(r.inbox.filter((i) => i.kind === 'conflict').length, 1);
});

test('compareDecisions names a rejected reading, and the decisions command counts figures and rejections apart', async () => {
  const d = parseDecisions(`${HEAD}\n${rej()}\n`).decisions;
  assert.match(compareDecisions(d, {})[0].state, /rejected reading/);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dec-'));
  const file = path.join(dir, 'decisions.csv');
  fs.writeFileSync(file, `${HEAD}\n${row()}\n${rej()}\n`);
  const BIN = fileURLToPath(new URL('../bin/ingest.js', import.meta.url));
  const out = await new Promise((resolve) => {
    const p = spawn(process.execPath, [BIN, 'decisions'], { env: { PATH: process.env.PATH, INGEST_STATE_FILE: path.join(dir, 's.json'), DECISIONS_FILE: file } });
    let o = '';
    p.stdout.on('data', (x) => (o += x));
    p.stderr.on('data', (x) => (o += x));
    p.on('close', (code) => resolve({ code, o }));
  });
  assert.equal(out.code, 0, out.o);
  assert.match(out.o, /1 signed-off figure\(s\), 1 rejected reading\(s\)/);
  assert.match(out.o, /shares_held \| 2024-05-23 \| RPEL \| rahul gupta REJECTED/);
});

test('the shipped decisions.csv carries the checked figures and the rejected readings of version 1.3.1', () => {
  const r = readDecisions(DECISIONS_FILE);
  assert.ok(r.decisions.filter((d) => !d.rejected).length >= 150);
  assert.ok(r.decisions.filter((d) => d.rejected).length >= 20);
  for (const d of r.decisions.filter((x) => x.rejected)) assert.equal(d.value, null);
});
