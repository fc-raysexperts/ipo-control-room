// Signed-off figures (version 1.3.0; reject rows added in 1.3.1).
//
// Some numbers cannot be settled by the machine: two papers of the same standing state different figures (a total and one of its
// parts, a figure before and after an adjustment, a definition). A person looks at the papers, decides, and writes the decision in
// pipeline/decisions.csv with where the number was read. A decision:
//   - becomes the stored figure for that company, period and scope, above every source (Zoho Books included);
//   - closes the inbox items that were about that figure (disagreements and parked readings);
//   - keeps the figure it replaced, and any other number found later in a file, as history (never as a rival);
//   - survives "rebuild" and every later "run", because it is read from the file each time.
// A row whose value is the word "reject" is a signed-off NO: the reading at that key was checked against the paper and is not a fact
// (wrong field, wrong period, a proposal, a transfer quantity). It sets no figure; it only closes the inbox items for that key, and
// readings of the same key that arrive later are not parked in the inbox again.
// To change a decision, edit the row and run "rebuild". To withdraw one, delete the row and run "rebuild".
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { sha1 } from './util.js';
import { entityKey, normPeriod, canonEntity } from './validate.js';
import { METRICS } from './recipes.js';
import { RANK, docRank } from './resolve.js';

export const DECISIONS_FILE = fileURLToPath(new URL('../decisions.csv', import.meta.url));
export const DECISION_COLUMNS = ['figure', 'period', 'company', 'scope', 'value', 'page', 'basis', 'decided_on', 'note'];
const SOURCES_MAX = 8;

// ---- a small CSV reader (quoted fields, doubled quotes, line breaks inside quotes) ----
export function parseCsv(text) {
  const rows = [];
  let row = [], field = '', q = false;
  const s = String(text || '').replace(/^﻿/, '');
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (q) {
      if (c === '"') { if (s[i + 1] === '"') { field += '"'; i++; } else q = false; } else field += c;
    } else if (c === '"') q = true;
    else if (c === ',') { row.push(field); field = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && s[i + 1] === '\n') i++;
      row.push(field); field = '';
      if (row.some((x) => x.trim() !== '')) rows.push(row);
      row = [];
    } else field += c;
  }
  row.push(field);
  if (row.some((x) => x.trim() !== '')) rows.push(row);
  return rows;
}

const DEFAULT_UNIT = { money: 'INR_crore', pershare: 'INR', percent: 'percent', quantity: 'other', count: 'count' };

// Reads the text of decisions.csv. Returns the usable decisions and a list of problems (a row with a problem is left out and named).
export function parseDecisions(text) {
  const out = { decisions: [], problems: [] };
  const rows = parseCsv(text);
  if (!rows.length) return out;
  const head = rows[0].map((h) => h.trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, ''));
  const col = (name) => head.indexOf(name);
  const need = ['figure', 'period', 'company', 'scope', 'value', 'basis'];
  const missing = need.filter((n) => col(n) < 0);
  if (missing.length) { out.problems.push(`decisions.csv: the header has no column called ${missing.join(', ')}`); return out; }
  const seen = new Map();
  rows.slice(1).forEach((r, idx) => {
    const line = idx + 2;
    const get = (n) => (col(n) >= 0 ? String(r[col(n)] ?? '').trim() : '');
    const bad = (why) => out.problems.push(`decisions.csv line ${line} (${get('figure') || '?'} ${get('period') || '?'}): ${why}; the row is not used`);
    const figure = get('figure');
    const def = METRICS[figure];
    if (!def) return bad(`"${figure}" is not a figure name this pipeline knows`);
    const period = normPeriod(get('period'));
    if (!period) return bad(`the period "${get('period')}" is not a financial year (FY2022-23) or a date (2015-03-31)`);
    const company = get('company');
    if (!company) return bad('the company is empty');
    const scope = get('scope').toLowerCase() || 'unspecified';
    const rejected = /^reject(ed)?$/i.test(get('value'));
    const value = rejected ? null : Number(get('value').replace(/,/g, ''));
    if (!rejected) {
      if (get('value') === '' || !Number.isFinite(value)) return bad(`the value "${get('value')}" is not a number (write the word reject to close a wrong reading)`);
      if (def.kind === 'money' && Math.abs(value) > 1e6) return bad('money is written in crore; this value is too large to be crore');
      if (def.kind === 'percent' && (value < 0 || value > 100)) return bad('a percentage must be between 0 and 100');
    }
    if (!get('basis')) return bad('"basis" (where the number was read, or why the reading is wrong) is empty; a decision always names its evidence');
    const unit = rejected ? null : (DEFAULT_UNIT[def.kind] || 'count');
    const entity = canonEntity(company) || company; // "rpel" and "Rays Power Experts Limited" are the same company, as in the papers
    const key = `${figure}|${period}|${entityKey(entity)}|${scope}`;
    if (seen.has(key)) return bad(`the same figure is already decided on line ${seen.get(key)}`);
    seen.set(key, line);
    const pg = Number.parseInt(get('page'), 10);
    out.decisions.push({
      key, metric: figure, period, entity, scope, value: rejected ? null : Math.round(value * 1e6) / 1e6, unit,
      ...(rejected ? { rejected: true } : {}),
      page: Number.isFinite(pg) && pg > 0 ? pg : null, basis: get('basis'), decidedOn: get('decided_on') || null, note: get('note') || null,
    });
  });
  return out;
}

