import test from 'node:test';
import assert from 'node:assert/strict';
import { Limiter, DailyCapReached } from '../lib/limiter.js';
import { FileStore } from '../lib/store.js';
import { fakeClock } from './helpers.js';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpStore = () => new FileStore(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'lim-')), 's.json'));

test('never starts more than 10 calls in any minute', async () => {
  const clock = fakeClock();
  const lim = await new Limiter({ store: tmpStore(), rpm: 10, dailyCap: 100, now: clock.now, sleep: clock.sleep }).init();
  const starts = [];
  for (let i = 0; i < 25; i++) { await lim.acquire(1000); starts.push(clock.now()); }
  for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= 6000, `gap ${starts[i] - starts[i - 1]} too small`);
  for (let i = 10; i < starts.length; i++) assert.ok(starts[i] - starts[i - 10] >= 60000 - 1, 'more than 10 in a minute');
});

test('keeps tokens inside the rolling minute budget', async () => {
  const clock = fakeClock();
  // budget = 100,000 tokens per minute; each call is estimated at 60,000
  const lim = await new Limiter({ store: tmpStore(), rpm: 60, tpm: 125000, tpmUse: 0.8, dailyCap: 100, now: clock.now, sleep: clock.sleep }).init();
  const t0 = clock.now();
  await lim.acquire(60000);
  await lim.acquire(60000); // must wait for the first to leave the 60 s window
  assert.ok(clock.now() - t0 >= 60000, `second call started after only ${clock.now() - t0} ms`);
  // actual usage replaces the estimate
  const clock2 = fakeClock();
  const lim2 = await new Limiter({ store: tmpStore(), rpm: 60, tpm: 125000, tpmUse: 0.8, dailyCap: 100, now: clock2.now, sleep: clock2.sleep }).init();
  const t = await lim2.acquire(60000);
  t.done(1000);
  const a = clock2.now();
  await lim2.acquire(60000);
  assert.ok(clock2.now() - a < 5000, 'small actual usage should free the budget');
});

test('stops at the daily cap, remembers the count, and resets on the next Pacific day', async () => {
  const clock = fakeClock('2026-10-26T08:00:00Z');
  const store = tmpStore();
  const lim = await new Limiter({ store, rpm: 600, dailyCap: 5, now: clock.now, sleep: clock.sleep }).init();
  for (let i = 0; i < 5; i++) await lim.acquire(10);
  await assert.rejects(() => lim.acquire(10), DailyCapReached);
  // a second process on the same day sees the same count
  const lim2 = await new Limiter({ store, rpm: 600, dailyCap: 5, now: clock.now, sleep: clock.sleep }).init();
  assert.equal(lim2.used, 5);
  await assert.rejects(() => lim2.acquire(10), DailyCapReached);
  // next Pacific day (after 07:00Z while Pacific daylight time applies)
  clock.set('2026-10-27T07:05:00Z');
  await lim.acquire(10);
  assert.equal(lim.used, 1);
  assert.equal(lim.day, '2026-10-27');
});

test('a file is only started when all its calls fit into today\'s budget', async () => {
  const clock = fakeClock();
  const lim = await new Limiter({ store: tmpStore(), rpm: 600, dailyCap: 10, now: clock.now, sleep: clock.sleep }).init();
  assert.equal(lim.tryReserve(7), true);
  assert.equal(lim.tryReserve(4), false); // 7 + 4 > 10
  assert.equal(lim.tryReserve(3), true);
  assert.equal(lim.remaining(), 0);
  lim.release(3);
  assert.equal(lim.remaining(), 3);
  lim.markExhausted();
  assert.equal(lim.remaining(), 0);
  assert.equal(lim.tryReserve(1), false);
});

test('concurrent callers still get spaced out', async () => {
  const clock = fakeClock();
  const lim = await new Limiter({ store: tmpStore(), rpm: 10, dailyCap: 100, now: clock.now, sleep: clock.sleep }).init();
  const starts = [];
  await Promise.all(Array.from({ length: 8 }, async () => { await lim.acquire(100); starts.push(clock.now()); }));
  starts.sort((a, b) => a - b);
  for (let i = 1; i < starts.length; i++) assert.ok(starts[i] - starts[i - 1] >= 6000);
});

