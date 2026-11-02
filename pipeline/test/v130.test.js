// Version 1.3.0: figures signed off by a person (decisions.csv) are the final value in the store, above every source.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { Resolver, RANK } from '../lib/resolve.js';
import { rebuild } from '../lib/engine.js';
import { FileStore } from '../lib/store.js';
import { parseCsv, parseDecisions, readDecisions, seedDecisions, syncDecisions, compareDecisions, DECISION_COLUMNS, DECISIONS_FILE } from '../lib/decisions.js';

const BIN = fileURLToPath(new URL('../bin/ingest.js', import.meta.url));
const tmp = (name) => path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'dec-')), name);
const HEAD = DECISION_COLUMNS.join(',');
const row = (o = {}) => {
  const r = { figure: 'revenue_from_operations', period: 'FY2014-15', company: 'RPEL', scope: 'standalone', value: '184.461814', page: '107', basis: 'XBRL document, total revenue from operations', decided_on: '2026-11-02', note: '', ...o };
  return DECISION_COLUMNS.map((c) => (/[",\n]/.test(r[c]) ? `"${String(r[c]).replace(/"/g, '""')}"` : r[c])).join(',');
};
const KEY = 'revenue_from_operations|FY2014-15|rpel|standalone';
const F = (o = {}) => ({ kind: 'fact', key: KEY, metric: 'revenue_from_operations', period: 'FY2014-15', entity: 'RPEL', scope: 'standalone', value: 178.134767, unit: 'INR_crore', page: 5, quote: 'Sale of products 178,13,47,674', confidence: 'high', status: 'verified', reason: null, ...o });
const src = (id, extra = {}) => ({ fileId: id, path: 'Financials/' + id, name: id + '.pdf', docType: 'roc_filing', ...extra });
const one = () => parseDecisions(`${HEAD}\n${row()}\n`).decisions;

// ---------------------------------------------------------------- reading the file
test('the small CSV reader handles quotes, doubled quotes, commas and line breaks inside a field', () => {
  const rows = parseCsv('a,b,c\r\n1,"x, y","say ""hi"""\n"two\nlines",,3\n\n');
  assert.deepEqual(rows, [['a', 'b', 'c'], ['1', 'x, y', 'say "hi"'], ['two\nlines', '', '3']]);
  assert.deepEqual(parseCsv(''), []);
  assert.deepEqual(parseCsv('﻿a,b\n1,2')[0], ['a', 'b'], 'a byte-order mark from Excel is ignored');
});

test('a decision row is read into a figure key, a unit from the figure kind, and a rounded value', () => {
  const { decisions, problems } = parseDecisions(`${HEAD}\n${row({ value: '1,84.4618144' })}\n`);
  assert.deepEqual(problems, []);
  assert.equal(decisions.length, 1);
  assert.equal(decisions[0].key, KEY);
  assert.equal(decisions[0].value, 184.461814);
  assert.equal(decisions[0].unit, 'INR_crore');
  assert.equal(decisions[0].page, 107);
  assert.equal(decisions[0].decidedOn, '2026-11-02');
});

test('the company may be written as "rpel" or by its full name: both mean the same company as in the papers', () => {
  const a = parseDecisions(`${HEAD}\n${row({ company: 'rpel' })}\n`).decisions[0];
  const b = parseDecisions(`${HEAD}\n${row({ company: 'Rays Power Experts Limited' })}\n`).decisions[0];
  assert.equal(a.key, KEY);
  assert.equal(b.key, KEY);
  assert.equal(a.entity, 'RPEL');
});

test('a row with a problem is left out and named; the other rows still count', () => {
  const text = [HEAD,
    row({ figure: 'made_up_figure' }),
    row({ period: 'last year' }),
    row({ value: 'abc' }),
    row({ value: '' }),
    row({ value: '184461814' }),
    row({ basis: '' }),
    row({ company: '' }),
    row({ figure: 'revenue_from_operations', period: 'FY2013-14', value: '139.185124' }),
    row({ figure: 'revenue_from_operations', period: 'FY2013-14', value: '1' }),
  ].join('\n');
  const { decisions, problems } = parseDecisions(text);
  assert.deepEqual(decisions.map((d) => d.period), ['FY2013-14'], 'only the first good row survives');
  assert.equal(problems.length, 8);
  assert.match(problems.join('\n'), /not a figure name/);
  assert.match(problems.join('\n'), /not a financial year/);
  assert.match(problems.join('\n'), /not a number/);
  assert.match(problems.join('\n'), /too large to be crore/);
  assert.match(problems.join('\n'), /"basis".*empty/);
  assert.match(problems.join('\n'), /company is empty/);
  assert.match(problems.join('\n'), /already decided on line 9/);
});

test('a header without the needed columns is refused with the missing names', () => {
  const r = parseDecisions('figure,period\nrevenue_from_operations,FY2014-15\n');
  assert.equal(r.decisions.length, 0);
  assert.match(r.problems[0], /no column called company, scope, value, basis/);
});

test('a missing file means no decisions and no problem; an unreadable path reports the problem', () => {
  const r = readDecisions(tmp('nothing.csv'));
  assert.deepEqual([r.decisions, r.problems, r.missing], [[], [], true]);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dec-'));
  assert.equal(readDecisions(dir).problems.length, 1, 'a folder cannot be read as a file');
});

test('the decisions.csv that ships with the pipeline is valid, complete and has evidence on every row', () => {
  const r = readDecisions(DECISIONS_FILE);
  assert.deepEqual(r.problems, []);
  assert.ok(r.decisions.length >= 10);
  for (const d of r.decisions) {
    assert.ok(d.basis.length > 40, `${d.key}: the basis names the paper`);
    assert.equal(d.decidedOn, '2026-11-02');
  }
  // the ten figures of version 1.3.0 are the first rows and stay as they were
  for (const d of r.decisions.slice(0, 10)) {
    assert.equal(d.entity.toLowerCase(), 'rpel');
    assert.equal(d.scope, 'standalone');
    assert.ok(d.value > 0 && d.value < 1000, `${d.key}: a crore value`);
  }
  assert.equal(new Set(r.decisions.map((d) => d.key)).size, r.decisions.length);
});

// ---------------------------------------------------------------- putting decisions into a resolver
test('a decision becomes the stored figure with rank "decision", its evidence as the source, and the unit in crore', () => {
  const r = new Resolver({});
  const out = seedDecisions(r, one());
  assert.deepEqual(out, { set: 1, same: 0, closed: 0, rejected: 0 });
  const f = r.facts[KEY];
  assert.equal(f.value, 184.461814);
  assert.equal(f.rank, RANK.decision);
  assert.equal(f.via, 'decision');
  assert.equal(f.unit, 'INR_crore');
  assert.equal(f.source.name, 'decisions.csv');
  assert.equal(f.source.docType, 'decision');
  assert.equal(f.source.page, 107);
  assert.match(f.source.quote, /total revenue from operations/);
  assert.equal(f.decidedOn, '2026-11-02');
});

test('seeding twice changes nothing the second time', () => {
  const r = new Resolver({});
  seedDecisions(r, one());
  r.dirty.facts = false;
  const out = seedDecisions(r, one());
  assert.deepEqual(out, { set: 0, same: 1, closed: 0, rejected: 0 });
  assert.equal(r.dirty.facts, false);
});

test('a decision replaces a paper figure, which moves to history; papers with the same number stay as extra sources', () => {
  const r = new Resolver({});
  r.applyFact(F({ value: 178.134767 }), src('sale'), RANK.official);
  r.applyFact(F({ value: 184.461814, page: 107 }), src('xbrl'), RANK.official); // conflict with the first, same rank
  assert.equal(r.inbox.filter((i) => i.kind === 'conflict').length, 1);
  const out = seedDecisions(r, one());
  assert.equal(out.set, 1);
  assert.equal(out.closed, 1, 'the conflict about this figure is closed');
  assert.equal(r.inbox.length, 0);
  assert.equal(r.facts[KEY].value, 184.461814);
  assert.equal(r.facts[KEY].rank, RANK.decision);
  assert.deepEqual(r.facts[KEY].history.map((h) => h.value), [178.134767]);
});

test('a paper that already held the decided number becomes an extra source, not history', () => {
  const r = new Resolver({});
  r.applyFact(F({ value: 184.461814, page: 107 }), src('xbrl'), RANK.official);
  seedDecisions(r, one());
  assert.equal(r.facts[KEY].also.length, 1);
  assert.equal(r.facts[KEY].also[0].fileId, 'xbrl');
  assert.equal(r.facts[KEY].history.length, 0);
});

test('only inbox items about the decided figure are closed (conflicts and parked readings), nothing else', () => {
  const r = new Resolver({});
  r.applyFact(F({ value: 178.134767 }), src('a'), RANK.official);
  r.applyFact(F({ value: 184.461814 }), src('b'), RANK.official);
  r.applyFact(F({ status: 'unverified', reason: 'quote_not_found', value: 150 }), src('c'), RANK.official);
  r.applyFact(F({ key: 'total_income|FY2014-15|rpel|standalone', metric: 'total_income', status: 'unverified', reason: 'quote_not_found', value: 1 }), src('d'), RANK.official);
  r._inbox({ kind: 'flag_deadline', key: KEY, value: 'Reply by 05/01/2099', reason: 'deadline', source: src('e') });
  assert.equal(r.inbox.length, 4);
  const out = seedDecisions(r, one());
  assert.equal(out.closed, 2);
  assert.deepEqual(r.inbox.map((i) => i.kind).sort(), ['flag_deadline', 'unverified_fact']);
  assert.ok(r.inbox.every((i) => i.key !== KEY || i.kind === 'flag_deadline'));
});

test('a changed decision replaces the older one and keeps it in history', () => {
  const r = new Resolver({});
  seedDecisions(r, one());
  const changed = parseDecisions(`${HEAD}\n${row({ value: '184.5', decided_on: '2026-11-09' })}\n`).decisions;
  assert.equal(seedDecisions(r, changed).set, 1);
  assert.equal(r.facts[KEY].value, 184.5);
  assert.equal(r.facts[KEY].decidedOn, '2026-11-09');
  assert.deepEqual(r.facts[KEY].history.map((h) => h.value), [184.461814]);
});

// ---------------------------------------------------------------- files read after the decision
test('a file that states another number never disputes a decision: it is history, and the inbox stays empty', () => {
  const r = new Resolver({});
  seedDecisions(r, one());
  const s = r.applyFact(F({ value: 178.134767 }), src('sale'), RANK.audited);
  assert.deepEqual(s, { applied: 0, kept: 1, inbox: 0 });
  assert.equal(r.facts[KEY].value, 184.461814);
  assert.equal(r.inbox.length, 0);
  assert.deepEqual(r.facts[KEY].history.map((h) => h.value), [178.134767]);
  r.applyFact(F({ value: 178.134767 }), src('sale'), RANK.audited);
  assert.equal(r.facts[KEY].history.length, 1, 'the same paper is not listed twice');
});

test('a file that states the decided number is one more source', () => {
  const r = new Resolver({});
  seedDecisions(r, one());
  r.applyFact(F({ value: 184.461814, page: 107 }), src('xbrl'), RANK.official);
  r.applyFact(F({ value: 184.461814, page: 107 }), src('xbrl'), RANK.official);
  assert.equal(r.facts[KEY].also.length, 1);
  assert.equal(r.facts[KEY].history.length, 0);
  assert.equal(r.inbox.length, 0);
});

test('an unverified reading of a decided figure is ignored, not parked in the inbox', () => {
  const r = new Resolver({});
  seedDecisions(r, one());
  const s = r.applyFact(F({ status: 'unverified', reason: 'quote_not_found', value: 99 }), src('x'), RANK.audited);
  assert.equal(s.inbox, 0);
  assert.equal(r.inbox.length, 0);
  assert.equal(r.facts[KEY].history.length, 0, 'an unverified number is not even history');
});

test('the order does not matter: paper first or decision first gives the same final figure', () => {
  const a = new Resolver({});
  a.applyFact(F({ value: 178.134767 }), src('sale'), RANK.audited);
  a.applyFact(F({ value: 184.461814 }), src('xbrl'), RANK.audited);
  seedDecisions(a, one());
  const b = new Resolver({});
  seedDecisions(b, one());
  b.applyFact(F({ value: 184.461814 }), src('xbrl'), RANK.audited);
  b.applyFact(F({ value: 178.134767 }), src('sale'), RANK.audited);
  for (const r of [a, b]) {
    assert.equal(r.facts[KEY].value, 184.461814);
    assert.equal(r.facts[KEY].rank, RANK.decision);
    assert.equal(r.inbox.length, 0);
    assert.deepEqual(r.facts[KEY].history.map((h) => h.value), [178.134767]);
    assert.deepEqual(r.facts[KEY].also.map((x) => x.fileId), ['xbrl']);
  }
});

test('Zoho Books (the next rank) can not take over from a decision, and other figures are untouched', () => {
  const r = new Resolver({});
  seedDecisions(r, one());
  r.applyFact(F({ value: 0 }), src('zoho', { docType: 'zoho' }), RANK.zoho);
  assert.equal(r.facts[KEY].value, 184.461814);
  r.applyFact(F({ key: 'total_income|FY2014-15|rpel|standalone', metric: 'total_income', value: 190 }), src('p'), RANK.audited);
  assert.equal(r.facts['total_income|FY2014-15|rpel|standalone'].value, 190);
  assert.equal(r.facts['total_income|FY2014-15|rpel|standalone'].rank, RANK.audited);
});

// ---------------------------------------------------------------- store, rebuild, comparison
test('syncDecisions copies the file into the store only when it changed', async () => {
  const store = new FileStore(tmp('s.json'));
  const file = tmp('decisions.csv');
  fs.writeFileSync(file, `${HEAD}\n${row()}\n`);
  const a = await syncDecisions(store, file);
  assert.equal(a.changed, true);
  assert.equal((await store.get('decisions')).length, 1);
  const b = await syncDecisions(store, file);
  assert.equal(b.changed, false);
  fs.writeFileSync(file, `${HEAD}\n${row()}\n${row({ period: 'FY2013-14', value: '139.185124' })}\n`);
  const c = await syncDecisions(store, file);
  assert.equal(c.changed, true);
  assert.equal((await store.get('decisions')).length, 2);
  fs.writeFileSync(file, `${HEAD}\n`);
  assert.equal((await syncDecisions(store, file)).changed, true, 'deleting every row withdraws the decisions');
  assert.deepEqual(await store.get('decisions'), []);
});

async function storeWithTwoPapers() {
  const store = new FileStore(tmp('s.json'));
  const mkRes = (id, value, page) => ({ id, path: 'Financials', doc: { type: 'roc_filing', date: '2015-12-02', title: id, readable: true, matches_expected: true, entity: 'RPEL' }, facts: [F({ value, page })], records: [], notes: [], flags: [] });
  await store.hset('files', { a: { id: 'a', name: 'a.pdf', path: 'Financials', status: 'done', priority: 1 }, b: { id: 'b', name: 'b.pdf', path: 'Financials', status: 'done', priority: 1 } });
  await store.set('res:a', mkRes('a', 178.134767, 5));
  await store.set('res:b', mkRes('b', 184.461814, 107));
  return store;
}

test('rebuild without decisions leaves the two papers in conflict; with decisions it settles the figure with no inbox item', async () => {
  const store = await storeWithTwoPapers();
  const before = await rebuild(store);
  assert.equal(before.inbox, 1, 'two equal-rank papers disagree');
  assert.equal(before.signedOff, 0);
  await store.set('decisions', one());
  const after = await rebuild(store);
  assert.equal(after.signedOff, 1);
  assert.equal(after.inbox, 0);
  const facts = await store.get('facts');
  assert.equal(facts[KEY].value, 184.461814);
  assert.equal(facts[KEY].via, 'decision');
  assert.deepEqual(facts[KEY].history.map((h) => h.value), [178.134767]);
  assert.deepEqual((await store.get('inbox')), []);
  // withdraw the decision: the next rebuild goes back to the papers' disagreement
  await store.set('decisions', []);
  const back = await rebuild(store);
  assert.equal(back.inbox, 1);
});

test('compareDecisions says what each decision is doing in the stored figures', () => {
  const d = one();
  assert.match(compareDecisions(d, {})[0].state, /not stored yet/);
  const r = new Resolver({});
  r.applyFact(F({ value: 178.134767 }), src('a'), RANK.official);
  assert.match(compareDecisions(d, r.facts)[0].state, /stored 178\.134767, will be replaced/);
  const same = new Resolver({});
  same.applyFact(F({ value: 184.461814 }), src('a'), RANK.official);
  assert.match(compareDecisions(d, same.facts)[0].state, /same number stored from a paper/);
  seedDecisions(r, d);
  assert.equal(compareDecisions(d, r.facts)[0].state, 'in use');
  const newer = parseDecisions(`${HEAD}\n${row({ value: '200' })}\n`).decisions;
  assert.match(compareDecisions(newer, r.facts)[0].state, /an older decision is stored/);
});

// ---------------------------------------------------------------- the command line
function cli(args, env) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [BIN, ...args], { env: { PATH: process.env.PATH, ...env } });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => resolve({ code, out }));
  });
}

test('the "decisions" command lists each decision and its state, with no Gemini or Drive needed', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dec-'));
  const file = path.join(dir, 'decisions.csv');
  fs.writeFileSync(file, `${HEAD}\n${row()}\n${row({ figure: 'nonsense' })}\n`);
  const env = { INGEST_STATE_FILE: path.join(dir, 'store.json'), DECISIONS_FILE: file };
  const bad = await cli(['decisions'], env);
  assert.equal(bad.code, 1, bad.out);
  assert.match(bad.out, /1 signed-off figure/);
  assert.match(bad.out, /PROBLEM: decisions\.csv line 3/);
  assert.match(bad.out, /revenue_from_operations \| FY2014-15 \| RPEL \| standalone = 184\.461814 .*not stored yet/);
  fs.writeFileSync(file, `${HEAD}\n${row()}\n`);
  const good = await cli(['decisions'], env);
  assert.equal(good.code, 0, good.out);
  const rb = await cli(['rebuild'], env);
  assert.equal(rb.code, 0, rb.out);
  assert.match(rb.out, /"signedOff":\s*1|signedOff: 1/);
  const after = await cli(['decisions'], env);
  assert.match(after.out, /: in use/);
  const st = await cli(['status'], env);
  assert.match(st.out, /Signed-off figures in use \(decisions\.csv\): 1/);
});

test('without a decisions.csv every command still works and nothing is signed off', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dec-'));
  const env = { INGEST_STATE_FILE: path.join(dir, 'store.json'), DECISIONS_FILE: path.join(dir, 'absent.csv') };
  const r = await cli(['decisions'], env);
  assert.equal(r.code, 0, r.out);
  assert.match(r.out, /file not found \(no figures signed off\)/);
  const st = await cli(['status'], env);
  assert.equal(st.code, 0, st.out);
  assert.ok(!/Signed-off/.test(st.out));
});