// Reads decisions.csv from disk. A missing file means "no decisions" (not a problem).
export function readDecisions(file = process.env.DECISIONS_FILE || DECISIONS_FILE) {
  let text;
  try { text = fs.readFileSync(file, 'utf8'); } catch (e) {
    if (e.code === 'ENOENT') return { decisions: [], problems: [], file, missing: true };
    return { decisions: [], problems: [`decisions.csv could not be read: ${e.message}`], file };
  }
  return { ...parseDecisions(text), file };
}

const sameNumber = (a, b) => Math.abs(a - b) <= Math.max(1e-6, Math.abs(b) * 1e-6);

// Puts the decisions into a resolver: the decided value becomes the figure, the replaced figure and the sources that stated other
// numbers move to history, sources that stated the same number stay as extra sources. Inbox items about decided figures are closed.
// Safe to run again and again (a decision that is already in place is left alone).
export function seedDecisions(resolver, decisions = []) {
  const out = { set: 0, same: 0, closed: 0, rejected: 0 };
  const keys = new Set();
  const rejectKeys = new Set();
  for (const d of decisions) {
    if (d.rejected) { rejectKeys.add(d.key); out.rejected++; continue; }
    keys.add(d.key);
    const cur = resolver.facts[d.key];
    if (cur && cur.rank === RANK.decision && cur.value === d.value && cur.decidedOn === d.decidedOn && cur.source && cur.source.quote === d.basis && cur.source.page === d.page && cur.note === d.note) { out.same++; continue; }
    const entry = {
      key: d.key, metric: d.metric, period: d.period, entity: d.entity, scope: d.scope, value: d.value, unit: d.unit, rank: RANK.decision,
      source: { fileId: `decision:${sha1(d.key).slice(0, 10)}`, path: 'pipeline', name: 'decisions.csv', docType: 'decision', docDate: d.decidedOn, page: d.page, quote: d.basis },
      also: [], history: [], decidedOn: d.decidedOn, note: d.note, via: 'decision', ts: new Date().toISOString(),
    };
    if (cur) {
      const past = (value, rank, source) => { if (!entry.history.some((h) => h.value === value && h.source && source && h.source.fileId === source.fileId)) entry.history.push({ value, rank, source }); };
      if (cur.rank === RANK.decision) {
        if (cur.value !== d.value) past(cur.value, cur.rank, cur.source);
      } else if (sameNumber(cur.value, d.value)) entry.also.push({ ...cur.source, value: cur.value, rank: cur.rank });
      else past(cur.value, cur.rank, cur.source);
      for (const a of cur.also || []) {
        if (sameNumber(a.value, d.value)) { if (!entry.also.some((x) => x.fileId === a.fileId && x.page === a.page)) entry.also.push(a); }
        else { const { value, rank, ...source } = a; past(value, rank, source); }
      }
      for (const h of cur.history || []) past(h.value, h.rank, h.source);
      entry.history = entry.history.slice(-5);
      entry.also = entry.also.slice(0, SOURCES_MAX);
    }
    resolver.facts[d.key] = entry;
    resolver.dirty.facts = true;
    out.set++;
  }
  resolver.rejected = rejectKeys; // applyFact leaves readings of these keys out of the inbox
  if (keys.size || rejectKeys.size) {
    // A reading that names no scope ("unspecified") and states the decided number is the same fact: it is closed too (version 1.3.1).
    const baseOf = (k) => String(k).split('|').slice(0, 3).join('|');
    const decidedValues = new Map();
    for (const d of decisions) { if (d.rejected) continue; const b = baseOf(d.key); decidedValues.set(b, [...(decidedValues.get(b) || []), d.value]); }
    const sameFact = (i) => i.kind === 'unverified_fact' && typeof i.value === 'number' && String(i.key).endsWith('|unspecified') &&
      (decidedValues.get(baseOf(i.key)) || []).some((v) => sameNumber(v, i.value));
    const closing = resolver.inbox.filter((i) => (keys.has(i.key) && (i.kind === 'conflict' || i.kind === 'unverified_fact')) || (rejectKeys.has(i.key) && i.kind === 'unverified_fact') || sameFact(i));
    // A paper that sat in a disagreement was never stored as a source. It is now: as one more source when it states the decided
    // number, as history when it states another (so the result does not depend on whether the paper or the decision came first).
    for (const i of closing) {
      const e = resolver.facts[i.key];
      if (i.kind !== 'conflict' || !e || e.rank !== RANK.decision || !i.source || typeof i.value !== 'number') continue;
      const rank = docRank(i.source.docType);
      if (sameNumber(i.value, e.value)) {
        if (e.also.length < SOURCES_MAX && !e.also.some((a) => a.fileId === i.source.fileId && a.page === i.source.page)) e.also.push({ ...i.source, value: i.value, rank });
      } else if (!e.history.some((h) => h.source && h.source.fileId === i.source.fileId && h.value === i.value)) {
        e.history = [...e.history, { value: i.value, rank, source: i.source }].slice(-5);
      }
    }
    const keep = resolver.inbox.filter((i) => !closing.includes(i));
    if (keep.length !== resolver.inbox.length) {
      out.closed = resolver.inbox.length - keep.length;
      resolver.inbox = keep;
      resolver.inboxIds = new Set(keep.map((i) => i.id));
      resolver.dirty.inbox = true;
    }
  }
  return out;
}

