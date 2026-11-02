// The inbox holds everything the job could not settle by itself: figures whose quote could not be checked,
// disagreements between sources of the same rank, things Gemini flagged, files with nothing readable in them.
// This file turns those items into plain words (for the run summary) and rows (for inbox.csv, which opens in Excel).
//
// Version 1.2.9 keeps two kinds of item out of the open inbox, without deleting anything from the store:
//   * papers that are "not the kind of document expected" go to reference.csv (they are supporting papers, not open questions);
//   * deadlines that have already passed go to notices.csv, a timeline of the notices and orders in the data room.
// The split is made when the lists are written, against today's date, so a deadline that is still ahead stays in the inbox
// and moves to the timeline by itself once it has passed.

const REASON_WORDS = {
  quote_not_found: 'quote not found on the page',
  no_text_layer: 'scanned page (no text to check the quote against)',
  image_not_checkable: 'picture file (quote cannot be checked)',
  ocr_no_match: 'scanned page: the quote was not found in the text read from the page (check the page by eye)',
  ocr_no_text: 'scanned page that could not be read by OCR (faint, handwritten or very low quality)',
  value_not_in_quote: 'the number is not inside the quote',
  period_doubtful: 'the financial year looks wrong for this document (the file is read again to correct it)',
  low_confidence: 'Gemini was not sure',
  arithmetic_mismatch: 'figures do not add up',
};

export function inboxWhy(it) {
  const k = it.kind || '';
  if (k === 'unverified_fact') return `Figure not confirmed: ${REASON_WORDS[it.reason] || it.reason || 'unknown reason'}`;
  if (k === 'conflict') return 'Two equally ranked sources give different numbers';
  if (k === 'unreadable_file') return 'File had nothing readable in it';
  if (k === 'unexpected_kind') return 'File is not the kind of document expected';
  if (k === 'partial_file') return 'File too long, only part was read';
  if (k.startsWith('flag_')) return `Flagged by Gemini: ${String(it.reason || k.slice(5)).replace(/_/g, ' ')}`;
  return `${k}${it.reason ? `: ${it.reason}` : ''}`;
}

// [{ label, count }] largest first
export function inboxBreakdown(items) {
  const m = new Map();
  for (const it of items || []) {
    const w = inboxWhy(it);
    m.set(w, (m.get(w) || 0) + 1);
  }
  return [...m.entries()].map(([label, count]) => ({ label, count })).sort((a, b) => b.count - a.count || (a.label < b.label ? -1 : 1));
}

export const INBOX_COLUMNS = [
  ['why', 'Why it is in the inbox'], ['metric', 'Figure'], ['period', 'Period'], ['entity', 'Company'], ['scope', 'Scope'],
  ['value', 'Value (crore for money)'], ['unit', 'Unit'], ['current', 'Value already stored'], ['folder', 'Folder path'], ['file', 'File name'],
  ['page', 'Page'], ['quote', 'Quote from the document'],
];

export function inboxRows(items) {
  return (items || []).map((it) => {
    const [metric, period, entity, scope] = String(it.key || '').split('|');
    const src = it.source || {};
    const path = String(src.path || '');
    const cut = path.lastIndexOf('/');
    const cur = it.current && it.current.value !== undefined ? it.current.value : '';
    return {
      why: inboxWhy(it), metric: metric || '', period: period || '', entity: entity || '', scope: scope && scope !== 'unspecified' ? scope : '',
      value: typeof it.value === 'number' || typeof it.value === 'string' ? it.value : '', unit: it.unit || '', current: cur,
      folder: cut >= 0 ? path.slice(0, cut) : '', file: src.name || (cut >= 0 ? path.slice(cut + 1) : path),
      page: src.page ?? '', quote: src.quote || '',
    };
  }).sort((a, b) => (a.why < b.why ? -1 : a.why > b.why ? 1 : (a.folder + a.file) < (b.folder + b.file) ? -1 : 1));
}

// Number of inbox items per file id (shown as a column in the file register).
export function inboxCountByFile(items) {
  const m = {};
  for (const it of items || []) {
    const id = it.source && it.source.fileId;
    if (id) m[id] = (m[id] || 0) + 1;
  }
  return m;
}

