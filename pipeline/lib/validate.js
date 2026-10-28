// Checks every answer from Gemini before it is allowed near the database.
// Nothing here uses AI. An answer is accepted only if it has the right shape, uses allowed ids, has a sensible unit,
// and its quote can be found in the document itself (when the document has a text layer).
import { METRICS, RECORD_TYPES, DOC_TYPES, UNITS, NOTE_TOPICS } from './recipes.js';
import { sha1 } from './util.js';

const TO_CRORE = { INR: 1e-7, INR_thousand: 1e-4, INR_lakh: 1e-2, INR_million: 0.1, INR_crore: 1 };
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

// ---------- text matching ----------
export function norm(s) {
  return String(s || '').normalize('NFKC').toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
// One piece of a quote against the normalised page text: the exact words, or (for four words or more) 80% of its word triples.
function pieceFound(normText, q) {
  if (normText.includes(q)) return true;
  const w = q.split(' ');
  if (w.length < 4) return false;
  let hit = 0, total = 0;
  for (let i = 0; i + 2 < w.length; i++) {
    total++;
    if (normText.includes(`${w[i]} ${w[i + 1]} ${w[i + 2]}`)) hit++;
  }
  return total > 0 && hit / total >= 0.8;
}
export function quoteFound(normText, quote) {
  const q = norm(quote);
  if (!normText) return false;
  if (q.length >= 8 && pieceFound(normText, q)) return true;
  // Gemini sometimes shortens a quote with "..." or an ellipsis character in the middle. Every piece must then be on the page,
  // in the same order, and at least one piece must be long enough to mean something.
  if (/\.{3,}|\u2026/.test(String(quote || ''))) {
    const parts = String(quote).split(/\.{3,}|\u2026/).map(norm).filter((x) => x.length >= 4);
    if (parts.length >= 2 && parts.some((x) => x.length >= 8)) {
      let from = 0;
      for (const part of parts) {
        const at = normText.indexOf(part, from);
        if (at >= 0) from = at + part.length;
        else if (normText.includes(part) || !(part.length >= 8 && pieceFound(normText, part))) return false; // out of order, or not there
      }
      return true;
    }
  }
  return false;
}

// Every number that can be read out of a quote. Table rows pasted as comma separated cells ("1201770100895458,90000,NAME")
// are the reason for the second pattern: there, a comma does not mean thousands.
export function quoteNumbers(quote) {
  const q = String(quote == null ? '' : quote);
  const out = new Set();
  for (const m of q.match(/\d{1,3}(?:,\d{2,3})+(?:\.\d+)?|\d+(?:\.\d+)?/g) || []) out.add(parseFloat(m.replace(/,/g, '')));
  for (const m of q.match(/\d+(?:\.\d+)?/g) || []) if (!/^0\d+$/.test(m)) out.add(parseFloat(m)); // not "00" or "05" taken out of 12,05,00,000
  return [...out].filter((n) => Number.isFinite(n));
}
// Is the figure inside its quote? Same number; or, for money, the same amount written in another unit (the quote says
// Rs. 12,05,00,000 where the figure was given in crore); or a total of two or three amounts that are all in the quote.
export function valueInQuote(value, quote, unit) {
  const nums = quoteNumbers(quote);
  const v = Math.abs(value);
  const same = (a, b) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 1e-9);
  const r2 = (x) => Math.round(x * 100) / 100;
  if (nums.some((n) => same(n, v) || r2(n) === r2(v))) return true;
  if (unit && unit in TO_CRORE && v > 0) {
    const vc = v * TO_CRORE[unit];
    const tol = Math.max(5e-7, vc * 1e-9);
    for (const f of Object.values(TO_CRORE)) if (nums.some((n) => Math.abs(n * f - vc) <= tol)) return true;
    const big = nums.filter((n) => n >= 1000).slice(0, 8);
    for (const f of Object.values(TO_CRORE)) {
      const t = (s) => Math.abs(s * f - vc) <= tol && vc >= 0.01;
      for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) {
        if (t(big[i] + big[j])) return true;
        for (let k = j + 1; k < big.length; k++) if (t(big[i] + big[j] + big[k])) return true;
      }
    }
  }
  return false;
}

