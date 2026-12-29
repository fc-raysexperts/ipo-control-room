// Builds the data file that the website reads (live/data.js) from the saved state. It uses no Drive and no Gemini call.
//
// What goes to the website, and where it is shown there:
//   progress, folders and the file index   Drive sync, Checklist status, Documents and data, Start here
//   figures                                the Data room tab (one value per figure and period, from the highest source) and a few of the
//                                          Figures tab numbers, when the data room holds a higher source than the website
//   notes (written details)                the Data room tab, under the DRHP chapter they belong to
//   register entries                       the Data room tab (loans, guarantees, charges, approvals, properties, insurance, contracts, people ...)
//   internal                               ONLY the last tab of the website ("Internal"): red flags and other flags, legal and tax entries,
//                                          notes about disputes and tax, and the open items. Nothing of it is placed in any other view.
//
// Only checked material goes into the main views: notes and register entries whose quote was found in the paper, notes with high or
// medium confidence, figures that are stored (an unchecked reading waits in the inbox and never reaches the website).

import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { splitInbox, inboxBreakdown, inboxWhy } from './inbox.js';
import { entityKey } from './validate.js';

export const FORMAT = 1;
const SHARDS = '0123456789abcdef'.split('');

// Register entry types that are legal or tax matters, and note topics about disputes: shown on the Internal tab only.
export const HIDDEN_RECORD_TYPES = new Set(['litigation', 'tax_proceeding', 'legal_notice', 'order_or_award', 'contingent_liability']);
// A register entry whose own status words say it has gone wrong (expired, overdue, in default, disputed ...) is a flag in all but name: Internal tab only.
export const RED_STATUS = /\b(expired|lapsed|overdue|default(ed)?|dispute[sd]?|penalt(y|ies)|demand|litigation|show.?cause|recall|npa|struck off)\b/i;
// Papers that are about cases, notices, orders or settlements: counted on the Drive tabs but never named in any main view (the file index leaves them out).
export const HIDDEN_FILE_TYPES = new Set(['court_order', 'arbitration', 'legal_notice', 'pleading_or_reply', 'tax_notice_or_order']);
export const HIDDEN_FILE_WORDS = /\b(ots|npa|nclt|petition|suit|prosecution|penalt(y|ies)|show.?cause|demand notice|recall notice|legal notice|court|settlement|defaulter|fir)\b/i;
export const HIDDEN_NOTE_TOPICS = new Set(['risk_or_red_flag', 'litigation_and_disputes', 'tax_matters']);
// Entry types that are only counted (hundreds of bank statements and ledger extracts say nothing a reader needs to see one by one).
export const COUNT_ONLY_RECORD_TYPES = new Set(['bank_account', 'account_extract']);

export const LIMITS = { notesPerTopic: 500, recordsPerType: 400, hiddenNotes: 600, hiddenRecords: 600, flags: 400, facts: 6000 };

export const RANK_WORDS = ['Signed off', 'Zoho Books', 'Audited accounts', 'Official record', 'Live source', 'Papers provided earlier'];

