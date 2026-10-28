// Turns each kind of file into something Gemini accepts, without changing the content:
//   PDF and images go in as they are. Word, Excel, PowerPoint and RTF are read in code and sent as text.
//   ZIP/RAR archives are opened and their files become files of their own.
// The result is a list of "windows"; each window becomes exactly one Gemini call.
import * as fflate from 'fflate';
import mammoth from 'mammoth';
import WordExtractor from 'word-extractor';
import * as XLSX from '@e965/xlsx';
import { createExtractorFromData } from 'node-unrar-js';
import { pdfPageCount, slicePdf, pdfPageTexts, pdfLockedTexts, hasPdfHeader, unwrapSigned, xfaDatasets, xmlToText, embeddedFiles, xbrlToText } from './pdf.js';
import { AppError } from './util.js';

const IMAGE_MIME = { png: 'image/png', jpg: 'image/jpeg', jpeg: 'image/jpeg', webp: 'image/webp', heic: 'image/heic', heif: 'image/heif' };
const TEXT_EXT = new Set(['txt', 'csv', 'tsv', 'json', 'xml', 'html', 'htm', 'md', 'log']);

export function extOf(name = '') {
  const m = /\.([A-Za-z0-9]+)$/.exec(name);
  return m ? m[1].toLowerCase() : '';
}