// ---------- dates and periods ----------
function validYear(y) { return y >= 1950 && y <= 2040; }
export function normDate(x) {
  if (x == null) return null;
  const s = String(x).trim().replace(/(\d)(st|nd|rd|th)\b/gi, '$1');
  let m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) {
    const [y, mo, d] = [+m[1], +m[2], +m[3]];
    return validYear(y) && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? s : null;
  }
  if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return validYear(+m[1]) && +m[2] >= 1 && +m[2] <= 12 ? s : null;
  if ((m = /^(\d{4})$/.exec(s))) return validYear(+m[1]) ? s : null;
  if ((m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s))) {
    const [d, mo, y] = [+m[1], +m[2], +m[3]];
    return validYear(y) && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null;
  }
  if ((m = /^(\d{1,2})\s+([A-Za-z]{3,9}),?\s+(\d{4})$/.exec(s))) {
    const mo = MONTHS[m[2].slice(0, 4).toLowerCase()] || MONTHS[m[2].slice(0, 3).toLowerCase()];
    return mo && validYear(+m[3]) ? `${m[3]}-${String(mo).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}` : null;
  }
  if ((m = /^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/.exec(s))) {
    const mo = MONTHS[m[1].slice(0, 4).toLowerCase()] || MONTHS[m[1].slice(0, 3).toLowerCase()];
    return mo && validYear(+m[3]) ? `${m[3]}-${String(mo).padStart(2, '0')}-${String(+m[2]).padStart(2, '0')}` : null;
  }
  return null;
}
export function normPeriod(x) {
  if (x == null) return null;
  const s = String(x).trim();
  let m;
  if ((m = /^FY\s*(\d{4})\s*[-–/]\s*(\d{2,4})$/i.exec(s))) {
    const y = +m[1], yy = String(m[2]).slice(-2);
    return +yy === (y + 1) % 100 && validYear(y) ? `FY${y}-${yy}` : null;
  }
  if ((m = /^FY\s*(\d{2})$/i.exec(s))) {
    const y = 2000 + +m[1];
    return `FY${y - 1}-${String(y).slice(-2)}`;
  }
  if ((m = /^(\d{4})\s*[-–/]\s*(\d{2})$/.exec(s)) && +m[2] === (+m[1] + 1) % 100 && validYear(+m[1])) return `FY${m[1]}-${m[2]}`;
  return normDate(s);
}