// Short names of the figures, in the order a reader expects them (statement of profit, balance sheet, capital, debt ...).
export const METRIC_LABELS = {
  revenue_from_operations: 'Revenue from operations', other_income: 'Other income', total_income: 'Total income', total_expenses: 'Total expenses',
  cost_of_materials_consumed: 'Cost of materials consumed', employee_benefit_expense: 'Employee benefit expense', other_expenses: 'Other expenses',
  ebitda: 'EBITDA', depreciation_amortisation: 'Depreciation and amortisation', finance_costs: 'Finance costs', profit_before_tax: 'Profit before tax',
  tax_expense: 'Tax expense', profit_after_tax: 'Profit after tax', eps_basic: 'Basic earnings per share', eps_diluted: 'Diluted earnings per share',
  share_capital: 'Share capital', reserves_and_surplus: 'Reserves and surplus', net_worth: 'Net worth', long_term_borrowings: 'Long-term borrowings',
  short_term_borrowings: 'Short-term borrowings', total_borrowings: 'Total borrowings', trade_payables: 'Trade payables', current_liabilities: 'Current liabilities',
  fixed_assets_net: 'Net fixed assets', capital_work_in_progress: 'Capital work-in-progress', inventories: 'Inventories', trade_receivables: 'Trade receivables',
  cash_and_bank_balances: 'Cash and bank balances', current_assets: 'Current assets', total_assets: 'Total assets',
  cash_flow_operations: 'Cash flow from operations', cash_flow_investing: 'Cash flow from investing', cash_flow_financing: 'Cash flow from financing',
  contingent_liabilities_total: 'Contingent liabilities', bank_guarantees_outstanding: 'Bank guarantees outstanding', employee_count: 'Employees',
  order_book_value: 'Order book', installed_capacity_mw: 'Capacity (MW)',
  authorised_share_capital: 'Authorised share capital', paid_up_share_capital: 'Paid-up share capital', shares_outstanding: 'Shares outstanding',
  face_value_per_share: 'Face value per share', issue_price_per_share: 'Issue or transfer price per share', shares_held: 'Shares held', holding_percent: 'Holding (%)',
  equity_value: 'Equity value (valuation)', enterprise_value: 'Enterprise value (valuation)', value_per_share: 'Value per share (valuation)',
  sanctioned_limit: 'Sanctioned limit', outstanding_amount: 'Amount outstanding', interest_rate_percent: 'Interest rate (% a year)',
};
const METRIC_ORDER = Object.keys(METRIC_LABELS);

// The friendly name and DRHP chapter of every written-details topic (keys are the topics of recipes.js).
export const TOPIC_LABELS = {
  corporate_history: ['Corporate history', 'History and certain corporate matters'],
  capital_and_shareholding: ['Capital and shareholding', 'Capital structure'],
  shareholder_rights: ['Shareholder rights and agreements', 'Capital structure, main provisions of the articles'],
  promoters_management: ['Promoters and management', 'Our promoters, Our management'],
  group_and_related_parties: ['Group companies and related parties', 'Our group companies, Related party transactions'],
  business_operations: ['Business and operations', 'Our business'],
  customers_and_contracts: ['Customers and contracts', 'Our business'],
  projects_and_capacity: ['Projects and capacity', 'Our business'],
  financial_position: ['Financial position', 'Financial information'],
  accounting_and_audit: ['Accounting and audit', 'Financial information'],
  borrowings_and_security: ['Borrowings and security', 'Financial indebtedness'],
  guarantees_and_charges: ['Guarantees and charges', 'Financial indebtedness'],
  approvals_and_compliance: ['Approvals and compliance', 'Government and other approvals'],
  property_and_assets: ['Property and assets', 'Our business, properties'],
  insurance: ['Insurance', 'Our business, insurance'],
  governance_and_policies: ['Governance and policies', 'Our management, corporate governance'],
  issue_related: ['The issue', 'The offer, objects of the offer'],
  other: ['Other details', 'Other'],
  // internal tab only
  risk_or_red_flag: ['Risks and flags', 'Internal'],
  litigation_and_disputes: ['Disputes', 'Internal'],
  tax_matters: ['Tax matters', 'Internal'],
};

const RECORD_LABELS = {
  loan_facility: 'Loans and credit facilities', guarantee: 'Guarantees', charge: 'Charges over assets', noc: 'No-objection certificates',
  contingent_liability: 'Contingent liabilities (notes to accounts)', allotment: 'Allotments of shares', share_transfer: 'Share transfers', resolution: 'Board and shareholder resolutions',
  shareholding: 'Shareholdings', director_change: 'Changes of directors and key managers', incorporation: 'Incorporation and name changes',
  approval: 'Licences, registrations and approvals', property: 'Land and buildings', insurance_policy: 'Insurance policies', contract: 'Customer and supplier contracts',
  customer_or_supplier: 'Customers and suppliers', award_or_milestone: 'Awards and milestones', person_or_entity: 'People and group entities', other_record: 'Other records',
  litigation: 'Cases', tax_proceeding: 'Tax matters', legal_notice: 'Legal notices', order_or_award: 'Orders and awards',
};

