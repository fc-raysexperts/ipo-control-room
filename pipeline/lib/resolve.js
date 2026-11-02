// Decides which value wins when the same number is found more than once, following the order you set:
//   1 Zoho Books, 2 audited accounts, 3 other official papers, 4 other live site/database, 5 earlier-provided papers.
// The source ranking comes from WHAT the document is (as read by Gemini), never from the Drive folder it sits in.
// A past figure is kept once, from the highest source. Nothing unverified ever replaces anything; it waits in the inbox.
// Two audited statements that give different numbers for the same company, period and scope: the later-dated one wins
// (a restatement); anything else with the same rank and a different number goes to the inbox for a human.
// When a file is edited or deleted in Drive, everything it contributed is withdrawn first (dropFile) and its new
// version is then applied from scratch, so stale numbers or notes never survive.
import { sha1 } from './util.js';

// 0 is a figure that was signed off by a person (decisions.csv, version 1.3.0): it is above every source, Zoho Books included.
export const RANK = { decision: 0, zoho: 1, audited: 2, official: 3, live: 4, earlier: 5 };
const OFFICIAL = new Set([
  'tax_return', 'valuation_report', 'loan_agreement', 'sanction_letter', 'charge_document', 'noc', 'guarantee', 'bank_statement',
  'board_resolution', 'shareholder_resolution', 'minutes', 'share_allotment', 'share_transfer', 'shareholding_pattern', 'moa_aoa',
  'roc_form', 'incorporation', 'licence_registration', 'tax_registration', 'court_order', 'legal_notice', 'arbitration',
  'tax_notice_or_order', 'property_deed', 'lease', 'insurance_policy', 'certificate', 'contract_customer', 'contract_supplier',
]);
export function docRank(docType) {
  if (docType === 'audited_financials') return RANK.audited;
  if (OFFICIAL.has(docType)) return RANK.official;
  return RANK.earlier;
}

const INBOX_MAX = 5000;
const SOURCES_MAX = 8;

// ---- version 1.2.9 ----
// Identity papers (Aadhaar, PAN, driving licence, passport, voter ID) are still read, but they never raise a red flag: a faint photo, or
// "PAN and Aadhaar numbers were left out" is not a finding about the company.
const ID_NAME = /\b(aadh?a+r|aadhaar|driving\s*licen[cs]e|passport|voter\s*id|pan\s*card)\b/i;
const ID_NOISE = new Set(['red_flag', 'other', 'unreadable', 'missing_pages']);
const PRIVACY_NOTE = /omitted in compliance with privacy|privacy rules/i;
export function isIdentityDoc(docType, name) { return docType === 'kyc_identity' || ID_NAME.test(String(name || '')); }
export function skipFlag(g, idDoc) { return (idDoc && ID_NOISE.has(g.kind)) || PRIVACY_NOTE.test(String(g.text || '')); }

// A valuation of ONE property is not the company's figure for that date: three valuation reports of three properties are three
// figures, never one figure with two disagreements. These figures are kept apart (one entry for each file and number).
const SUBJECT_METRICS = new Set(['equity_value', 'enterprise_value', 'value_per_share']);
const PROPERTY_SCOPE = /propert|\bplot\b|\bland\b|building|\bflat\b|apartment|premises|\bshop\b|\boffice\b|warehouse|factory|survey\s*no/i;
export function factKey(f, src) {
  return SUBJECT_METRICS.has(f.metric) && PROPERTY_SCOPE.test(String(f.scope || '')) ? `${f.key}|file:${String(src.fileId || '').slice(0, 12)}:${f.value}` : f.key;
}

// -1 / 0 / 1 comparing two document dates (YYYY, YYYY-MM or YYYY-MM-DD) at the precision both have; 0 = cannot tell.
export function cmpDate(a, b) {
  a = String(a || ''); b = String(b || '');
  if (a.length < 4 || b.length < 4) return 0;
  const n = a.length >= 10 && b.length >= 10 ? 10 : a.length >= 7 && b.length >= 7 ? 7 : 4;
  const x = a.slice(0, n), y = b.slice(0, n);
  return x < y ? -1 : x > y ? 1 : 0;
}