export function classify(name, mime = '') {
  const ext = extOf(name);
  if (mime === 'application/pdf' || ext === 'pdf') return 'pdf';
  if (IMAGE_MIME[ext] || /^image\/(png|jpeg|webp|heic|heif)$/.test(mime)) return 'image';
  if (/^image\//.test(mime)) return 'unsupported';
  if (ext === 'docx' || mime === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document') return 'docx';
  if (ext === 'doc' || mime === 'application/msword') return 'doc';
  if (['xls', 'xlsx', 'xlsm'].includes(ext) || mime === 'application/vnd.ms-excel' ||
      mime === 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet') return 'excel';
  if (ext === 'pptx' || mime === 'application/vnd.openxmlformats-officedocument.presentationml.presentation') return 'pptx';
  if (ext === 'rtf' || /rtf$/.test(mime)) return 'rtf';
  if (TEXT_EXT.has(ext) || /^text\//.test(mime)) return 'text';
  if (ext === 'zip' || mime === 'application/zip' || mime === 'application/x-zip-compressed') return 'zip';
  if (ext === 'rar' || mime === 'application/x-rar' || mime === 'application/vnd.rar' || mime === 'application/x-rar-compressed') return 'rar';
  if (/^(video|audio)\//.test(mime)) return 'media';
  return 'unsupported';
}

export function imageMime(name, mime) {
  return IMAGE_MIME[extOf(name)] || mime;
}

// ---------- text extraction ----------
function decodeEntities(s) {
  return s.replace(/&nbsp;/g, ' ').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
    .replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n)).replace(/&amp;/g, '&');
}
export function htmlToText(html) {
  // Tables first: one line per row, cells joined with " | " (mammoth wraps cell text in <p>).
  const withRows = html.replace(/<tr[^>]*>([\s\S]*?)<\/tr>/gi, (m, row) => {
    const cells = [...row.matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)]
      .map((c) => c[1].replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
    return cells.join(' | ') + '\n';
  });
  return decodeEntities(
    withRows.replace(/<\/(p|h[1-6]|li|div)>/gi, '\n').replace(/<br\s*\/?>/gi, '\n').replace(/<[^>]+>/g, ''))
    .replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

export function rtfToText(rtf) {
  let s = rtf.replace(/\{\\\*[^{}]*\}/g, ' ');
  for (let i = 0; i < 5; i++) s = s.replace(/\{\\(fonttbl|colortbl|stylesheet|info|pict)[^{}]*(\{[^{}]*\}[^{}]*)*\}/g, ' ');
  s = s.replace(/\\par[d]?/g, '\n').replace(/\\(tab)\b/g, '\t').replace(/\\line\b/g, '\n')
    .replace(/\\'([0-9a-fA-F]{2})/g, (m, h) => Buffer.from(h, 'hex').toString('latin1'))
    .replace(/\\u(-?\d+)\??/g, (m, n) => String.fromCharCode(n < 0 ? +n + 65536 : +n))
    .replace(/\\[a-zA-Z]+-?\d* ?/g, '').replace(/[{}]/g, '').replace(/\\([\\{}])/g, '$1');
  return s.replace(/[ \t]+\n/g, '\n').replace(/\n +/g, '\n').replace(/\n{3,}/g, '\n\n').trim();
}

function pptxToText(buf) {
  const files = fflate.unzipSync(new Uint8Array(buf), {
    filter: (f) => /^ppt\/(slides\/slide|notesSlides\/notesSlide)\d+\.xml$/.test(f.name),
  });
  const names = Object.keys(files).sort((a, b) => {
    const na = +/(\d+)\.xml$/.exec(a)[1], nb = +/(\d+)\.xml$/.exec(b)[1];
    const ta = a.includes('notes') ? 1 : 0, tb = b.includes('notes') ? 1 : 0;
    return ta - tb || na - nb;
  });
  const parts = [];
  for (const n of names) {
    const xml = Buffer.from(files[n]).toString('utf8');
    let out = '';
    for (const m of xml.matchAll(/<a:t[^>]*>([^<]*)<\/a:t>|<\/a:p>/g)) out += m[1] !== undefined ? decodeEntities(m[1]) : '\n';
    parts.push(`=== ${n.includes('notes') ? 'NOTES' : 'SLIDE'} ${/(\d+)\.xml$/.exec(n)[1]} ===\n${out.trim()}`);
  }
  return parts.join('\n\n');
}

// A sheet can declare a range of A1:XFD1048576 (17 billion cells) while holding a few hundred cells; reading the declared
// range would run for hours. Only the range that really holds cells is read.
function usedRange(ws) {
  let r1 = Infinity, c1 = Infinity, r2 = -1, c2 = -1;
  for (const k in ws) {
    if (k.charCodeAt(0) === 33) continue; // '!' = sheet settings
    const a = XLSX.utils.decode_cell(k);
    if (a.r < r1) r1 = a.r;
    if (a.c < c1) c1 = a.c;
    if (a.r > r2) r2 = a.r;
    if (a.c > c2) c2 = a.c;
  }
  return r2 < 0 ? null : { s: { r: r1, c: c1 }, e: { r: r2, c: c2 } };
}

function excelToText(buf, cfg) {
  const wb = XLSX.read(buf, { type: 'buffer', cellDates: true });
  const out = [];
  let truncated = false;
  wb.SheetNames.forEach((sn, i) => {
    const ws = wb.Sheets[sn];
    if (!ws || !ws['!ref']) return;
    const used = usedRange(ws);
    if (!used) return;
    ws['!ref'] = XLSX.utils.encode_range(used);
    const hidden = wb.Workbook && wb.Workbook.Sheets && wb.Workbook.Sheets[i] && wb.Workbook.Sheets[i].Hidden ? ' (hidden sheet)' : '';
    const lines = XLSX.utils.sheet_to_csv(ws, { blankrows: false }).split('\n').filter((l) => l.replace(/,/g, '').trim() !== '');
    if (!lines.length) return;
    let shown = lines;
    if (lines.length > cfg.maxRowsPerSheet) {
      truncated = true;
      shown = lines.slice(0, cfg.maxRowsPerSheet);
      shown.push(`[... ${lines.length - cfg.maxRowsPerSheet} more rows not shown]`);
    }
    out.push(`=== SHEET "${sn}"${hidden} (${lines.length} rows) ===\n${shown.join('\n')}`);
  });
  return { text: out.join('\n\n'), partial: truncated };
}

export async function extractText(kind, buf, cfg) {
  switch (kind) {
    case 'text': {
      const s = buf.toString('utf8');
      return { text: s.includes('�') ? buf.toString('latin1') : s };
    }
    case 'docx': {
      const r = await mammoth.convertToHtml({ buffer: buf }, { convertImage: mammoth.images.imgElement(() => ({ src: '' })) });
      return { text: htmlToText(r.value) };
    }
    case 'doc': {
      const d = await new WordExtractor().extract(buf);
      return { text: [d.getBody(), d.getFootnotes && d.getFootnotes()].filter(Boolean).join('\n\n').trim() };
    }
    case 'excel': return excelToText(buf, cfg);
    case 'pptx': return { text: pptxToText(buf) };
    case 'rtf': return { text: rtfToText(buf.toString('latin1')) };
    default: throw new AppError(`No text reader for ${kind}`, 'UNSUPPORTED');
  }
}

// ---------- windows ----------
export function planPdfWindows(pages, cfg) {
  if (pages <= cfg.wholeFileMaxPages) return [{ from: 1, to: pages }];
  const out = [];
  let s = 1;
  for (;;) {
    const to = Math.min(pages, s + cfg.windowPages - 1);
    out.push({ from: s, to });
    if (to >= pages) break;
    s = Math.max(s + 1, to - cfg.overlapPages + 1); // always moves forward, even if someone sets the overlap larger than the window
  }
  return out;
}

export function splitText(text, size, overlap) {
  if (text.length <= size) return [text];
  const out = [];
  let start = 0;
  while (start < text.length) {
    let end = Math.min(text.length, start + size);
    if (end < text.length) {
      const nl = text.lastIndexOf('\n', end);
      if (nl > start + size * 0.7) end = nl;
    }
    out.push(text.slice(start, end));
    if (end >= text.length) break;
    start = Math.max(end - overlap, start + 1);
  }
  return out;
}

// Google's media-resolution guide: a PDF page costs 560 tokens on Gemini 3 models (the old 258 was the Gemini 2 figure).
// The limiter also learns the real number from every answer, so this only has to be a good starting point.
const PDF_TOKENS_PER_PAGE = 560;
const PROMPT_TOKENS = 2500; // rules + recipe + schema, rough

// MCA e-forms: the pages only show "Please wait..." while the filled-in data sits in an XML layer (XFA) inside the PDF.
const XFA_PLACEHOLDER = /please wait|upgrade to the latest version of adobe|may not be able to display this type|adobe reader/i;
const XFA_HEADER = 'This is the data layer of a form filed with the Registrar of Companies (MCA e-form). Each line reads "section / field: value". ' +
  'Field-name endings AC, IC, SC and PC usually mean authorised, issued, subscribed and paid-up capital. Read the unit and rounding fields before using any amount.';

// What is attached inside an e-form: XBRL financial statements (as lines) or PDFs (their text layer).
async function attachmentText(att, cfg) {
  const head = att.data.subarray(0, 600).toString('utf8');
  if (/<\?xml|<xbrli?:xbrl|<xbrl/i.test(head)) {
    const xml = att.data.toString('utf8');
    let t = xbrlToText(xml);
    if (t.length > cfg.textWindowChars * 1.5) t = xbrlToText(xml, { dropZeros: true });
    return t;
  }
  if (hasPdfHeader(att.data)) {
    try {
      const pages = await pdfPageTexts(att.data);
      const t = pages.map((x, i) => `[page ${i + 1}] ${x}`).join('\n');
      return pages.join('').replace(/\s/g, '').length >= 100 ? t.slice(0, 60000) : '(this attachment is a scanned picture with no text, so it was not read)';
    } catch { return ''; }
  }
  return '';
}

async function prepareFormData(files, cfg) {
  const parts = [];
  for (const f of files) {
    const xml = await xfaDatasets(f.data);
    let t = xml ? xmlToText(xml) : '';
    if (t.length > cfg.textWindowChars) t = xmlToText(xml, { dropZeros: true }); // long forms: leave out the all-zero fields
    const sections = [];
    if (t.length >= 120 || xml) sections.push(t);
    for (const att of await embeddedFiles(f.data)) {
      const at = await attachmentText(att, cfg);
      if (at) sections.push(`--- attachment inside the form: ${att.name} ---\n${at}`);
    }
    const body = sections.filter(Boolean).join('\n\n');
    if (body.replace(/\s/g, '').length >= 120) parts.push(files.length > 1 ? `=== ${f.name} ===\n${body}` : body);
  }
  if (!parts.length) return null;
  const prep = prepareTextMode(`${XFA_HEADER}\n\n${parts.join('\n\n')}`, false, cfg);
  prep.via = 'form data layer';
  return prep;
}

const LOCKED_HEADER = 'This is the text of a PDF that carries an edit/copy lock (it needs no password to open). The pages are marked "--- page N ---"; tables are flattened into lines of text.';
// pdf-lib refuses every PDF that has an /Encrypt entry, including the common ones where only editing, copying or printing is locked
// (income tax computations, bank statements, many certificates). Those are read here with pdfjs and sent as text.
async function prepareLockedPdf(buf, cfg) {
  const pageTexts = await pdfLockedTexts(buf);
  const chars = pageTexts.join('').replace(/\s/g, '').length;
  if (chars < Math.max(40, pageTexts.length * 40)) {
    throw new AppError('PDF has an edit/copy lock and no text layer (a locked scan), so it cannot be read here', 'ENCRYPTED');
  }
  const text = `${LOCKED_HEADER}\n\n${pageTexts.map((t, i) => `--- page ${i + 1} ---\n${t}`).join('\n\n')}`;
  const prep = prepareTextMode(text, false, cfg);
  prep.via = 'text of a PDF with an edit/copy lock';
  return prep;
}

// A file with a ".pdf" name that is really something else (a Word file, a picture, a web page, plain text). It is read as what it is.
async function prepareDisguised(buf, cfg) {
  if (!buf || buf.length < 20) return null;
  const h = buf.subarray(0, 16);
  const s = h.toString('latin1');
  const done = (prep, what) => { prep.via = `${what} (the file is not really a PDF)`; return prep; };
  const asText = async (kind) => {
    try {
      const { text, partial } = await extractText(kind, buf, cfg);
      return text && text.replace(/\s/g, '').length >= 3 ? prepareTextMode(text, partial, cfg) : null;
    } catch { return null; }
  };
  if (h[0] === 0xff && h[1] === 0xd8) return done(await prepareImage(buf, 'x.jpg', cfg), 'picture');
  if (s.startsWith('\x89PNG')) return done(await prepareImage(buf, 'x.png', cfg), 'picture');
  if (s.startsWith('PK\x03\x04')) {
    const p = (await asText('docx')) || (await asText('excel')) || (await asText('pptx'));
    return p ? done(p, 'text of an Office file') : null;
  }
  if (s.startsWith('\xd0\xcf\x11\xe0')) {
    const p = (await asText('doc')) || (await asText('excel'));
    return p ? done(p, 'text of an old Office file') : null;
  }
  if (s.startsWith('{\\rtf')) {
    const p = await asText('rtf');
    return p ? done(p, 'text of an RTF file') : null;
  }
  const head = buf.subarray(0, 4096).toString('utf8');
  const printable = (head.match(/[\x09\x0a\x0d\x20-\x7e\u00a0-\uffff]/g) || []).length / Math.max(1, head.length);
  if (printable > 0.95) {
    const raw = buf.toString('utf8');
    const t = /^\s*<(!doctype|html|\?xml)/i.test(raw) ? htmlToText(raw) : raw;
    if (t.replace(/\s/g, '').length >= 40) return done(prepareTextMode(t, false, cfg), 'text of a web page or text file');
  }
  return null;
}

async function preparePdf(buf0, cfg) {
  let buf = buf0, inner = null;
  if (!hasPdfHeader(buf0)) {
    inner = unwrapSigned(buf0);
    if (!inner.length) {
      const alt = await prepareDisguised(buf0, cfg);
      if (alt) return alt;
      const head = [...buf0.subarray(0, 8)].map((b) => b.toString(16).padStart(2, '0')).join(' ');
      throw new AppError(`The file is not a readable PDF (no PDF header, and no signed form inside it; ${buf0.length} bytes${buf0.length ? `, starts with ${head}` : ''})`, 'BAD_PDF');
    }
    const viaForm = await prepareFormData(inner, cfg);
    if (viaForm) { viaForm.via = 'signed form, data layer'; return viaForm; }
    buf = inner[0].data;
  }
  let pages;
  try { pages = await pdfPageCount(buf); } catch (e) {
    if (e && e.code === 'ENCRYPTED') return prepareLockedPdf(buf, cfg); // locked against editing or copying, but opens without a password
    throw e;
  }
  let pageTexts = null;
  try { pageTexts = await pdfPageTexts(buf); } catch { /* quotes will be marked unverifiable */ }
  const chars = pageTexts ? pageTexts.join('').replace(/\s/g, '').length : 0;
  const textLayer = !!pageTexts && chars >= pages * 40;
  if (!inner && pageTexts && pages <= 4 && chars < 1500 && XFA_PLACEHOLDER.test(pageTexts.join(' '))) {
    const viaForm = await prepareFormData([{ name: 'form', data: buf }], cfg);
    if (viaForm) return viaForm;
  }
  let wins = planPdfWindows(pages, cfg);
  let partial = false, note = null;
  if (wins.length > cfg.maxWindows) {
    wins = wins.slice(0, cfg.maxWindows);
    partial = true;
    note = `Only pages 1-${wins[wins.length - 1].to} of ${pages} were read (limit of ${cfg.maxWindows} windows per file).`;
  }
  const mk = (f, t) => ({ id: `${f}-${t}`, from: f, to: t, label: `pages ${f}-${t} of ${pages}`, tokens: (t - f + 1) * PDF_TOKENS_PER_PAGE + PROMPT_TOKENS });
  const windows = wins.map((w, i) => ({ ...mk(w.from, w.to), index: i }));
  const whole = windows.length === 1 && windows[0].from === 1 && windows[0].to === pages;
  const split = (win) => {
    const n = win.to - win.from + 1;
    if (n <= 1) return null;
    const mid = win.from + Math.floor(n / 2) - 1;
    return [mk(win.from, mid), mk(mid + 1, win.to)];
  };
  return {
    mode: 'pdf', pages, pageTexts, textLayer, windows, partial, note, split, via: inner ? 'signed envelope' : null,
    async build(win) {
      const data = whole && win.from === 1 && win.to === pages ? buf : await slicePdf(buf, win.from, win.to);
      if (data.length > cfg.inlineMaxBytes) {
        const halves = split(win);
        if (!halves) throw new AppError('A single page is larger than the inline limit', 'TOO_LARGE');
        return { split: halves };
      }
      return { parts: [{ type: 'document', mime: 'application/pdf', data }] };
    },
  };
}

async function prepareImage(buf, name, cfg) {
  if (buf.length > cfg.inlineMaxBytes) throw new AppError('Image is larger than the inline limit', 'TOO_LARGE');
  const mime = imageMime(name, 'image/jpeg');
  return {
    mode: 'image', pages: 1, pageTexts: null, textLayer: false, partial: false, note: null, split: () => null,
    windows: [{ id: '1-1', from: 1, to: 1, label: 'image', tokens: 2000 + PROMPT_TOKENS, index: 0 }],
    async build() { return { parts: [{ type: 'image', mime, data: buf }] }; },
  };
}

function prepareTextMode(text, partial, cfg) {
  const chunks = splitText(text, cfg.textWindowChars, cfg.textOverlapChars);
  let note = null, p = !!partial;
  let use = chunks;
  if (chunks.length > cfg.maxWindows) {
    use = chunks.slice(0, cfg.maxWindows);
    p = true;
    note = `Only the first ${cfg.maxWindows} of ${chunks.length} text parts were read.`;
  }
  const windows = use.map((c, i) => ({
    id: `p${i + 1}`, from: i + 1, to: i + 1, label: use.length > 1 ? `text part ${i + 1} of ${chunks.length}` : 'text',
    tokens: Math.ceil(c.length / 3.5) + PROMPT_TOKENS, index: i, text: c,
  }));
  return {
    mode: 'text', pages: null, pageTexts: null, textLayer: true, fullText: text, partial: p, note, windows,
    split(win) {
      const t = win.text;
      if (t.length < 4000) return null;
      let mid = t.lastIndexOf('\n', Math.floor(t.length / 2));
      if (mid < t.length * 0.3) mid = Math.floor(t.length / 2);
      const mk = (txt, n) => ({ id: `${win.id}.${n}`, from: win.from, to: win.to, label: `${win.label} (half ${n})`, tokens: Math.ceil(txt.length / 3.5) + PROMPT_TOKENS, text: txt });
      return [mk(t.slice(0, mid), 1), mk(t.slice(Math.max(0, mid - cfg.textOverlapChars)), 2)];
    },
    async build(win) { return { parts: [{ type: 'text', text: `<<<FILE TEXT BEGINS>>>\n${win.text}\n<<<FILE TEXT ENDS>>>` }] }; },
  };
}

export async function prepare({ kind, buf, name }, cfg) {
  if (kind === 'pdf') return preparePdf(buf, cfg);
  if (kind === 'image') return prepareImage(buf, name, cfg);
  const { text, partial } = await extractText(kind, buf, cfg);
  if (!text || text.replace(/\s/g, '').length < 3) throw new AppError('The file has no readable text', 'EMPTY');
  return prepareTextMode(text, partial, cfg);
}

// ---------- archives ----------
const JUNK = /(^|\/)(__MACOSX|\.DS_Store|Thumbs\.db|desktop\.ini)(\/|$)/i;

export async function expandArchive(kind, buf, cfg) {
  const out = [];
  if (kind === 'zip') {
    let total = 0, count = 0;
    const files = fflate.unzipSync(new Uint8Array(buf), {
      filter(f) {
        if (f.name.endsWith('/') || JUNK.test(f.name)) return false;
        if (++count > cfg.archiveMaxEntries) return false;
        total += f.originalSize;
        return total <= 1.5 * 1024 * 1024 * 1024 && f.originalSize <= 200 * 1024 * 1024;
      },
    });
    for (const [p, data] of Object.entries(files)) out.push({ path: p, data: Buffer.from(data) });
  } else if (kind === 'rar') {
    try {
      const extractor = await createExtractorFromData({ data: buf.buffer.slice(buf.byteOffset, buf.byteOffset + buf.byteLength) });
      const headers = [...extractor.getFileList().fileHeaders].filter((h) => !h.flags.directory && !JUNK.test(h.name));
      if (headers.some((h) => h.flags.encrypted)) throw new AppError('RAR is password-protected', 'ENCRYPTED');
      const names = headers.slice(0, cfg.archiveMaxEntries).map((h) => h.name);
      const ex = extractor.extract({ files: names });
      for (const f of ex.files) {
        const data = f.extraction || f.data;
        if (data) out.push({ path: f.fileHeader.name.replace(/\\/g, '/'), data: Buffer.from(data) });
      }
    } catch (e) {
      if (e instanceof AppError) throw e;
      throw new AppError(`RAR could not be opened (${e.message}); it may be damaged or password-protected`, 'ARCHIVE');
    }
  } else {
    throw new AppError(`Cannot open ${kind}`, 'UNSUPPORTED');
  }
  return out;
}
