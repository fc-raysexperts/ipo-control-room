// The inbox holds everything the job could not settle by itself: figures whose quote could not be checked,
// disagreements between sources of the same rank, things Gemini flagged, files with nothing readable in them.
// This file turns those items into plain words (for the run summary) and rows (for inbox.csv, which opens in Excel).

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
