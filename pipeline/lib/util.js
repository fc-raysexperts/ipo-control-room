// Small helpers shared by the whole worker.
import { createHash } from 'node:crypto';

export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const md5 = (buf) => createHash('md5').update(buf).digest('hex');
export const sha1 = (s) => createHash('sha1').update(s).digest('hex');

// Google's daily quota resets at midnight Pacific time, so "today" for the quota is the Pacific date.
const ptFmt = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'America/Los_Angeles', year: 'numeric', month: '2-digit', day: '2-digit',
});
export function pacificDate(ms = Date.now()) {
  return ptFmt.format(new Date(ms)); // YYYY-MM-DD
}

// The next moment the Pacific date changes (used only for the end-of-run report).
export function nextPacificReset(ms = Date.now()) {
  const day = pacificDate(ms);
  let lo = ms, hi = ms + 26 * 3600 * 1000;
  while (hi - lo > 1000) {
    const mid = Math.floor((lo + hi) / 2);
    if (pacificDate(mid) === day) lo = mid; else hi = mid;
  }
  return hi;
}

export function istString(ms) {
  return new Date(ms).toLocaleString('en-GB', {
    timeZone: 'Asia/Kolkata', day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false,
  }) + ' IST';
}

export function log(...a) {
  const t = new Date().toISOString().slice(11, 19);
  console.log(`[${t}]`, ...a);
}

export function mask(s) {
  if (!s) return '(not set)';
  return s.length <= 8 ? '****' : s.slice(0, 3) + '…' + s.slice(-2) + ` (${s.length} chars)`;
}

export class AppError extends Error {
  constructor(message, code, extra = {}) {
    super(message);
    this.code = code;
    Object.assign(this, extra);
  }
}

export function chunkArray(arr, n) {
  const out = [];
  for (let i = 0; i < arr.length; i += n) out.push(arr.slice(i, i + n));
  return out;
}

// Runs fn over items with at most `n` running at once.
export async function pool(items, n, fn) {
  let i = 0;
  const workers = Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const idx = i++;
      await fn(items[idx], idx);
    }
  });
  await Promise.all(workers);
}