// ---------- privacy ----------
const PII_ATTR = /(^|_)(pan|aadhaar|aadhar|passport|account_?no|account_?number|phone|mobile|email|address|dl_?no|voter)(_|$)/i;
export function scrub(s) {
  return String(s == null ? '' : s)
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[removed]')
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[removed]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[removed]');
}
const clip = (s, n) => { const t = scrub(s).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

// The group has several companies whose figures must never be mixed. Known names are folded to one spelling;
// any other company name is kept as printed (trimmed).
const ENTITY_ALIASES = [
  [/rays\s+power\s+experts|\brpel\b/i, 'RPEL'],
  [/rays\s+o\s*&?\s*m\s+experts|\broepl\b/i, 'Rays O&M Experts'],
  [/rpe\s+energy\s+reserve\s*[- ]?\s*(2|ii)\b|\brerpl\s*[- ]?\s*2\b/i, 'RPE Energy Reserve 2'],
  [/rpe\s+energy\s+reserve|\brerpl\b/i, 'RPE Energy Reserve'],
  [/rpe\s+technologies/i, 'RPE Technologies'],
  [/rays\s+experts\s+foundation/i, 'Rays Experts Foundation'],
];
// One spelling for the common variants: "Pvt. Ltd." / "Private Limited", ALL CAPITALS / Title Case.
export function tidyCompany(t) {
  let x = t.replace(/\bpvt\.?\s*\.?\s*ltd\.?/gi, 'Private Limited').replace(/\bpvt\.?\s+limited/gi, 'Private Limited')
    .replace(/\bltd\b\.?/gi, 'Limited').replace(/\bllp\b\.?/gi, 'LLP').replace(/\s+/g, ' ').trim();
  if (!/[a-z]/.test(x)) {
    x = x.toLowerCase().replace(/(^|[\s(-])([a-z])/g, (m, a, b) => a + b.toUpperCase())
      .replace(/\bLlp\b/g, 'LLP').replace(/\bOpc\b/g, 'OPC').replace(/\bSpv\b/g, 'SPV');
  }
  return x;
}
export function canonEntity(x) {
  const t = clip(x, 120);
  if (!t) return null;
  // "Rays O&M Experts Pvt Ltd (subsidiary of Rays Power Experts Limited)" is the subsidiary, not RPEL: only the name in front of
  // a bracket or of the words "subsidiary / associate / holding / group" is looked at, and the earliest known name wins.
  const front = t.replace(/\([^)]*\)/g, ' ').replace(/[,;-]?\s*\b(?:a\s+|an\s+)?(?:wholly[- ]owned\s+)?(?:subsidiary|associate|holding|group)\b.*$/i, ' ').replace(/\s+/g, ' ').trim() || t;
  let best = null;
  for (const [re, name] of ENTITY_ALIASES) {
    const m = re.exec(front);
    if (m && (best === null || m.index < best.at)) best = { at: m.index, name };
  }
  if (best) return best.name;
  return tidyCompany(t);
}
// The company part of a figure's key: case, hyphens and full stops do not make a different company.
const entityKey = (e) => String(e).toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim();

// ---------- quote verification ----------
export function makeVerifier(prep, win) {
  if (prep.mode === 'image') return () => ({ ok: false, reason: 'image_not_checkable' });
  if (prep.mode === 'text') {
    const nt = norm(win.text || prep.fullText || '');
    return (page, quote) => (quoteFound(nt, quote) ? { ok: true, page: 1 } : { ok: false, reason: 'quote_not_found' });
  }
  if (!prep.textLayer || !prep.pageTexts) return () => ({ ok: false, reason: 'no_text_layer' });
  const cache = new Map();
  const nt = (p) => {
    if (!cache.has(p)) cache.set(p, norm(prep.pageTexts[p - 1] || ''));
    return cache.get(p);
  };
  const offset = win.from - 1;
  return (page, quote) => {
    const abs = offset + (Number.isInteger(page) && page > 0 ? page : 1);
    const order = [abs, abs - 1, abs + 1];
    for (let p = win.from; p <= win.to; p++) if (!order.includes(p)) order.push(p);
    let sawText = false;
    for (const p of order) {
      if (p < win.from || p > win.to) continue;
      const t = nt(p);
      if (t) sawText = true;
      if (t && quoteFound(t, quote)) return { ok: true, page: p };
    }
    return { ok: false, reason: sawText ? 'quote_not_found' : 'no_text_layer' };
  };
}

// ---------- the main check ----------
export function validateAnswer(parsed, { recipe, prep, win }) {
  const rejected = [];
  const p = parsed && typeof parsed === 'object' ? parsed : {};
  const verify = makeVerifier(prep, win);
  const absPage = (page) => (prep.mode === 'pdf' ? (win.from - 1) + (Number.isInteger(page) && page > 0 ? page : 1) : 1);

  const d = p.doc && typeof p.doc === 'object' ? p.doc : {};
  const doc = {
    type: DOC_TYPES.includes(d.type) ? d.type : 'other',
    matches_expected: d.matches_expected !== false,
    title: clip(d.title, 200),
    date: normDate(d.date),
    parties: Array.isArray(d.parties) ? d.parties.slice(0, 12).map((x) => clip(x, 120)).filter(Boolean) : [],
    entity: canonEntity(d.entity),
    period_covered: d.period_covered ? clip(d.period_covered, 80) : null,
    summary: clip(d.summary, 600),
    readable: d.readable !== false,
    note: d.note ? clip(d.note, 300) : null,
  };

  const facts = [];
  for (const f of Array.isArray(p.facts) ? p.facts : []) {
    const def = METRICS[f && f.metric];
    if (!def || !recipe.metrics.includes(f.metric)) { rejected.push({ why: 'metric_not_allowed', item: f }); continue; }
    if (!UNITS.includes(f.unit) || typeof f.value !== 'number' || !Number.isFinite(f.value)) { rejected.push({ why: 'bad_value_or_unit', item: f }); continue; }
    const money = def.kind === 'money', pershare = def.kind === 'pershare';
    const unitOk = money ? f.unit in TO_CRORE : pershare ? f.unit === 'INR' : def.kind === 'percent' ? f.unit === 'percent' : def.kind === 'quantity' ? f.unit === 'other' : ['count', 'shares'].includes(f.unit);
    if (!unitOk) { rejected.push({ why: 'unit_mismatch', item: f }); continue; }
    const period = normPeriod(f.period);
    if (!period) { rejected.push({ why: 'bad_period', item: f }); continue; }
    const scope = f.scope ? clip(f.scope, 120).toLowerCase() : null;
    const entity = canonEntity(f.entity) || doc.entity || 'unspecified';
    if (['shares_held', 'holding_percent', 'sanctioned_limit', 'outstanding_amount', 'interest_rate_percent'].includes(f.metric) && !scope) {
      rejected.push({ why: 'scope_required', item: f }); continue;
    }
    let value = f.value, unit = f.unit;
    if (money) { value = Math.round(f.value * TO_CRORE[f.unit] * 1e6) / 1e6; unit = 'INR_crore'; }
    let sane = true;
    if (def.kind === 'percent' && (value < 0 || value > 100)) sane = false;
    if (def.kind === 'count' && (value < 0 || value > 1e11 || !Number.isInteger(value))) sane = false;
    if (money && Math.abs(value) > 1e6) sane = false;
    if (pershare && Math.abs(value) > 1e7) sane = false;
    if (def.kind === 'quantity' && Math.abs(value) > 1e9) sane = false;
    if (!sane) { rejected.push({ why: 'implausible', item: f }); continue; }
    const v = verify(f.page, f.quote);
    let status = 'verified', reason = null, page = absPage(f.page);
    if (!v.ok) { status = 'unverified'; reason = v.reason; }
    else { page = v.page; if (!valueInQuote(f.value, f.quote, money ? f.unit : undefined)) { status = 'unverified'; reason = 'value_not_in_quote'; } }
    facts.push({
      kind: 'fact', key: `${f.metric}|${period}|${entityKey(entity)}|${scope || 'unspecified'}`, metric: f.metric, period, entity, scope: scope || 'unspecified',
      value, unit, rawValue: f.value, rawUnit: f.unit, page, quote: clip(f.quote, 300),
      confidence: ['high', 'medium', 'low'].includes(f.confidence) ? f.confidence : 'low', status, reason,
    });
  }
  crossCheck(facts);

  const records = [];
  for (const r of Array.isArray(p.records) ? p.records : []) {
    if (!r || !recipe.records.includes(r.type)) { rejected.push({ why: 'record_type_not_allowed', item: r }); continue; }
    const title = clip(r.title, 200);
    if (!title) { rejected.push({ why: 'no_title', item: r }); continue; }
    const attrs = {};
    for (const a of Array.isArray(r.attrs) ? r.attrs : []) {
      if (!a || !a.name) continue;
      const k = String(a.name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
      if (!k || PII_ATTR.test(k)) continue; // checked on the cleaned name, so "Phone No" and "phone_no" are both caught
      const val = clip(a.value, 300);
      if (val && !(k in attrs)) attrs[k] = val;
    }
    const date = normDate(r.date);
    const reference = r.reference ? clip(r.reference, 120) : null;
    let amountCrore = null;
    if (typeof r.amount === 'number' && Number.isFinite(r.amount) && r.amount_unit in TO_CRORE) amountCrore = Math.round(r.amount * TO_CRORE[r.amount_unit] * 1e6) / 1e6;
    const v = verify(r.page, r.quote);
    const status = v.ok ? 'verified' : 'unverified';
    const idBase = `${r.type}|${(reference ? norm(reference) : norm(title))}|${date || ''}`;
    records.push({
      kind: 'record', id: sha1(idBase).slice(0, 16), type: r.type, title, parties: (Array.isArray(r.parties) ? r.parties : []).slice(0, 8).map((x) => clip(x, 120)).filter(Boolean),
      reference, date, date_raw: !date && r.date ? clip(r.date, 60) : null, status_text: r.status ? clip(r.status, 120) : null,
      amount: typeof r.amount === 'number' && Number.isFinite(r.amount) ? r.amount : null, amount_unit: r.amount_unit || null, amount_crore: amountCrore,
      attrs, page: v.ok ? v.page : absPage(r.page), quote: clip(r.quote, 300),
      confidence: ['high', 'medium', 'low'].includes(r.confidence) ? r.confidence : 'low', status, reason: v.ok ? null : v.reason,
    });
  }

  const notes = [];
  for (const n of Array.isArray(p.notes) ? p.notes : []) {
    if (!n || typeof n !== 'object') continue;
    const text = clip(n.text, 400);
    if (text.length < 15) { rejected.push({ why: 'note_too_short', item: n }); continue; }
    const v = verify(n.page, n.quote);
    notes.push({
      kind: 'note', id: sha1(norm(text)).slice(0, 16), topic: NOTE_TOPICS.includes(n.topic) ? n.topic : 'other', text,
      page: v.ok ? v.page : absPage(n.page), quote: clip(n.quote, 300),
      confidence: ['high', 'medium', 'low'].includes(n.confidence) ? n.confidence : 'low', status: v.ok ? 'verified' : 'unverified', reason: v.ok ? null : v.reason,
    });
    if (notes.length >= 20) break;
  }

  const flags = [];
  for (const g of Array.isArray(p.flags) ? p.flags : []) {
    if (!g || !g.text) continue;
    flags.push({
      kind: ['deadline', 'red_flag', 'contradiction', 'expired', 'unreadable', 'missing_pages', 'other'].includes(g.kind) ? g.kind : 'other',
      text: clip(g.text, 300), page: Number.isInteger(g.page) ? absPage(g.page) : null, quote: g.quote ? clip(g.quote, 200) : null,
    });
  }
  return { doc, facts, records, notes, flags, rejected };
}

// Arithmetic checks between numbers of the same period and scope. A mismatch sends them to the inbox.
export function crossCheck(facts) {
  const by = new Map();
  const k = (metric, f) => `${metric}|${f.period}|${f.entity}|${f.scope}`;
  for (const f of facts) by.set(k(f.metric, f), f);
  const near = (a, b) => Math.abs(a - b) <= Math.max(0.05, Math.abs(b) * 0.002); // rounding only
  const bad = (list, why) => list.forEach((f) => { if (f && f.status === 'verified') { f.status = 'unverified'; f.reason = why; } });
  for (const f of facts) {
    if (f.metric === 'profit_after_tax') {
      const pbt = by.get(k('profit_before_tax', f)), tax = by.get(k('tax_expense', f));
      if (pbt && tax && !near(pbt.value - tax.value, f.value)) bad([f, pbt, tax], 'arithmetic_mismatch');
    }
    if (f.metric === 'net_worth') {
      const sc = by.get(k('share_capital', f)), rs = by.get(k('reserves_and_surplus', f));
      if (sc && rs && !near(sc.value + rs.value, f.value)) bad([f, sc, rs], 'arithmetic_mismatch');
    }
  }
}

// Joins the answers of several windows of one file.
export function mergeResults(list) {
  const first = list.find((x) => x.doc.readable) || list[0];
  const doc = { ...first.doc, readable: list.some((x) => x.doc.readable), matches_expected: list.every((x) => x.doc.matches_expected) };
  const sums = [...new Set(list.filter((x) => x.doc.readable).map((x) => x.doc.summary).filter(Boolean))];
  if (sums.length > 1) doc.summary = sums.join(' ').slice(0, 900);
  if (!doc.entity) doc.entity = (list.find((x) => x.doc.entity) || {}).doc?.entity || null;
  const docNotes = list.map((x) => x.doc.note).filter(Boolean);
  if (docNotes.length) doc.note = [...new Set(docNotes)].join(' | ').slice(0, 300);
  const facts = [], records = [], notes = [], flags = [], rejected = [];
  const fSeen = new Map(), rSeen = new Map(), nSeen = new Map(), gSeen = new Set();
  for (const r of list) {
    for (const f of r.facts) {
      const k = `${f.key}|${f.value}`;
      if (!fSeen.has(k)) { fSeen.set(k, f); facts.push(f); } else if (f.status === 'verified' && fSeen.get(k).status !== 'verified') Object.assign(fSeen.get(k), f);
    }
    for (const x of r.records) {
      if (!rSeen.has(x.id)) { rSeen.set(x.id, x); records.push(x); } else {
        const e = rSeen.get(x.id);
        for (const [k, v] of Object.entries(x.attrs)) if (!(k in e.attrs)) e.attrs[k] = v;
        if (x.status === 'verified' && e.status !== 'verified') Object.assign(e, { status: 'verified', reason: null, page: x.page, quote: x.quote });
      }
    }
    for (const nt of r.notes || []) {
      if (!nSeen.has(nt.id)) { nSeen.set(nt.id, nt); notes.push(nt); } else if (nt.status === 'verified' && nSeen.get(nt.id).status !== 'verified') Object.assign(nSeen.get(nt.id), nt);
    }
    for (const g of r.flags) { const k = `${g.kind}|${g.text}`; if (!gSeen.has(k)) { gSeen.add(k); flags.push(g); } }
    rejected.push(...r.rejected);
  }
  return { doc, facts, records, notes, flags, rejected };
}