const FLAG_WORDS = { red_flag: 'Red flag', contradiction: 'Contradiction', expired: 'Expired', deadline: 'Deadline', unreadable: 'Unreadable', missing_pages: 'Missing pages', other: 'Other' };

const UNIT_CODE = (u) => (u === 'INR_crore' ? 'cr' : u === 'percent' ? '%' : u === 'INR' ? 'rs' : u === 'count' || u === 'shares' ? '#' : 'n');
const clip = (s, n) => { const t = String(s == null ? '' : s).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1).trimEnd() + '…' : t; };
const day = (iso) => { const t = Date.parse(iso); return Number.isFinite(t) ? new Date(t).toISOString().slice(0, 10) : ''; };
const unique = (list) => [...new Set(list)];
const sha = (s) => crypto.createHash('sha1').update(s).digest('hex');

// Interns strings: the data file lists each file name, entity and path once and points to it by number.
class Pool {
  constructor() { this.list = []; this.map = new Map(); }
  id(s) {
    const k = String(s == null ? '' : s);
    let i = this.map.get(k);
    if (i === undefined) { i = this.list.length; this.list.push(k); this.map.set(k, i); }
    return i;
  }
}

// files: object id -> file record; facts: object key -> fact; records: type -> id -> record; notes: id -> note; inbox: array
export function buildSnapshot({ files = {}, facts = {}, records = {}, notes = {}, inbox = [], folderIds = {}, now = Date.now() }) {
  const names = new Pool();
  const paths = new Pool();
  const entities = new Pool();
  const types = new Pool();
  const fileList = Object.values(files);
  const live = fileList.filter((f) => f.status !== 'gone');
  const direct = live.filter((f) => !f.parent);

  // ---- progress and folders ----
  const byStatus = (list, s) => list.filter((f) => f.status === s).length;
  const lastDone = live.reduce((m, f) => (f.doneAt && f.doneAt > m ? f.doneAt : m), '');
  const progress = {
    all: live.length, direct: direct.length, done: byStatus(live, 'done'), doneDirect: byStatus(direct, 'done'),
    waiting: byStatus(live, 'pending'), failed: byStatus(live, 'failed'), skipped: byStatus(live, 'skipped'),
    archives: live.filter((f) => f.kind === 'zip' || f.kind === 'rar').length, lastRead: day(lastDone),
  };
  const folderMap = new Map();
  for (const f of direct) {
    const p = f.path || '';
    const e = folderMap.get(p) || { n: 0, done: 0, newest: '' };
    e.n++;
    if (f.status === 'done') e.done++;
    const m = day(f.modified);
    if (m > e.newest) e.newest = m;
    folderMap.set(p, e);
  }
  const folders = [...folderMap.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([p, e]) => [p, e.n, e.done, e.newest]);

  // ---- file index (for the checklist hints on the Documents tab): name, folder, kind of paper, for the files that were read ----
  const fileIndex = live.filter((f) => f.status === 'done' && f.kind !== 'zip' && f.kind !== 'rar' && !HIDDEN_FILE_TYPES.has(f.docType) && !HIDDEN_FILE_WORDS.test(f.name || ''))
    .sort((a, b) => ((a.path + '/' + a.name) < (b.path + '/' + b.name) ? -1 : 1))
    .map((f) => [clip(f.name, 90), paths.id(f.path || ''), types.id(f.docType || '')]);

  // ---- figures ----
  const metricsSeen = new Set();
  const factRows = [];
  for (const f of Object.values(facts)) {
    if (!f || typeof f.value !== 'number' || !f.metric || !METRIC_LABELS[f.metric]) continue;
    metricsSeen.add(f.metric);
    const s = f.source || {};
    factRows.push([f.metric, String(f.period || ''), entities.id(f.entity || ''), String(f.scope || 'unspecified'), f.value, UNIT_CODE(f.unit),
      typeof f.rank === 'number' ? f.rank : 5, names.id(clip(s.name || '', 90)), s.page == null ? null : s.page]);
  }
  const ord = (m) => { const i = METRIC_ORDER.indexOf(m); return i < 0 ? 999 : i; };
  factRows.sort((a, b) => (ord(a[0]) - ord(b[0])) || (a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : 0) || (a[2] - b[2]));
  const cappedFacts = factRows.slice(0, LIMITS.facts);
  const metricsList = [...metricsSeen].sort((a, b) => ord(a) - ord(b));
  const figures = cappedFacts.map((r) => [metricsList.indexOf(r[0]), ...r.slice(1)]);

  // ---- written details ----
  const noteList = Object.values(notes).filter((n) => n && n.text);
  const mainNotes = {};
  const hiddenNotes = [];
  for (const n of noteList) {
    if (n.status !== 'verified' || n.confidence === 'low') continue;
    const s = (n.sources && n.sources[0]) || {};
    if (HIDDEN_NOTE_TOPICS.has(n.topic)) { hiddenNotes.push({ n, s }); continue; }
    (mainNotes[n.topic] ||= []).push({ n, s });
  }
  const byWeight = (a, b) => ((b.n.sources || []).length - (a.n.sources || []).length) || (a.n.text < b.n.text ? -1 : 1);
  const topics = [];
  for (const t of Object.keys(TOPIC_LABELS)) {
    const list = mainNotes[t];
    if (!list || HIDDEN_NOTE_TOPICS.has(t)) continue;
    list.sort(byWeight);
    topics.push([t, TOPIC_LABELS[t][0], TOPIC_LABELS[t][1], list.length,
      list.slice(0, LIMITS.notesPerTopic).map(({ n, s }) => [clip(n.text, 400), names.id(clip(s.name || '', 90)), s.page == null ? null : s.page, (n.sources || []).length])]);
  }

  // ---- register entries ----
  const compactRecord = (r) => {
    const s = (r.sources && r.sources[0]) || {};
    const attrs = {};
    for (const [k, v] of Object.entries(r.attrs || {}).slice(0, 8)) attrs[k] = clip(v, 140);
    return [clip(r.title, 160), r.date || r.date_raw || '', r.amount_crore == null ? null : r.amount_crore, clip(r.status_text || '', 80),
      (r.parties || []).slice(0, 3).map((p) => clip(p, 80)).join('; '), attrs, names.id(clip(s.name || '', 90)), s.page == null ? null : s.page];
  };
  const regs = [];
  const counts = {};
  const hiddenRecords = [];
  for (const [type, bucket] of Object.entries(records)) {
    const all = Object.values(bucket || {});
    counts[type] = all.length;
    const ok = all.filter((r) => r.status === 'verified');
    if (HIDDEN_RECORD_TYPES.has(type)) { for (const r of ok) hiddenRecords.push([type, r]); continue; }
    if (COUNT_ONLY_RECORD_TYPES.has(type)) continue;
    for (let i = ok.length - 1; i >= 0; i--) if (RED_STATUS.test(ok[i].status_text || '')) hiddenRecords.push([type, ok.splice(i, 1)[0]]);
    if (!ok.length) continue;
    ok.sort((a, b) => ((b.date || '') < (a.date || '') ? -1 : (b.date || '') > (a.date || '') ? 1 : 0) || (a.title < b.title ? -1 : 1));
    regs.push([type, RECORD_LABELS[type] || type, ok.length, ok.slice(0, LIMITS.recordsPerType).map(compactRecord)]);
  }
  regs.sort((a, b) => b[2] - a[2]);

  // ---- internal (last tab only) ----
  const { open } = splitInbox(inbox);
  const flags = inbox.filter((i) => String(i.kind || '').startsWith('flag_')).slice(0, LIMITS.flags).map((i) => {
    const s = i.source || {};
    const p = String(s.path || '');
    return [FLAG_WORDS[i.reason] || FLAG_WORDS[String(i.kind).slice(5)] || 'Other', clip(i.value, 300), clip(s.name || '', 90), clip(p, 160), s.page == null ? null : s.page];
  });
  const internal = {
    flags,
    legal: hiddenRecords.slice(0, LIMITS.hiddenRecords).map(([type, r]) => [RECORD_LABELS[type] || type, ...compactRecord(r)]),
    notes: hiddenNotes.sort(byWeight).slice(0, LIMITS.hiddenNotes).map(({ n, s }) => [(TOPIC_LABELS[n.topic] || [n.topic])[0], clip(n.text, 400), names.id(clip(s.name || '', 90)), s.page == null ? null : s.page]),
    open: inboxBreakdown(open).map((x) => [x.label, x.count]),
    openTotal: open.length,
    why: unique(open.map(inboxWhy)).length,
  };

  const body = {
    f: FORMAT,
    prog: progress,
    folders,
    fid: Object.fromEntries(Object.entries(folderIds || {}).sort(([a], [b]) => (a < b ? -1 : 1))), // folder path -> Drive id (links on Drive sync)
    idx: fileIndex,
    metrics: metricsList.map((m) => [m, METRIC_LABELS[m]]),
    figs: figures,
    topics,
    regs,
    recCounts: counts,
    internal,
    ent: entities.list,
    nm: names.list,
    pth: paths.list,
    typ: types.list,
    rankWords: RANK_WORDS,
  };
  const totals = {
    figures: figures.length, notes: topics.reduce((s, t) => s + t[3], 0), registers: regs.reduce((s, r) => s + r[2], 0),
    internal: flags.length + internal.legal.length + internal.notes.length,
  };
  const hash = sha(JSON.stringify({ body, totals })).slice(0, 12);
  return { h: hash, at: new Date(now).toISOString(), n: totals, ...body };
}