test('learns from the real size of answers: an estimate that was too low is raised at once, and never goes below the starting figure', async () => {
  const clock = fakeClock();
  // budget = 250,000 x 0.7 = 175,000 tokens a minute. We estimate 40,000 per call, but each call really has 100,000 input tokens.
  const lim = await new Limiter({ store: tmpStore(), rpm: 600, tpm: 250000, tpmUse: 0.7, dailyCap: 100, now: clock.now, sleep: clock.sleep }).init();
  const t1 = await lim.acquire(40000);
  t1.done(100500, 100000);
  assert.equal(lim.scale, 2.5);
  const a = clock.now();
  const t2 = await lim.acquire(40000); // now counted as 100,000: 100,500 + 100,000 > 175,000, so it has to wait for the first call to leave the minute
  assert.ok(clock.now() - a >= 60000, `second call started after only ${clock.now() - a} ms`);
  t2.done(30000, 30000); // smaller than estimated this time: the correction comes down slowly, not at once
  assert.ok(lim.scale < 2.5 && lim.scale > 2, `scale ${lim.scale}`);

  const lim2 = await new Limiter({ store: tmpStore(), rpm: 600, dailyCap: 100, now: clock.now, sleep: clock.sleep }).init();
  const small = await lim2.acquire(40000);
  small.done(1000, 500); // far smaller than estimated
  assert.equal(lim2.scale, 1, 'never below the starting estimate');
  const tiny = await lim2.acquire(500);
  tiny.done(9000, 9000); // very small estimates say nothing about the real size
  assert.equal(lim2.scale, 1);
  const huge = await lim2.acquire(10000);
  huge.done(1000000, 1000000);
  assert.equal(lim2.scale, 4, 'capped at 4 times');
});

test('calls that are still running are counted at the corrected estimate, so the minute cannot be overfilled by calls in flight', async () => {
  const clock = fakeClock();
  const lim = await new Limiter({ store: tmpStore(), rpm: 600, tpm: 250000, tpmUse: 0.7, dailyCap: 100, now: clock.now, sleep: clock.sleep }).init();
  const first = await lim.acquire(40000);
  first.done(80000, 80000); // real size is twice the estimate: scale 2
  await lim.acquire(40000); // still running: counted as 80,000, so the minute holds 160,000
  const a = clock.now();
  await lim.acquire(40000); // 160,000 + 80,000 > 175,000: must wait. (At the old uncorrected 40,000 each it would have started at once.)
  assert.ok(clock.now() - a > 0, 'third call should have waited');
  assert.ok(lim.peakTokens <= 175000, `busiest minute ${lim.peakTokens}`);
});

test('after "too many requests" every waiting caller is held back, not only the one that was told off', async () => {
  const clock = fakeClock();
  const lim = await new Limiter({ store: tmpStore(), rpm: 600, dailyCap: 100, now: clock.now, sleep: clock.sleep }).init();
  const t0 = clock.now();
  lim.backoff(30000);
  const starts = [];
  await Promise.all([1, 2, 3].map(async () => { await lim.acquire(100); starts.push(clock.now() - t0); }));
  assert.equal(starts.length, 3);
  for (const s of starts) assert.ok(s >= 30000, `a call started after ${s} ms`);
});

test('slowing down makes the pace and the token budget gentler, within limits', async () => {
  const clock = fakeClock();
  const lim = await new Limiter({ store: tmpStore(), rpm: 9, tpm: 250000, tpmUse: 0.7, dailyCap: 100, now: clock.now, sleep: clock.sleep }).init();
  const base = lim.interval;
  lim.slowDown();
  assert.ok(Math.abs(lim.interval - base * 1.25) < 1e-6);
  assert.equal(lim.tokenBudget, Math.floor(175000 * 0.85));
  for (let i = 0; i < 30; i++) lim.slowDown();
  assert.ok(lim.interval <= base * 3 + 1e-6, 'never more than 3 times slower');
  assert.ok(lim.tokenBudget >= 87500, 'never below half the budget');
  assert.equal(lim.stats().slowdowns, 31);
});

test('keeps a record of the busiest minute for the run report', async () => {
  const clock = fakeClock();
  const lim = await new Limiter({ store: tmpStore(), rpm: 600, dailyCap: 100, now: clock.now, sleep: clock.sleep }).init();
  for (let i = 0; i < 3; i++) { const t = await lim.acquire(1000); t.done(1500, 1400); }
  const s = lim.stats();
  assert.equal(s.peakStarts, 3);
  assert.equal(s.peakTokens, 4500);
});