// ---------- version 1.2.9: reference papers and the timeline of notices ----------
const WORD_NUM = { zero: 0, one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, eleven: 11, twelve: 12, thirteen: 13, fourteen: 14,
  fifteen: 15, sixteen: 16, seventeen: 17, eighteen: 18, nineteen: 19, twenty: 20, thirty: 30, forty: 40, fifty: 50, sixty: 60, seventy: 70, eighty: 80, ninety: 90 };
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, oct: 10, nov: 11, dec: 12 };
const pad = (n) => String(n).padStart(2, '0');
const validDay = (y, m, d) => y >= 1990 && y <= 2060 && m >= 1 && m <= 12 && d >= 1 && d <= 31;
const ymd = (y, m, d) => `${y}-${pad(m)}-${pad(d)}`;

// Today in India, as YYYY-MM-DD.
export function istToday(now = Date.now()) {
  return new Date(now + 5.5 * 3600e3).toISOString().slice(0, 10);
}
function addDays(iso, n) {
  const t = Date.parse(`${iso}T00:00:00Z`);
  return Number.isFinite(t) ? new Date(t + n * 86400e3).toISOString().slice(0, 10) : null;
}
function addMonths(iso, n) {
  const [y, m, d] = iso.split('-').map(Number);
  const t = new Date(Date.UTC(y, m - 1 + n, 1));
  const last = new Date(Date.UTC(t.getUTCFullYear(), t.getUTCMonth() + 1, 0)).getUTCDate();
  return ymd(t.getUTCFullYear(), t.getUTCMonth() + 1, Math.min(d, last));
}
// The LATEST moment a partial document date (YYYY, YYYY-MM, YYYY-MM-DD) can mean: a deadline counted from it is then past only if it is surely past.
function latestOf(date) {
  const m = /^(\d{4})(?:-(\d{2}))?(?:-(\d{2}))?/.exec(String(date || ''));
  if (!m) return null;
  const y = +m[1];
  if (m[3]) return validDay(y, +m[2], +m[3]) ? ymd(y, +m[2], +m[3]) : null;
  if (m[2]) return +m[2] >= 1 && +m[2] <= 12 ? ymd(y, +m[2], new Date(Date.UTC(y, +m[2], 0)).getUTCDate()) : null;
  return validDay(y, 12, 31) ? ymd(y, 12, 31) : null;
}

// Every full date written in a text (YYYY-MM-DD, 21/12/2020, 21.12.2020, 19 May 2025, May 19, 2025). Day first, as in Indian papers.
export function datesIn(text) {
  const t = String(text || '');
  const out = [];
  let m;
  const iso = /\b(\d{4})-(\d{2})-(\d{2})\b/g;
  while ((m = iso.exec(t))) if (validDay(+m[1], +m[2], +m[3])) out.push(ymd(+m[1], +m[2], +m[3]));
  const dmy = /\b(\d{1,2})[./-](\d{1,2})[./-](\d{4})\b/g;
  while ((m = dmy.exec(t))) if (validDay(+m[3], +m[2], +m[1])) out.push(ymd(+m[3], +m[2], +m[1]));
  const dMy = /\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?([A-Za-z]{3,9})\.?,?\s+(\d{4})\b/g;
  while ((m = dMy.exec(t))) { const mo = MONTHS[m[2].slice(0, 3).toLowerCase()]; if (mo && validDay(+m[3], mo, +m[1])) out.push(ymd(+m[3], mo, +m[1])); }
  const Mdy = /\b([A-Za-z]{3,9})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})\b/g;
  while ((m = Mdy.exec(t))) { const mo = MONTHS[m[1].slice(0, 3).toLowerCase()]; if (mo && validDay(+m[3], mo, +m[2])) out.push(ymd(+m[3], mo, +m[2])); }
  return out;
}
// "within 7 days", "within thirty (30) days", "a maximum of 15 days", "four weeks": [number, unit] or null.
export function periodIn(text) {
  const t = String(text || '').toLowerCase();
  const num = '(\\d{1,3}|(?:' + Object.keys(WORD_NUM).filter((w) => WORD_NUM[w] >= 20).join('|') + ')(?:[\\s-](?:one|two|three|four|five|six|seven|eight|nine))?|' + Object.keys(WORD_NUM).join('|') + ')';
  const m = new RegExp(`\\b${num}\\s*(?:\\(\\s*\\d{1,3}\\s*\\)\\s*)?(?:calendar\\s+|working\\s+|clear\\s+|business\\s+)?(day|week|month)s?\\b`).exec(t);
  if (!m) return null;
  let n;
  if (/^\d/.test(m[1])) n = +m[1];
  else { const parts = m[1].split(/[\s-]/); n = parts.reduce((a, w) => a + (WORD_NUM[w] || 0), 0); }
  return n > 0 && n <= 366 ? [n, m[2]] : null;
}