export class Resolver {
  constructor(state = {}) {
    this.facts = state.facts || {};
    this.inbox = state.inbox || [];
    this.records = state.records || {}; // type -> id -> record
    this.notes = state.notes || {}; // note id -> note
    this.dirty = { facts: false, inbox: false, records: new Set(), notes: new Set() };
    this.inboxIds = new Set(this.inbox.map((i) => i.id));
    this.rejected = new Set(); // keys of readings a person checked and rejected (decisions.csv, version 1.3.1)
  }

  _inbox(item) {
    const id = sha1(`${item.kind}|${item.key || ''}|${item.value ?? ''}|${item.source && item.source.fileId}|${item.source && item.source.page}`).slice(0, 16);
    if (this.inboxIds.has(id)) return false;
    this.inboxIds.add(id);
    this.inbox.push({ id, ts: new Date().toISOString(), ...item });
    if (this.inbox.length > INBOX_MAX) {
      // The oldest ordinary items go first; disagreements between sources, unreadable files and part-read files are kept.
      let over = this.inbox.length - INBOX_MAX;
      const keep = (i) => i.kind === 'conflict' || i.kind === 'unreadable_file' || i.kind === 'unexpected_kind' || i.kind === 'partial_file';
      const next = [];
      for (const it of this.inbox) {
        if (over > 0 && !keep(it)) { this.inboxIds.delete(it.id); over--; } else next.push(it);
      }
      this.inbox = next;
      if (over > 0) { for (const c of this.inbox.splice(0, over)) this.inboxIds.delete(c.id); }
    }
    this.dirty.inbox = true;
    return true;
  }

  applyFact(f, src, rank) {
    const stats = { applied: 0, kept: 0, inbox: 0 };
    // A signed-off figure (decisions.csv) is final: a file that states the same number is one more source for it, a file that states
    // another number is only history. Neither ever reaches the inbox (version 1.3.0).
    const decided = this.facts[factKey(f, src)];
    if (decided && decided.rank === RANK.decision) {
      stats.kept++;
      if (f.status === 'verified' && f.confidence !== 'low') {
        const same = Math.abs(decided.value - f.value) <= Math.max(1e-6, Math.abs(decided.value) * 1e-6);
        if (same) {
          if (!decided.also.some((a) => a.fileId === src.fileId && a.page === f.page) && decided.also.length < SOURCES_MAX) decided.also.push({ ...src, page: f.page, quote: f.quote, value: f.value, rank });
        } else if (!decided.history.some((h) => h.source && h.source.fileId === src.fileId && h.value === f.value)) {
          decided.history = [...decided.history, { value: f.value, rank, source: { ...src, page: f.page, quote: f.quote } }].slice(-5);
        }
        this.dirty.facts = true;
      }
      return stats;
    }
    if (f.status !== 'verified' || f.confidence === 'low') {
      if (this.rejected.has(f.key)) { stats.kept++; return stats; }
      this._inbox({ kind: 'unverified_fact', key: f.key, value: f.value, unit: f.unit, reason: f.status !== 'verified' ? f.reason : 'low_confidence', source: { ...src, page: f.page, quote: f.quote } });
      stats.inbox++;
      return stats;
    }
    const key = factKey(f, src);
    const entry = { key, metric: f.metric, period: f.period, entity: f.entity, scope: f.scope, value: f.value, unit: f.unit, rank, source: { ...src, page: f.page, quote: f.quote }, also: [], history: [], ts: new Date().toISOString() };
    const cur = this.facts[key];
    if (!cur) { this.facts[key] = entry; this.dirty.facts = true; stats.applied++; return stats; }
    const same = Math.abs(cur.value - f.value) <= Math.max(1e-6, Math.abs(cur.value) * 1e-6);
    // Two audited statements that disagree: the later-dated one is the restated figure and takes over;
    // the earlier number is kept in history. Without usable dates the disagreement goes to the inbox as before.
    const later = !same && rank === cur.rank && rank === RANK.audited ? cmpDate(src.docDate, cur.source.docDate) : 0;
    if (rank < cur.rank || later > 0) {
      // A better (or later audited) source takes over. The order files finish in must not change the outcome, so an older source
      // that stated the same number is kept as an extra source, and one that stated a different number goes to history.
      entry.also = [...cur.also];
      entry.history = [...cur.history];
      if (same) entry.also.push({ ...cur.source, value: cur.value, rank: cur.rank });
      else entry.history = [...entry.history, { value: cur.value, rank: cur.rank, source: cur.source }].slice(-5);
      entry.also = entry.also.slice(0, SOURCES_MAX);
      this.facts[key] = entry; this.dirty.facts = true; stats.applied++;
    } else if (rank > cur.rank || same || later < 0) {
      if (later < 0) {
        // an older audited statement with a different number: only history, never a current source
        const dup = cur.history.some((h) => h.source && h.source.fileId === src.fileId);
        if (!dup) { cur.history = [...cur.history, { value: f.value, rank, source: { ...src, page: f.page, quote: f.quote } }].slice(-5); this.dirty.facts = true; }
      } else if (!cur.also.some((a) => a.fileId === src.fileId && a.page === f.page) && cur.also.length < SOURCES_MAX) {
        cur.also.push({ ...src, page: f.page, quote: f.quote, value: f.value, rank });
        this.dirty.facts = true;
      }
      stats.kept++;
    } else {
      this._inbox({ kind: 'conflict', key, value: f.value, unit: f.unit, current: { value: cur.value, source: cur.source }, reason: 'same-rank sources disagree', source: { ...src, page: f.page, quote: f.quote } });
      stats.inbox++;
    }
    return stats;
  }

