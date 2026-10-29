// Free OCR for scanned pages (version 1.2.5). Uses two small open-source programs, tesseract (reads the letters) and
// pdftoppm from poppler (turns a PDF page into a picture). Nothing is sent anywhere: the pages are read on the GitHub machine
// that runs the job, and no Gemini call is used.
//
// Why: Gemini can read a scanned page, but there is no text on it to check Gemini's quote against, so every figure from a scanned
// page used to wait in the inbox. Here the page is read by OCR and the quote is looked for in that text (see ocrQuoteFound in
// validate.js). The programs are not part of the GitHub machine, so they are installed the first time a run needs them
// (about half a minute); a run that has no scanned figures to check never installs anything.
import { execFile } from 'node:child_process';
import fs from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';

// run(command, args, { timeout, env }) -> { stdout, stderr }. Replaced by a pretend one in the tests.
export function realRun(cmd, args, opts = {}) {
  return new Promise((resolve, reject) => {
    execFile(cmd, args, { maxBuffer: 64 * 1024 * 1024, timeout: opts.timeout || 120000, env: { ...process.env, ...(opts.env || {}) }, encoding: 'utf8' }, (err, stdout, stderr) => {
      if (err) { err.stderr = stderr; reject(err); } else resolve({ stdout, stderr });
    });
  });
}

const short = (e) => String((e && (e.stderr || e.message)) || e).replace(/\s+/g, ' ').trim().slice(0, 200);

// Are the two programs there? If not, and installing is allowed (on GitHub, or when OCR_INSTALL=1), install them with apt.
export async function ocrTools({ run = realRun, install = false, log = () => {} } = {}) {
  const have = async () => {
    try { await run('tesseract', ['--version'], { timeout: 20000 }); await run('pdftoppm', ['-v'], { timeout: 20000 }); return true; } catch { return false; }
  };
  if (await have()) return { ok: true, installed: false };
  if (!install) return { ok: false, why: 'tesseract and pdftoppm are not installed on this machine (set OCR_INSTALL=1 to let the job install them with apt)' };
  log('Installing the free OCR programs (tesseract, poppler)...');
  try { await run('sudo', ['-n', 'apt-get', 'update', '-qq'], { timeout: 240000 }); } catch { /* the install below may still work from the package lists already there */ }
  try {
    await run('sudo', ['-n', 'apt-get', 'install', '-y', '-qq', '--no-install-recommends', 'tesseract-ocr', 'tesseract-ocr-eng', 'poppler-utils'], { timeout: 420000 });
  } catch (e) {
    return { ok: false, why: `the OCR programs could not be installed (${short(e)})` };
  }
  return (await have()) ? { ok: true, installed: true } : { ok: false, why: 'the OCR programs were installed but cannot be started' };
}

const EXT = [
  [[0x89, 0x50, 0x4e, 0x47], 'png'], [[0xff, 0xd8, 0xff], 'jpg'], [[0x49, 0x49, 0x2a, 0x00], 'tif'], [[0x4d, 0x4d, 0x00, 0x2a], 'tif'],
  [[0x47, 0x49, 0x46, 0x38], 'gif'], [[0x42, 0x4d], 'bmp'],
];
export function imageExt(buf) {
  for (const [sig, ext] of EXT) if (sig.every((b, i) => buf[i] === b)) return ext;
  return null;
}

// One picture file -> text ('' when nothing could be read)
async function readPicture(file, { run, timeout }) {
  // one thread per page: two pages are read side by side instead (the GitHub machine has 2 cores)
  const { stdout } = await run('tesseract', [file, 'stdout', '-l', 'eng', '--psm', '3', '-c', 'preserve_interword_spaces=1'], { timeout, env: { OMP_THREAD_LIMIT: '1' } });
  return String(stdout || '').replace(/\r/g, '');
}

async function withDir(fn) {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), 'ocr-'));
  try { return await fn(dir); } finally { await fs.rm(dir, { recursive: true, force: true }).catch(() => {}); }
}

// A picture file (JPEG, PNG, TIFF...) -> its text
export async function ocrImage(buf, { run = realRun, timeout = 180000 } = {}) {
  const ext = imageExt(buf);
  if (!ext) throw new Error('picture format not supported by OCR');
  return withDir(async (dir) => {
    const file = path.join(dir, `in.${ext}`);
    await fs.writeFile(file, buf);
    return readPicture(file, { run, timeout });
  });
}

// Some pages of a PDF (1-based numbers) -> { texts: Map(page -> text), failed: [{ page, error }], stoppedAt: page | null }
// Pages are read two at a time. When the deadline passes, no new page is started.
export async function ocrPdfPages(buf, pages, { run = realRun, dpi = 300, concurrency = 2, deadline = Infinity, now = Date.now, timeout = 180000 } = {}) {
  const texts = new Map(), failed = [];
  let stoppedAt = null;
  await withDir(async (dir) => {
    const pdf = path.join(dir, 'in.pdf');
    await fs.writeFile(pdf, buf);
    const queue = [...pages];
    const worker = async () => {
      for (;;) {
        const page = queue.shift();
        if (page === undefined) return;
        if (now() > deadline) { stoppedAt = stoppedAt === null ? page : Math.min(stoppedAt, page); queue.length = 0; return; }
        try {
          const base = path.join(dir, `p${page}`);
          await run('pdftoppm', ['-f', String(page), '-l', String(page), '-r', String(dpi), '-gray', '-png', '-singlefile', pdf, base], { timeout });
          texts.set(page, await readPicture(`${base}.png`, { run, timeout }));
          await fs.rm(`${base}.png`, { force: true }).catch(() => {});
        } catch (e) {
          failed.push({ page, error: short(e) });
        }
      }
    };
    await Promise.all(Array.from({ length: Math.max(1, concurrency) }, worker));
  });
  return { texts, failed, stoppedAt };
}
