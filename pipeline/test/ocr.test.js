import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { PDFDocument } from 'pdf-lib';
import { ocrTools, ocrPdfPages, ocrImage, imageExt, realRun } from '../lib/ocr.js';
import { pageIndex, ocrQuoteFound } from '../lib/validate.js';
import { PNG } from './helpers.js';

const here = path.dirname(fileURLToPath(import.meta.url));

// A pretend command line: records every call, answers by command name.
function fakeRun(handlers = {}) {
  const calls = [];
  const run = async (cmd, args, opts) => {
    calls.push([cmd, ...args]);
    const h = handlers[cmd];
    if (!h) return { stdout: '', stderr: '' };
    return h(args, opts);
  };
  run.calls = calls;
  return run;
}
const pageOf = (args) => +/p(\d+)\.png$/.exec(args[0])[1];

test('OCR programs: found when installed; not installed and not allowed to install = a clear reason; installed by the job when allowed', async () => {
  const there = fakeRun();
  assert.deepEqual(await ocrTools({ run: there }), { ok: true, installed: false });

  const absent = fakeRun({ tesseract: () => { throw new Error('ENOENT'); } });
  const no = await ocrTools({ run: absent, install: false });
  assert.equal(no.ok, false); assert.match(no.why, /not installed/);
  assert.ok(!absent.calls.some((c) => c[0] === 'sudo'), 'nothing is installed unless allowed');

  // missing at first, there after apt-get ran
  let installed = false;
  const msgs = [];
  const run = fakeRun({
    tesseract: () => { if (!installed) throw new Error('ENOENT'); return { stdout: 'tesseract 5', stderr: '' }; },
    sudo: (args) => { if (args.includes('install')) installed = true; return { stdout: '', stderr: '' }; },
  });
  const yes = await ocrTools({ run, install: true, log: (m) => msgs.push(m) });
  assert.deepEqual(yes, { ok: true, installed: true });
  const inst = run.calls.find((c) => c[0] === 'sudo' && c.includes('install'));
  assert.ok(inst.includes('tesseract-ocr') && inst.includes('poppler-utils') && inst.includes('-n'), 'passwordless sudo, both programs');
  assert.ok(msgs.length);

  // apt-get fails
  const broken = fakeRun({ tesseract: () => { throw new Error('ENOENT'); }, sudo: (args) => { if (args.includes('install')) throw Object.assign(new Error('x'), { stderr: 'E: Unable to locate package' }); return { stdout: '' }; } });
  const bad = await ocrTools({ run: broken, install: true });
  assert.equal(bad.ok, false); assert.match(bad.why, /could not be installed.*Unable to locate/);
});

test('OCR of PDF pages: only the asked pages are read, two at a time; a page that fails is reported; the deadline stops new pages', async () => {
  let live = 0, peak = 0;
  const run = fakeRun({
    pdftoppm: async () => ({ stdout: '' }),
    tesseract: async (args) => {
      live++; peak = Math.max(peak, live);
      await new Promise((r) => setTimeout(r, 15));
      live--;
      const p = pageOf(args);
      if (p === 4) throw new Error('bad picture');
      return { stdout: `text of page ${p}\r\n` };
    },
  });
  const got = await ocrPdfPages(Buffer.from('%PDF-1.4 x'), [2, 3, 4, 7], { run, dpi: 200 });
  assert.deepEqual([...got.texts.keys()].sort(), [2, 3, 7]);
  assert.equal(got.texts.get(3), 'text of page 3\n');
  assert.deepEqual(got.failed.map((f) => f.page), [4]);
  assert.ok(peak <= 2, 'two pages at a time');
  const render = run.calls.filter((c) => c[0] === 'pdftoppm');
  assert.equal(render.length, 4);
  assert.ok(render[0].includes('-r') && render[0].includes('200') && render[0].includes('-gray'));
  const first = run.calls.find((c) => c[0] === 'tesseract');
  assert.ok(first.includes('eng') && first.includes('--psm'));

  // time is up after the first page
  let t = 0;
  const stop = await ocrPdfPages(Buffer.from('%PDF-1.4 x'), [1, 2, 3], { run: fakeRun({ tesseract: () => ({ stdout: 'x' }) }), concurrency: 1, deadline: 1, now: () => t++ });
  assert.ok(stop.texts.size < 3 && stop.stoppedAt !== null);
});

test('OCR of a picture file: the format is told from its first bytes; an unknown format is refused', async () => {
  assert.equal(imageExt(PNG), 'png');
  assert.equal(imageExt(Buffer.from([0xff, 0xd8, 0xff, 0xe0])), 'jpg');
  assert.equal(imageExt(Buffer.from('hello')), null);
  const run = fakeRun({ tesseract: (args) => ({ stdout: args[0].endsWith('.png') ? 'ILLEGIBLE STAMP' : '' }) });
  assert.equal(await ocrImage(PNG, { run }), 'ILLEGIBLE STAMP');
  await assert.rejects(() => ocrImage(Buffer.from('hello'), { run }), /not supported/);
});

// The real programs, when they are installed on this machine: a scanned page (a picture inside a PDF, no text layer) is read.
const haveTools = await ocrTools({ install: false }).then((r) => r.ok);
test('with the real tesseract: a scanned page is read, and the quotes Gemini would give are found on it', { skip: haveTools ? false : 'tesseract / pdftoppm are not installed here' }, async () => {
  const png = fs.readFileSync(path.join(here, 'fixtures', 'scan-balance-sheet.png'));
  const doc = await PDFDocument.create();
  const img = await doc.embedPng(png);
  const page = doc.addPage([595, 842]);
  page.drawImage(img, { x: 0, y: 0, width: 595, height: 842 });
  const pdf = Buffer.from(await doc.save());
  const got = await ocrPdfPages(pdf, [1], { run: realRun, dpi: 200 });
  assert.equal(got.failed.length, 0);
  const idx = pageIndex(got.texts.get(1));
  assert.equal(ocrQuoteFound(idx, 'Reserves and Surplus 22,16,71,105'), true);
  assert.equal(ocrQuoteFound(idx, 'Total Borrowings 25,10,67,200 19,91,53,861'), true);
  assert.equal(ocrQuoteFound(idx, 'Authorised Share Capital Rs. 5,00,00,000 divided into 50,00,000 Equity Shares'), true);
  assert.equal(ocrQuoteFound(idx, 'Reserves and Surplus 22,16,71,106'), false);
  assert.equal(ocrQuoteFound(idx, 'Revenue from operations 1,23,45,678'), false);
  // the same page as a picture file
  assert.match(await ocrImage(png, { run: realRun }), /Share Capital/);
});
