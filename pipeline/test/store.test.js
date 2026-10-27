import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { RedisStore, FileStore, createStore } from '../lib/store.js';
import { loadConfig } from '../lib/config.js';
import { startMockRedis } from './helpers.js';

async function exercise(s) {
  await s.set('a', { x: 1, y: [1, 2] });
  assert.deepEqual(await s.get('a'), { x: 1, y: [1, 2] });
  assert.equal(await s.get('missing'), null);
  assert.deepEqual(await s.mget(['a', 'missing']), [{ x: 1, y: [1, 2] }, null]);
  const many = {};
  for (let i = 0; i < 450; i++) many['f' + i] = { n: i };
  await s.hset('files', many);
  const back = await s.hgetall('files');
  assert.equal(Object.keys(back).length, 450);
  assert.deepEqual(back.f449, { n: 449 });
  await s.hdel('files', ['f0', 'f1']);
  assert.equal(Object.keys(await s.hgetall('files')).length, 448);
  assert.equal(await s.getNumber('q'), 0);
  assert.equal(await s.incrby('q', 3), 3);
  assert.equal(await s.incrby('q', 2), 5);
  assert.equal(await s.getNumber('q'), 5);
  const keys = Array.from({ length: 450 }, (_, i) => 'k' + i);
  for (const k of keys.slice(0, 3)) await s.set(k, k);
  assert.equal((await s.mget(keys)).filter(Boolean).length, 3);
  await s.del('a');
  assert.equal(await s.get('a'), null);
}

test('Upstash store works against a mock REST server (batching, JSON, counters)', async () => {
  const srv = await startMockRedis('T');
  try {
    const s = new RedisStore(srv.url, 'T');
    await exercise(s);
    assert.ok(srv.log.every((c) => c[1] === undefined || String(c[1]).startsWith('rpel:')), 'all keys are inside the rpel: namespace');
    assert.ok(srv.log.filter((c) => c[0] === 'HSET').length >= 3, 'large writes are split into chunks');
  } finally { await srv.close(); }
});

test('a wrong Upstash token fails at once with a clear message (no long retry)', async () => {
  const srv = await startMockRedis('T');
  try {
    const s = new RedisStore(srv.url, 'WRONG');
    const t0 = Date.now();
    await assert.rejects(s.get('a'), /Upstash GET failed/);
    assert.ok(Date.now() - t0 < 1500);
  } finally { await srv.close(); }
});

test('local file store behaves the same and survives a restart', async () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'st-'));
  const file = path.join(dir, 'sub', 'store.json');
  const s = new FileStore(file);
  await exercise(s);
  const s2 = new FileStore(file);
  assert.equal(await s2.getNumber('q'), 5);
  assert.equal(Object.keys(await s2.hgetall('files')).length, 448);
});

test('createStore picks Upstash when both settings exist, the file otherwise', () => {
  assert.equal(createStore(loadConfig({ UPSTASH_REDIS_REST_URL: 'http://x', UPSTASH_REDIS_REST_TOKEN: 't' })).kind, 'upstash');
  assert.equal(createStore(loadConfig({ STATE_FILE: path.join(os.tmpdir(), 'zz.json') })).kind, 'file');
  assert.equal(createStore(loadConfig({ UPSTASH_REDIS_REST_URL: 'http://x' })).kind, 'file');
});