  applyRecord(r, src) {
    const bucket = (this.records[r.type] ||= {});
    const cur = bucket[r.id];
    const source = { ...src, page: r.page, quote: r.quote };
    if (!cur) {
      bucket[r.id] = { ...r, sources: [source], ts: new Date().toISOString() };
    } else {
      for (const [k, v] of Object.entries(r.attrs)) if (!(k in cur.attrs)) cur.attrs[k] = v;
      // fill what the first file did not state (a later file may add the amount, the date, the other party...)
      for (const k of ['reference', 'date', 'date_raw', 'status_text', 'amount', 'amount_unit', 'amount_crore']) {
        if ((cur[k] === null || cur[k] === undefined || cur[k] === '') && r[k] !== null && r[k] !== undefined && r[k] !== '') cur[k] = r[k];
      }
      cur.parties = [...new Set([...(cur.parties || []), ...(r.parties || [])])].slice(0, 8);
      if (cur.sources.length < SOURCES_MAX && !cur.sources.some((s) => s.fileId === src.fileId && s.page === r.page)) cur.sources.push(source);
      if (r.status === 'verified' && cur.status !== 'verified') { cur.status = 'verified'; cur.reason = null; }
    }
    this.dirty.records.add(r.type);
    return 1;
  }

  // Free-text statements. Each is stored once; the same statement found in several files just gains sources.
  // They are for people to read; no number in them ever feeds a figure.
  applyNote(n, src) {
    const source = { ...src, page: n.page, quote: n.quote };
    const cur = this.notes[n.id];
    if (!cur) {
      this.notes[n.id] = { id: n.id, topic: n.topic, text: n.text, status: n.status, confidence: n.confidence, reason: n.reason || null, sources: [source], ts: new Date().toISOString() };
    } else {
      if (cur.sources.length < SOURCES_MAX && !cur.sources.some((s) => s.fileId === src.fileId && s.page === n.page)) cur.sources.push(source);
      if (n.status === 'verified' && cur.status !== 'verified') { cur.status = 'verified'; cur.reason = null; }
      if (cur.topic === 'other' && n.topic !== 'other') cur.topic = n.topic;
      const order = { low: 0, medium: 1, high: 2 };
      if ((order[n.confidence] ?? 0) > (order[cur.confidence] ?? 0)) cur.confidence = n.confidence;
    }
    this.dirty.notes.add(n.id[0]);
    return 1;
  }