// When is a flagged deadline due? { due: 'YYYY-MM-DD', how } or null when the text and the document date do not say.
//   a date written in the text: the latest one is the deadline;
//   "within N days / weeks / months": counted from the date written in the text, else from the end of the document's date.
export function noticeDue(it) {
  const src = it.source || {};
  const text = `${it.value || ''} ${src.quote || ''}`;
  const dates = datesIn(text).sort();
  const period = periodIn(text);
  if (period) {
    const base = dates.length ? dates[dates.length - 1] : latestOf(src.docDate);
    if (!base) return null;
    const [n, unit] = period;
    const due = unit === 'day' ? addDays(base, n) : unit === 'week' ? addDays(base, 7 * n) : addMonths(base, n);
    return due ? { due, how: `${dates.length ? 'date in the text' : 'document date'} + ${n} ${unit}${n > 1 ? 's' : ''}` } : null;
  }
  if (dates.length) return { due: dates[dates.length - 1], how: 'date in the text' };
  return null;
}

// Splits the stored inbox into what is still open, the reference papers and the timeline of notices (earliest first).
export function splitInbox(items, today = istToday()) {
  const open = [], reference = [], notices = [];
  for (const it of items || []) {
    if (it.kind === 'unexpected_kind') { reference.push(it); continue; }
    if (it.kind === 'flag_deadline') {
      const d = noticeDue(it);
      if (d && d.due < today) { notices.push({ ...it, due: d.due, dueHow: d.how }); continue; }
    }
    open.push(it);
  }
  notices.sort((a, b) => (a.due < b.due ? -1 : a.due > b.due ? 1 : 0));
  return { open, reference, notices };
}

const splitPath = (src) => {
  const path = String((src && src.path) || '');
  const cut = path.lastIndexOf('/');
  return { folder: cut >= 0 ? path.slice(0, cut) : '', file: (src && src.name) || (cut >= 0 ? path.slice(cut + 1) : path) };
};

export const REFERENCE_COLUMNS = [
  ['docType', 'Document type (as read)'], ['docDate', 'Document date'], ['folder', 'Folder path'], ['file', 'File name'], ['what', 'What the file is'],
];
export function referenceRows(items) {
  return (items || []).map((it) => {
    const src = it.source || {};
    return { docType: src.docType || it.reason || '', docDate: src.docDate || '', ...splitPath(src), what: typeof it.value === 'string' ? it.value : '' };
  }).sort((a, b) => ((a.folder + a.file) < (b.folder + b.file) ? -1 : 1));
}

export const NOTICE_COLUMNS = [
  ['due', 'Date due'], ['how', 'How the date was found'], ['kind', 'Kind'], ['text', 'What was due'], ['docDate', 'Document date'], ['docType', 'Document type (as read)'],
  ['folder', 'Folder path'], ['file', 'File name'], ['page', 'Page'], ['quote', 'Quote from the document'],
];
export function noticeRows(items) {
  return (items || []).map((it) => {
    const src = it.source || {};
    return {
      due: it.due || '', how: it.dueHow || '', kind: String(it.kind || '').replace(/^flag_/, '').replace(/_/g, ' '), text: typeof it.value === 'string' ? it.value : '',
      docDate: src.docDate || '', docType: src.docType || '', ...splitPath(src), page: src.page ?? '', quote: src.quote || '',
    };
  });
}
