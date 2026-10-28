import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../lib/config.js';
import { prepare, planPdfWindows, splitText, expandArchive, extractText, rtfToText, htmlToText } from '../lib/convert.js';
import { pdfPageCount, slicePdf } from '../lib/pdf.js';
import { makePdf, makeDocx, makeWorkbook, makePptx, makeZip, PNG } from './helpers.js';

const cfg = loadConfig({});

test('PDF page plan: whole file up to 150 pages, then 100-page windows with 5-page overlap', () => {
  assert.deepEqual(planPdfWindows(1, cfg), [{ from: 1, to: 1 }]);
  assert.deepEqual(planPdfWindows(150, cfg), [{ from: 1, to: 150 }]);
  assert.deepEqual(planPdfWindows(151, cfg), [{ from: 1, to: 100 }, { from: 96, to: 151 }]);
  const w = planPdfWindows(640, cfg);
  assert.equal(w.length, 7);
  assert.equal(w[0].from, 1); assert.equal(w.at(-1).to, 640);
  for (let i = 1; i < w.length; i++) assert.equal(w[i].from, w[i - 1].to - 4); // 5 pages shared
  assert.ok(w.every((x) => x.to - x.from + 1 <= 100));
});

test('a 12-page PDF goes in whole, with its text layer detected', async () => {
  const lines = Array.from({ length: 12 }, (_, i) => [`Page ${i + 1} Revenue from operations Rs 120.50 crore for FY 2025-26`, 'Net worth stands at Rs 40.00 crore as on 31 March 2026 per audited accounts']);
  const buf = await makePdf(lines);
  const prep = await prepare({ kind: 'pdf', buf, name: 'a.pdf' }, cfg);
  assert.equal(prep.pages, 12);
  assert.equal(prep.windows.length, 1);
  assert.equal(prep.textLayer, true);
  assert.equal(prep.pageTexts.length, 12);
  const built = await prep.build(prep.windows[0]);
  assert.equal(built.parts.length, 1);
  assert.equal(built.parts[0].mime, 'application/pdf');
  assert.equal(await pdfPageCount(built.parts[0].data), 12);
});

test('a scanned (no text) PDF is flagged as having no text layer', async () => {
  const buf = await makePdf(Array.from({ length: 3 }, () => ['']), { blank: true });
  const prep = await prepare({ kind: 'pdf', buf, name: 'scan.pdf' }, cfg);
  assert.equal(prep.textLayer, false);
});

test('a 260-page PDF becomes 3 windows and each slice has the right page count', async () => {
  const buf = await makePdf(Array.from({ length: 260 }, (_, i) => [`Page ${i + 1} content line with some words to make a text layer exist here`]));
  const prep = await prepare({ kind: 'pdf', buf, name: 'big.pdf' }, cfg);
  assert.equal(prep.windows.length, 3);
  const counts = [];
  for (const w of prep.windows) {
    const b = await prep.build(w);
    counts.push(await pdfPageCount(b.parts[0].data));
  }
  assert.deepEqual(counts, prep.windows.map((w) => w.to - w.from + 1));
  assert.deepEqual(prep.windows.map((w) => [w.from, w.to]), [[1, 100], [96, 195], [191, 260]]);
  // halving a window
  const halves = prep.split(prep.windows[0]);
  assert.deepEqual(halves.map((h) => [h.from, h.to]), [[1, 50], [51, 100]]);
  assert.equal(prep.split({ from: 5, to: 5 }), null);
});

test('files with too many windows are marked partial, with a note', async () => {
  const small = { ...cfg, wholeFileMaxPages: 2, windowPages: 3, overlapPages: 1, maxWindows: 2 };
  const buf = await makePdf(Array.from({ length: 12 }, (_, i) => [`Page ${i + 1} some text for layer, some text for layer, some text`]));
  const prep = await prepare({ kind: 'pdf', buf, name: 'x.pdf' }, small);
  assert.equal(prep.windows.length, 2);
  assert.equal(prep.partial, true);
  assert.match(prep.note, /Only pages 1-5 of 12/);
});

