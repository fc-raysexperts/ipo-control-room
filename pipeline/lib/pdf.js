// PDF helpers: page count, cutting windows, and reading the text layer (used to check Gemini's quotes).
import * as fflate from 'fflate';
import { createHash } from 'node:crypto';
import { PDFDocument, PDFName, PDFDict, PDFArray, PDFStream, PDFRawStream, decodePDFRawStream } from 'pdf-lib';
import { AppError } from './util.js';

export async function pdfPageCount(buf) {
  try {
    const doc = await PDFDocument.load(buf, { updateMetadata: false });
    return doc.getPageCount();
  } catch (e) {
    if (/encrypt/i.test(String(e && e.message))) throw new AppError('PDF is password-protected', 'ENCRYPTED');
    throw new AppError(`PDF could not be read: ${e.message}`, 'BAD_PDF');
  }
}

// from/to are 1-based and inclusive.
export async function slicePdf(buf, from, to) {
  const src = await PDFDocument.load(buf, { updateMetadata: false });
  const out = await PDFDocument.create();
  const idx = [];
  for (let i = from - 1; i <= to - 1; i++) idx.push(i);
  const pages = await out.copyPages(src, idx);
  pages.forEach((p) => out.addPage(p));
  return Buffer.from(await out.save());
}

let pdfjsPromise;
async function pdfjs() {
  pdfjsPromise ||= import('pdfjs-dist/legacy/build/pdf.mjs');
  return pdfjsPromise;
}

// Returns an array with the text of each page ('' for pages without a text layer).
export async function pdfPageTexts(buf) {
  const lib = await pdfjs();
  const task = lib.getDocument({
    data: new Uint8Array(buf), useSystemFonts: true, isEvalSupported: false, disableFontFace: true, verbosity: 0,
  });
  const doc = await task.promise;
  const out = [];
  try {
    for (let i = 1; i <= doc.numPages; i++) {
      const page = await doc.getPage(i);
      const tc = await page.getTextContent();
      out.push(tc.items.map((it) => it.str).join(' '));
      page.cleanup();
    }
  } finally {
    try { await (typeof doc.destroy === 'function' ? doc.destroy() : task.destroy()); } catch { /* ignore */ }
  }
  return out;
}

// Text of a PDF that only carries an edit/copy/print lock. Such a file opens for everyone without a password (the lock sits in
// the "owner" password, the "user" password is empty), and pdfjs opens it like any other. Only a file that really asks for a
// password to open it is refused.
export async function pdfLockedTexts(buf) {
  try {
    return await pdfPageTexts(buf);
  } catch (e) {
    if (e && e.name === 'PasswordException') throw new AppError('PDF is password-protected (a password is needed to open it)', 'ENCRYPTED');
    throw new AppError(`PDF could not be read: ${e && e.message}`, 'BAD_PDF');
  }
}

// ---------- MCA e-forms ----------
// Forms filed with the Registrar of Companies (MGT-7, AOC-4, Form 23AC, CHG-1 ...) are "XFA" PDFs: the pages only say
// "Please wait... upgrade Adobe Reader", and the real filled-in data sits in an XML layer inside the file.
// Their certified copies (.OCT.pdf) are one step further: not a PDF at all, but a digitally signed envelope
// (PKCS#7) around a ZIP that holds the form PDF.

export function hasPdfHeader(buf) {
  return buf.subarray(0, 1024).includes('%PDF-');
}

// Returns the PDF files inside a signed envelope, largest first: [{ name, data }]. Empty when it is not such an envelope.
export function unwrapSigned(buf) {
  if (!buf || buf.length < 100 || buf[0] !== 0x30) return []; // DER sequence
  const start = buf.subarray(0, 8192).indexOf(Buffer.from([0x50, 0x4b, 0x03, 0x04]));
  if (start < 0) return [];
  const eocd = buf.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  if (eocd < start || eocd + 22 > buf.length) return [];
  const end = Math.min(buf.length, eocd + 22 + buf.readUInt16LE(eocd + 20));
  let files;
  try { files = fflate.unzipSync(new Uint8Array(buf.subarray(start, end))); } catch { return []; }
  return Object.entries(files)
    .map(([name, data]) => ({ name: name.split('/').pop(), data: Buffer.from(data) }))
    .filter((f) => hasPdfHeader(f.data))
    .sort((a, b) => b.data.length - a.data.length);
}

