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