export function renderLiveJs(snap) {
  return '/* Written by the data room reader (pipeline/lib/publish.js) after each run. Do not edit by hand: the next run replaces it. */\n'
    + `window.LIVE_DATA = ${JSON.stringify(snap)};\n`;
}

// Reads a file written by renderLiveJs (or null).
export function readLiveJs(file) {
  try {
    const t = fs.readFileSync(file, 'utf8');
    const i = t.indexOf('window.LIVE_DATA =');
    if (i < 0) return null;
    const j = t.lastIndexOf(';');
    return JSON.parse(t.slice(i + 'window.LIVE_DATA ='.length, j));
  } catch { return null; }
}

// Loads what buildSnapshot needs from the store (the same keys the run writes).
export async function loadState(store) {
  const [files, facts, inbox, types, folderIds] = await Promise.all([store.hgetall('files'), store.get('facts'), store.get('inbox'), store.get('rec_types'), store.get('folderids')]);
  const list = types || [];
  const recs = await store.mget(list.map((t) => `rec:${t}`));
  const records = {};
  list.forEach((t, i) => { records[t] = recs[i] || {}; });
  const shards = await store.mget(SHARDS.map((c) => `notes:${c}`));
  const notes = Object.assign({}, ...shards.map((x) => x || {}));
  return { files, facts: facts || {}, inbox: inbox || [], records, notes, folderIds: folderIds || {} };
}