// The "datasets" part of the form's XFA data (an XML string), or null when the PDF has none.
export async function xfaDatasets(buf) {
  let doc;
  try { doc = await PDFDocument.load(buf, { updateMetadata: false, ignoreEncryption: true }); } catch { return null; }
  try {
    const ctx = doc.context;
    const acro = ctx.lookup(doc.catalog.get(PDFName.of('AcroForm')));
    if (!(acro instanceof PDFDict)) return null;
    const xfa = ctx.lookup(acro.get(PDFName.of('XFA')));
    const bytes = (st) => {
      if (st instanceof PDFRawStream) return Buffer.from(decodePDFRawStream(st).decode());
      if (st instanceof PDFStream) return Buffer.from(st.getContents());
      return null;
    };
    if (xfa instanceof PDFArray) {
      for (let i = 0; i + 1 < xfa.size(); i += 2) {
        const nm = ctx.lookup(xfa.get(i));
        const name = nm && typeof nm.decodeText === 'function' ? nm.decodeText() : '';
        if (name === 'datasets') {
          const b = bytes(ctx.lookup(xfa.get(i + 1)));
          return b ? b.toString('utf8') : null;
        }
      }
      return null;
    }
    const b = bytes(xfa);
    const m = b && /<xfa:datasets[\s\S]*?<\/xfa:datasets>/.exec(b.toString('utf8'));
    return m ? m[0] : null;
  } catch { return null; }
}

function unescapeXml(s) {
  return s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#x([0-9a-f]+);/gi, (m, h) => String.fromCodePoint(parseInt(h, 16))).replace(/&#(\d+);/g, (m, n) => String.fromCodePoint(+n))
    .replace(/&amp;/g, '&');
}

// Turns the form's XML into plain "field: value" lines (empty fields dropped, numbers tidied), which Gemini can read
// and whose lines can be used to check its quotes. Set dropZeros to leave out fields whose value is only 0 (for very long forms).
export function xmlToText(xml, { dropZeros = false } = {}) {
  const lines = [];
  const stack = [];
  let prev = '';
  const re = /<!--[\s\S]*?-->|<\?[\s\S]*?\?>|<!\[CDATA\[([\s\S]*?)\]\]>|<\/([^\s>]+)\s*>|<([^\s/>]+)(?:"[^"]*"|'[^']*'|[^>"'])*?(\/?)>|([^<]+)/g;
  const leaf = (raw) => {
    let v = unescapeXml(raw).replace(/\s+/g, ' ').trim();
    if (!v) return;
    if (/^-?\d+\.\d+$/.test(v)) v = v.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    if (dropZeros && /^-?0+(\.0+)?$/.test(v)) return;
    const path = stack.filter((n) => n !== 'data' && n !== 'datasets').slice(-2).join(' / ');
    const line = `${path}: ${v}`;
    if (line !== prev) lines.push(line);
    prev = line;
  };
  let m;
  while ((m = re.exec(xml))) {
    if (m[1] !== undefined) leaf(m[1]);
    else if (m[2] !== undefined) stack.pop();
    else if (m[3] !== undefined) { if (m[4] !== '/') stack.push(m[3].replace(/^[^:]*:/, '')); }
    else if (m[5] !== undefined) leaf(m[5]);
  }
  return lines.join('\n');
}

