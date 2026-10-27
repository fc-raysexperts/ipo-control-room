// PDF helpers: page count, cutting windows, and reading the text layer (used to check Gemini's quotes).
import { PDFDocument } from 'pdf-lib';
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
