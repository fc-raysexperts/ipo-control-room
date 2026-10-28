// The file register: one row per file found in Drive, in the exact order the job works through them,
// with plain words for where each one stands ("Waiting", "Analysis done", ...). Written as a CSV that opens in Excel.
// It is rebuilt from the saved state after every run (no Gemini calls) and attached to the run as a download.
import { batchOf } from './engine.js';

const BATCH_RANK = { baseline: 0, update: 1, new: 2 };
const BATCH_WORDS = { baseline: 'First pass', update: 'Edited later', new: 'Added later' };

// An unreadable date is shown as it is rather than stopping the whole register.
const istIso = (iso) => { const ms = Date.parse(iso); return Number.isFinite(ms) ? new Date(ms + 5.5 * 3600e3).toISOString() : null; };
const ist = (iso) => (iso ? (istIso(iso) || String(iso)).slice(0, 16).replace('T', ' ') : '');
const istDay = (iso) => (iso ? (istIso(iso) || String(iso)).slice(0, 10) : '');

export function statusWords(r) {
  if (r.status === 'done') {
    if (r.kind === 'zip' || r.kind === 'rar') return 'Archive opened (files inside are listed separately)';
    if (r.readable === false) return 'Analysis done (nothing readable inside)';
    return r.partial ? 'Analysis done (long file, read in part)' : 'Analysis done';
  }
  if (r.status === 'pending') return r.doneAt ? 'Waiting (edited since last analysis)' : 'Waiting';
  if (r.status === 'failed') return 'Failed';
  if (r.status === 'skipped') return 'Skipped';
  if (r.status === 'gone') return 'No longer in Drive';
  return String(r.status || '');
}

export const COLUMNS = [
  ['no', 'No.'], ['batch', 'Round'], ['status', 'Status'], ['planned', 'Planned day (estimate)'], ['analysedOn', 'Analysed on (IST)'],
  ['folder', 'Folder path'], ['name', 'File name'], ['kind', 'Type'], ['sizeKb', 'Size (KB)'], ['modified', 'Modified in Drive (IST)'],
  ['recipe', 'Read as'], ['calls', 'Gemini calls'], ['docType', 'Document type (as read)'], ['company', 'Company named'],
  ['docDate', 'Document date'], ['figures', 'Figures found'], ['registers', 'Register entries'], ['notes', 'Notes'], ['flags', 'Flags'], ['inbox', 'Items in inbox'],
  ['summary', 'Summary'], ['remark', 'Remark or error'],
];

// files: array of file records from the "files" hash
export function buildRows(files, { dailyCap = 450, inboxByFile = {} } = {}) {
  const list = [...files].sort((a, b) =>
    ((BATCH_RANK[batchOf(a)] ?? 1) - (BATCH_RANK[batchOf(b)] ?? 1)) || (a.priority - b.priority) || ((a.path + '/' + a.name) < (b.path + '/' + b.name) ? -1 : 1));
  let cum = 0;
  return list.map((r, i) => {
    let planned = '';
    if (r.status === 'pending') { cum += r.nWindows || 1; planned = `Day ${Math.ceil(cum / Math.max(1, dailyCap))}`; }
    const c = r.counts || {};
    return {
      no: i + 1,
      batch: BATCH_WORDS[batchOf(r)] || batchOf(r),
      status: statusWords(r),
      planned,
      analysedOn: r.status === 'done' ? ist(r.doneAt) : '',
      folder: r.path || '',
      name: r.name || '',
      kind: r.kind || '',
      sizeKb: r.size ? Math.max(1, Math.round(r.size / 1024)) : '',
      modified: ist(r.modified),
      recipe: r.recipe || '',
      calls: r.calls || 0,
      docType: r.docType || '',
      company: r.entity || '',
      docDate: r.docDate || '',
      figures: r.status === 'done' ? (c.facts ?? '') : '',
      registers: r.status === 'done' ? (c.records ?? '') : '',
      notes: r.status === 'done' ? (c.notes ?? '') : '',
      flags: r.status === 'done' ? (c.flags ?? '') : '',
      inbox: r.status === 'done' ? (inboxByFile[r.id] || 0) : '',
      summary: r.summary || '',
      remark: r.status === 'failed' ? (r.error || '') : r.status === 'skipped' ? (r.reason || '') : (r.note || ''),
    };
  });
}

export const cell = (v) => {
  let t = String(v ?? '');
  // Text from documents that starts with = + - @ would be run as a formula by Excel (showing #NAME? or worse). A plain number
  // such as -12.5 or +3 is left alone; anything else gets a leading apostrophe, which Excel shows as ordinary text.
  if (/^[=+\-@\t\r]/.test(t) && !/^[+-]?\d[\d,]*(\.\d+)?$/.test(t)) t = `'${t}`;
  return /[",\r\n]/.test(t) ? `"${t.replace(/"/g, '""')}"` : t;
};

// UTF-8 with a byte-order mark so Excel shows rupee signs and accents correctly.
export function toCsv(rows, columns = COLUMNS) {
  const out = [columns.map(([, h]) => cell(h)).join(',')];
  for (const r of rows) out.push(columns.map(([k]) => cell(r[k])).join(','));
  return '\ufeff' + out.join('\r\n') + '\r\n';
}

// How many files were analysed on each (IST) day, so progress over the days is visible at a glance.
export function dailyProgress(files) {
  const byDay = {};
  for (const r of files) {
    if (r.status !== 'done' || !r.doneAt || r.kind === 'zip' || r.kind === 'rar') continue;
    const d = istDay(r.doneAt);
    byDay[d] = (byDay[d] || 0) + 1;
  }
  return Object.entries(byDay).sort(([a], [b]) => (a < b ? -1 : 1)).map(([day, files]) => ({ day, files }));
}

export function progressLines(files) {
  const rows = dailyProgress(files);
  if (!rows.length) return ['No file has been analysed yet.'];
  return rows.map((r) => `${r.day}: ${r.files} file(s) analysed`);
}