// Files attached inside a PDF (an AOC-4 form carries its XBRL financial statements this way; an MGT-7 carries the
// shareholders list). Returns [{ name, data }], each distinct content once.
export async function embeddedFiles(buf, { maxFiles = 10 } = {}) {
  let doc;
  try { doc = await PDFDocument.load(buf, { updateMetadata: false, ignoreEncryption: true }); } catch { return []; }
  const ctx = doc.context;
  const out = [];
  const seen = new Set();
  const bytes = (st) => {
    if (st instanceof PDFRawStream) return Buffer.from(decodePDFRawStream(st).decode());
    if (st instanceof PDFStream) return Buffer.from(st.getContents());
    return null;
  };
  const text = (o) => (o && typeof o.decodeText === 'function' ? o.decodeText() : '');
  const visit = (node, depth = 0) => {
    if (!(node instanceof PDFDict) || depth > 6 || out.length >= maxFiles) return;
    const names = ctx.lookup(node.get(PDFName.of('Names')));
    if (names instanceof PDFArray) {
      for (let i = 0; i + 1 < names.size() && out.length < maxFiles; i += 2) {
        const spec = ctx.lookup(names.get(i + 1));
        if (!(spec instanceof PDFDict)) continue;
        const ef = ctx.lookup(spec.get(PDFName.of('EF')));
        const st = ef instanceof PDFDict ? ctx.lookup(ef.get(PDFName.of('F')) || ef.get(PDFName.of('UF'))) : null;
        let data = null;
        try { data = bytes(st); } catch { /* damaged attachment */ }
        if (!data || !data.length) continue;
        const h = createHash('sha1').update(data).digest('hex');
        if (seen.has(h)) continue;
        seen.add(h);
        const nm = text(ctx.lookup(spec.get(PDFName.of('UF')))) || text(ctx.lookup(spec.get(PDFName.of('F')))) || text(ctx.lookup(names.get(i)));
        out.push({ name: nm || `attachment ${out.length + 1}`, data });
      }
    }
    const kids = ctx.lookup(node.get(PDFName.of('Kids')));
    if (kids instanceof PDFArray) for (let i = 0; i < kids.size(); i++) visit(ctx.lookup(kids.get(i)), depth + 1);
  };
  try {
    const names = ctx.lookup(doc.catalog.get(PDFName.of('Names')));
    if (names instanceof PDFDict) visit(ctx.lookup(names.get(PDFName.of('EmbeddedFiles'))));
  } catch { /* no attachments */ }
  return out;
}

// An XBRL instance (financial statements filed with the Registrar) as "Element [period]: value unit" lines.
export function xbrlToText(xml, { dropZeros = false, maxValue = 240 } = {}) {
  const local = (n) => String(n).replace(/^[^:]*:/, '');
  const ctxs = new Map();
  for (const m of xml.matchAll(/<(?:\w+:)?context\s+id="([^"]+)"[^>]*>([\s\S]*?)<\/(?:\w+:)?context>/g)) {
    const b = m[2];
    const inst = /<(?:\w+:)?instant>\s*([^<\s]+)\s*</.exec(b);
    const st = /<(?:\w+:)?startDate>\s*([^<\s]+)\s*</.exec(b), en = /<(?:\w+:)?endDate>\s*([^<\s]+)\s*</.exec(b);
    const dims = [...b.matchAll(/<(?:\w+:)?(?:explicitMember|typedMember)[^>]*dimension="([^"]+)"[^>]*>([\s\S]*?)<\/(?:\w+:)?(?:explicitMember|typedMember)>/g)]
      .map((d) => `${local(d[1])}=${local(d[2].replace(/<[^>]+>/g, '').trim())}`);
    const when = inst ? `at ${inst[1]}` : st && en ? `${st[1]} to ${en[1]}` : '';
    ctxs.set(m[1], [when, ...dims].filter(Boolean).join('; '));
  }
  const lines = [];
  for (const m of xml.matchAll(/<(\w[\w.-]*):(\w[\w.-]*)\b([^>]*?\bcontextRef="([^"]+)"[^>]*)>([\s\S]*?)<\/\1:\2>/g)) {
    if (m[1] === 'xbrli' || m[1] === 'link' || /TextBlock$/.test(m[2])) continue; // text blocks are long HTML notes, left out to keep the figures
    let v = unescapeXml(m[5].replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').trim();
    if (!v) continue;
    if (/^-?\d+\.\d+$/.test(v)) v = v.replace(/(\.\d*?)0+$/, '$1').replace(/\.$/, '');
    if (dropZeros && /^-?0+(\.0+)?$/.test(v)) continue;
    if (v.length > maxValue) v = `${v.slice(0, maxValue - 1)}…`;
    const unit = /unitRef="([^"]+)"/.exec(m[3]);
    lines.push(`${m[2]} [${ctxs.get(m[4]) || m[4]}]: ${v}${unit ? ` ${unit[1]}` : ''}`);
  }
  return lines.join('\n');
}