// Writes live/data.js only when the content changed. Refuses to replace a good file with an obviously incomplete one.
// Returns { written, reason, snap }.
export async function publishLive(store, file, { force = false, allowLocal = false, now = Date.now() } = {}) {
  if (store.kind !== 'upstash' && !allowLocal) {
    throw new Error('publish needs the Upstash database (UPSTASH_REDIS_REST_URL and UPSTASH_REDIS_REST_TOKEN). Without them the job would publish an empty page.');
  }
  const state = await loadState(store);
  if (!Object.keys(state.files).length) throw new Error('The database holds no files yet, so there is nothing to publish.');
  const snap = buildSnapshot({ ...state, now });
  const old = readLiveJs(file);
  if (old && old.h === snap.h) return { written: false, reason: 'unchanged', snap };
  if (old && old.n && !force) {
    const was = (old.n.figures || 0) + (old.n.notes || 0), is = snap.n.figures + snap.n.notes;
    if (was > 200 && is < was * 0.5) {
      throw new Error(`The new data (${is} figures and notes) is less than half of the published data (${was}). That looks like an incomplete database, so the website file was left as it is. Run the command again with --force if the drop is real.`);
    }
  }
  fs.mkdirSync(path.dirname(path.resolve(file)), { recursive: true });
  const tmp = `${file}.tmp`;
  fs.writeFileSync(tmp, renderLiveJs(snap));
  fs.renameSync(tmp, file);
  return { written: true, reason: old ? 'changed' : 'first file', snap };
}