test('an oversized window is split in half instead of being sent', async () => {
  const buf = await makePdf(Array.from({ length: 4 }, (_, i) => [`Page ${i + 1} text text text text text text text text text`]));
  const prep = await prepare({ kind: 'pdf', buf, name: 'x.pdf' }, { ...cfg, inlineMaxBytes: 10 });
  const b = await prep.build(prep.windows[0]);
  assert.ok(b.split && b.split.length === 2);
});

test('slicePdf keeps only the requested pages', async () => {
  const buf = await makePdf(Array.from({ length: 9 }, (_, i) => [`Page ${i + 1}`]));
  assert.equal(await pdfPageCount(await slicePdf(buf, 3, 5)), 3);
});

test('Word: paragraphs and table rows are kept, table cells joined with " | "', async () => {
  const buf = makeDocx(['Sanction letter dated 12 June 2025', 'Limit Rs 25.00 crore'], [['Facility', 'Amount'], ['Cash credit', '15.00'], ['Term loan', '10.00']]);
  const { text } = await extractText('docx', buf, cfg);
  assert.match(text, /Sanction letter dated 12 June 2025/);
  assert.match(text, /Facility \| Amount/);
  assert.match(text, /Cash credit \| 15\.00/);
});

test('Excel: every sheet becomes CSV text, hidden sheets are flagged, both xlsx and xls work', async () => {
  const sheets = { Summary: [['Item', 'FY26'], ['Revenue', 12050], ['PAT', 4758]], Secret: [['x', 'y'], [1, 2]] };
  for (const type of ['xlsx', 'biff8']) {
    const buf = makeWorkbook(sheets, type, ['Secret']);
    const { text, partial } = await extractText('excel', buf, cfg);
    assert.match(text, /=== SHEET "Summary"/);
    assert.match(text, /Revenue,12050/);
    assert.match(text, /=== SHEET "Secret" \(hidden sheet\)/);
    assert.equal(partial, false);
  }
});

test('Excel: very long sheets are cut at the row cap and flagged partial', async () => {
  const rows = Array.from({ length: 50 }, (_, i) => [i, 'row ' + i]);
  const buf = makeWorkbook({ Big: rows });
  const { text, partial } = await extractText('excel', buf, { ...cfg, maxRowsPerSheet: 10 });
  assert.equal(partial, true);
  assert.match(text, /40 more rows not shown/);
  assert.match(text, /\(50 rows\)/);
});

test('PowerPoint: slide and note text is read in order', async () => {
  const { text } = await extractText('pptx', makePptx([['Title one', 'Bullet A'], ['Slide two']]), cfg);
  assert.ok(text.indexOf('SLIDE 1') < text.indexOf('SLIDE 2'));
  assert.match(text, /Bullet A/);
});

test('RTF and HTML helpers', () => {
  assert.equal(rtfToText('{\\rtf1\\ansi{\\fonttbl{\\f0 Arial;}}Hello\\par World \\u8377? done}'), 'Hello\nWorld ₹ done');
  assert.equal(htmlToText('<table><tr><td>A</td><td>B</td></tr></table><p>x &amp; y</p>'), 'A | B\nx & y');
});

test('old .doc files are read (fixture made with LibreOffice when available)', async (t) => {
  let have = false;
  try { execFileSync('which', ['soffice']); have = true; } catch { /* none */ }
  if (!have) return t.skip('soffice not installed');
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'doc-'));
  fs.writeFileSync(path.join(dir, 'a.txt'), 'Board resolution dated 5 May 2025 approving borrowing of Rs 10 crore.');
  execFileSync('soffice', ['--headless', '--convert-to', 'doc', '--outdir', dir, path.join(dir, 'a.txt')], { timeout: 90000 });
  const { text } = await extractText('doc', fs.readFileSync(path.join(dir, 'a.doc')), cfg);
  assert.match(text, /Board resolution dated 5 May 2025/);
});