// Copies decisions.csv into the store (key "decisions") when it changed, so that every command, including "rebuild" and the
// one-time checks inside "run", sees the same list. Returns what was read.
export async function syncDecisions(store, file) {
  const read = readDecisions(file);
  const before = await store.get('decisions');
  if (JSON.stringify(before || []) !== JSON.stringify(read.decisions)) await store.set('decisions', read.decisions);
  return { ...read, changed: JSON.stringify(before || []) !== JSON.stringify(read.decisions) };
}

// One line per decision: is it in use in the stored figures?
export function compareDecisions(decisions, facts) {
  return decisions.map((d) => {
    const cur = facts[d.key];
    if (d.rejected) return { ...d, stored: cur ? cur.value : null, state: cur ? 'rejected reading; a stored figure exists under this key and is left alone' : 'rejected reading (its inbox items are closed by rebuild or run)' };
    const state = !cur ? 'not stored yet (run or rebuild applies it)'
      : cur.rank === RANK.decision && cur.value === d.value ? 'in use'
        : cur.rank === RANK.decision ? 'an older decision is stored (rebuild applies this one)'
          : sameNumber(cur.value, d.value) ? 'same number stored from a paper (rebuild marks it as signed off)' : `stored ${cur.value}, will be replaced (rebuild or run applies it)`;
    return { ...d, stored: cur ? cur.value : null, state };
  });
}