  // Withdraws everything one file contributed (used before a changed file is applied again, and when a file is deleted).
  // Figures: the best remaining source takes over, else the newest superseded value, else the figure disappears.
  // Register entries and notes lose this file as a source and disappear when no source is left.
  // A register entry that other files also fed keeps its merged fields until "rebuild" is run (counted in sharedRecords).
  dropFile(fileId) {
    const s = { facts: 0, records: 0, sharedRecords: 0, notes: 0, inbox: 0 };
    for (const [key, cur] of Object.entries(this.facts)) {
      const hit = cur.source && cur.source.fileId === fileId;
      if (!hit && !cur.also.some((a) => a.fileId === fileId) && !cur.history.some((h) => h.source && h.source.fileId === fileId)) continue;
      s.facts++; this.dirty.facts = true;
      cur.also = cur.also.filter((a) => a.fileId !== fileId);
      cur.history = cur.history.filter((h) => !(h.source && h.source.fileId === fileId));
      if (!hit) continue;
      let best = null;
      for (const a of cur.also) if (!best || a.rank < best.rank || (a.rank === best.rank && cmpDate(a.docDate, best.docDate) > 0)) best = a;
      if (best) {
        cur.also = cur.also.filter((a) => a !== best);
        const { value, rank, ...source } = best;
        Object.assign(cur, { value, rank, source, ts: new Date().toISOString() });
      } else if (cur.history.length) {
        const h = cur.history[cur.history.length - 1];
        cur.history = cur.history.slice(0, -1);
        Object.assign(cur, { value: h.value, rank: h.rank, source: h.source, ts: new Date().toISOString() });
      } else {
        delete this.facts[key];
      }
    }
    for (const [type, bucket] of Object.entries(this.records)) {
      for (const [id, r] of Object.entries(bucket)) {
        if (!r.sources.some((x) => x.fileId === fileId)) continue;
        s.records++; this.dirty.records.add(type);
        r.sources = r.sources.filter((x) => x.fileId !== fileId);
        if (!r.sources.length) delete bucket[id]; else s.sharedRecords++;
      }
    }
    for (const [id, n] of Object.entries(this.notes)) {
      if (!n.sources.some((x) => x.fileId === fileId)) continue;
      s.notes++; this.dirty.notes.add(id[0]);
      n.sources = n.sources.filter((x) => x.fileId !== fileId);
      if (!n.sources.length) delete this.notes[id];
    }
    const keep = this.inbox.filter((i) => !(i.source && i.source.fileId === fileId));
    if (keep.length !== this.inbox.length) {
      s.inbox = this.inbox.length - keep.length;
      this.inbox = keep;
      this.inboxIds = new Set(keep.map((i) => i.id));
      this.dirty.inbox = true;
    }
    // a disagreement that was recorded against this file's number is no longer current; keep it visible but mark it
    for (const i of this.inbox) {
      if (i.current && i.current.source && i.current.source.fileId === fileId && !i.stale) { i.stale = true; this.dirty.inbox = true; }
    }
    return s;
  }

  // result = merged validated answer for one file
  applyFile(result, fileCtx) {
    const dropped = this.dropFile(fileCtx.fileId);
    const rank = docRank(result.doc.type);
    const src = { fileId: fileCtx.fileId, path: fileCtx.path, name: fileCtx.name, docType: result.doc.type, docDate: result.doc.date };
    const s = { facts: 0, factsKept: 0, factsInbox: 0, records: 0, notes: 0, flags: 0, replaced: dropped };
    for (const f of result.facts) {
      const r = this.applyFact(f, src, rank);
      s.facts += r.applied; s.factsKept += r.kept; s.factsInbox += r.inbox;
    }
    for (const rec of result.records) s.records += this.applyRecord(rec, src);
    for (const n of result.notes || []) s.notes += this.applyNote(n, src);
    const idDoc = isIdentityDoc(result.doc.type, fileCtx.name);
    for (const g of result.flags) {
      if (skipFlag(g, idDoc)) continue;
      if (g.kind === 'other' && !/deadline|expir|penal|default|overdue|breach/i.test(g.text)) continue; // only worthwhile flags go to the inbox
      this._inbox({ kind: `flag_${g.kind}`, value: g.text, reason: g.kind, source: { ...src, page: g.page, quote: g.quote } });
      s.flags++;
    }
    if (!result.doc.readable || !result.doc.matches_expected) {
      this._inbox({ kind: !result.doc.readable ? 'unreadable_file' : 'unexpected_kind', value: result.doc.note || result.doc.title, reason: result.doc.type, source: src });
    }
    return s;
  }
}