test('text mode: a normal file is one window; a long one is split with overlap; a half-split works', async () => {
  const word = 'Sentence about the loan facility. ';
  const one = await prepare({ kind: 'text', buf: Buffer.from('Hello world, this is the file.'), name: 'a.txt' }, cfg);
  assert.equal(one.windows.length, 1);
  const longText = Array.from({ length: 4000 }, (_, i) => word + i).join('\n');
  const prep = await prepare({ kind: 'text', buf: Buffer.from(longText), name: 'b.txt' }, { ...cfg, textWindowChars: 20000, textOverlapChars: 500 });
  assert.ok(prep.windows.length > 3);
  const joined = prep.windows.map((w) => w.text);
  assert.ok(joined.every((t) => t.length <= 20000));
  // overlap: end of one chunk appears at start of next
  assert.ok(joined[1].startsWith(joined[0].slice(-200).slice(0, 20)) || joined[0].includes(joined[1].slice(0, 40)));
  const halves = prep.split(prep.windows[0]);
  assert.equal(halves.length, 2);
  const built = await prep.build(halves[0]);
  assert.equal(built.parts[0].type, 'text');
  assert.equal(prep.split({ ...prep.windows[0], text: 'tiny' }), null);
  assert.deepEqual(splitText('abc', 10, 2), ['abc']);
});

test('an empty Word file is reported as having no readable text', async () => {
  await assert.rejects(prepare({ kind: 'docx', buf: makeDocx(['  ']), name: 'e.docx' }, cfg), (e) => e.code === 'EMPTY');
});

test('images go in as they are', async () => {
  const prep = await prepare({ kind: 'image', buf: PNG, name: 'x.png' }, cfg);
  const b = await prep.build(prep.windows[0]);
  assert.equal(b.parts[0].type, 'image'); assert.equal(b.parts[0].mime, 'image/png');
  assert.equal(prep.split(prep.windows[0]), null);
});

test('ZIP: files are listed with their inner paths, junk is dropped, nested zips stay as zips', async () => {
  const inner = makeZip({ 'deep.txt': Buffer.from('deep file') });
  const z = makeZip({ 'a/one.pdf': Buffer.from('%PDF-1.4 x'), 'a/two.txt': Buffer.from('two'), '__MACOSX/a/._one.pdf': Buffer.from('j'), '.DS_Store': Buffer.from('j'), 'nested.zip': inner });
  const out = await expandArchive('zip', z, cfg);
  assert.deepEqual(out.map((o) => o.path).sort(), ['a/one.pdf', 'a/two.txt', 'nested.zip']);
  assert.equal(out.find((o) => o.path === 'nested.zip').data.length, inner.length);
});

test('ZIP: the entry-count cap is respected', async () => {
  const entries = {};
  for (let i = 0; i < 20; i++) entries[`f${i}.txt`] = Buffer.from('x' + i);
  const out = await expandArchive('zip', makeZip(entries), { ...cfg, archiveMaxEntries: 5 });
  assert.equal(out.length, 5);
});

test('RAR: a broken archive gives a clear error', async () => {
  await assert.rejects(expandArchive('rar', Buffer.from('not a rar at all'), cfg), (e) => e.code === 'ARCHIVE');
});

test('RAR: files inside a (hand-built, RAR5) archive are listed with their inner paths', async () => {
  const buf = fs.readFileSync(new URL('./fixtures/sample.rar', import.meta.url));
  const out = await expandArchive('rar', buf, cfg);
  assert.deepEqual(out.map((o) => o.path), ['docs/note.txt', 'two.txt']);
  assert.match(out[0].data.toString(), /Share capital Rs 10 crore/);
});

test('page windows always move forward, even with a silly overlap setting', () => {
  const w = planPdfWindows(400, { wholeFileMaxPages: 150, windowPages: 10, overlapPages: 12 });
  assert.ok(w.length > 1 && w.length <= 400, `${w.length} windows`);
  for (let i = 1; i < w.length; i++) assert.ok(w[i].from > w[i - 1].from, 'each window starts later than the one before');
  assert.equal(w.at(-1).to, 400);
});
