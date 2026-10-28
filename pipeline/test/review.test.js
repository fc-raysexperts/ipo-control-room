import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import * as XLSX from '@e965/xlsx';
import * as fflate from 'fflate';
import { loadConfig } from '../lib/config.js';
import { FileStore } from '../lib/store.js';
import { Drive } from '../lib/drive.js';
import { discover, saveResolver } from '../lib/engine.js';
import { cell } from '../lib/manifest.js';
import { canonEntity } from '../lib/validate.js';
import { extractText } from '../lib/convert.js';
import { Resolver } from '../lib/resolve.js';

const silence = (fn) => async (...a) => { const o = console.log; console.log = () => {}; try { return await fn(...a); } finally { console.log = o; } };
const tmpStore = () => new FileStore(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'rev-')), 's.json'));
const cfg = loadConfig({ GDRIVE_ROOT_FOLDER_ID: 'ROOT' });
const file = (id, name, p, extra = {}) => ({ id, name, path: p, mime: 'text/plain', size: 10, md5: 'm' + id, modified: '2026-01-01T00:00:00Z', shortcutOf: null, ...extra });
const rec = (id, name, p, extra = {}) => ({ id, name, path: p, mime: 'text/plain', size: 10, fp: 'm' + id, modified: '2026-01-01T00:00:00Z', kind: 'text', recipe: 'general', priority: 5, depth: 0, status: 'done', batch: 'baseline', tries: 0, calls: 1, ...extra });

test('a spreadsheet that declares a gigantic range but holds a few cells is read quickly', async () => {
  const ws = XLSX.utils.aoa_to_sheet([['Item', 'Amount'], ['Revenue', 1234.5]]);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Big');
  const small = XLSX.write(wb, { type: 'buffer', bookType: 'xlsx' });
  const parts = fflate.unzipSync(new Uint8Array(small));
  const name = Object.keys(parts).find((n) => /worksheets\/sheet1\.xml$/.test(n));
  const xml = fflate.strFromU8(parts[name]);
  assert.match(xml, /<dimension ref="[^"]+"/);
  parts[name] = fflate.strToU8(xml.replace(/<dimension ref="[^"]+"/, '<dimension ref="A1:XFD1048576"'));
  const buf = Buffer.from(fflate.zipSync(parts));
  const t0 = Date.now();
  const { text } = await extractText('excel', buf, cfg);
  assert.ok(Date.now() - t0 < 5000, `took ${Date.now() - t0} ms`);
  assert.match(text, /Revenue,1234.5/);
});

test('a subsidiary named next to its parent keeps its own name', () => {
  assert.equal(canonEntity('Rays O&M Experts Private Limited (subsidiary of Rays Power Experts Limited)'), 'Rays O&M Experts');
  assert.equal(canonEntity('RPE Energy Reserve Pvt Ltd, a wholly owned subsidiary of RPEL'), 'RPE Energy Reserve');
  assert.equal(canonEntity('RPE Technologies Private Limited (Subsidiary of RPEL)'), 'RPE Technologies');
  assert.equal(canonEntity('Rays Power Experts Limited'), 'RPEL');
  assert.equal(canonEntity('RPEL (Holding Company)'), 'RPEL');
  assert.equal(canonEntity('Rays O&M Experts Pvt Ltd and Rays Power Experts Ltd'), 'Rays O&M Experts');
});

test('csv cells that Excel would run as a formula are made plain text; numbers stay numbers', () => {
  assert.equal(cell('=HYPERLINK("http://x","y")'), '"\'=HYPERLINK(""http://x"",""y"")"');
  assert.equal(cell('+91 98765 43210'), "'+91 98765 43210");
  assert.equal(cell('-Rs 5 crore'), "'-Rs 5 crore");
  assert.equal(cell('@SUM(A1)'), "'@SUM(A1)");
  assert.equal(cell('-12.5'), '-12.5');
  assert.equal(cell('+3'), '+3');
  assert.equal(cell('1,234.56'), '"1,234.56"');
  assert.equal(cell('Revenue, FY26'), '"Revenue, FY26"');
  assert.equal(cell(null), '');
});

test('figures that become ready while a save is in progress are not lost', async () => {
  const r = new Resolver({ facts: {}, inbox: [], records: {}, notes: {} });
  r.facts.k1 = { v: 1 }; r.dirty.facts = true;
  const calls = [];
  const store = {
    async set(k, v) {
      calls.push([k, JSON.stringify(v)]);
      if (k === 'facts' && !r.facts.k2) { r.facts.k2 = { v: 2 }; r.dirty.facts = true; } // another worker finishes during the write
      await new Promise((res) => setImmediate(res));
    },
  };
  await saveResolver(store, r);
  assert.equal(r.dirty.facts, true, 'the new figure still needs saving');
  await saveResolver(store, r);
  assert.equal(r.dirty.facts, false);
  assert.match(calls.at(-1)[1], /k2/);
  // a failed write keeps the flag
  r.dirty.facts = true;
  await assert.rejects(() => saveResolver({ set: async () => { throw new Error('down'); } }, r));
  assert.equal(r.dirty.facts, true);
});

test('an archive that was only moved keeps what was read from inside it', async () => {
  const store = tmpStore();
  await store.hset('files', {
    z: rec('z', 'pack.zip', 'Old', { kind: 'zip', mime: 'application/zip', expanded: 1 }),
    c1: rec('c1', 'inner.txt', 'Old/pack.zip', { parent: 'z', inner: 'inner.txt', depth: 1 }),
  });
  const drive = { walk: async () => ({ files: [file('z', 'pack.zip', 'New', { mime: 'application/zip' })], folders: 1, incomplete: [] }) };
  const c = await silence(discover)({ cfg, store, drive });
  const files = await store.hgetall('files');
  assert.equal(files.z.path, 'New');
  assert.equal(files.z.status, 'done');
  assert.equal(files.c1.status, 'done', 'the file inside is still there');
  assert.equal(c.gone, 0);
});

test('a folder that cannot be opened, or a listing that suddenly shrinks, does not withdraw anything', async () => {
  const store = tmpStore();
  const all = {};
  for (let i = 0; i < 30; i++) all['f' + i] = rec('f' + i, `d${i}.txt`, 'Docs');
  await store.hset('files', all);
  const part = (n) => Array.from({ length: n }, (_, i) => file('f' + i, `d${i}.txt`, 'Docs'));
  // one folder could not be opened
  let c = await silence(discover)({ cfg, store, drive: { walk: async () => ({ files: part(20), folders: 1, incomplete: ['Docs/Locked: Drive 404'] }) } });
  assert.equal(c.gone, 0);
  assert.equal(c.incomplete, 1);
  // the listing is a third smaller with no error message
  c = await silence(discover)({ cfg, store, drive: { walk: async () => ({ files: part(20), folders: 1, incomplete: [] }) } });
  assert.equal(c.gone, 0);
  assert.equal((await store.hgetall('files')).f25.status, 'done');
  // a normal removal of two files is still noticed
  c = await silence(discover)({ cfg, store, drive: { walk: async () => ({ files: part(28), folders: 1, incomplete: [] }) } });
  assert.equal(c.gone, 2);
  assert.equal((await store.hgetall('files')).f29.status, 'gone');
});

test('Drive listing: one folder that fails is reported, the rest is still listed; the top folder failing stops everything', async () => {
  const kids = {
    ROOT: [{ id: 'good', name: 'Good', mimeType: 'application/vnd.google-apps.folder' }, { id: 'bad', name: 'Bad', mimeType: 'application/vnd.google-apps.folder' }, { id: 'a', name: 'a.txt', mimeType: 'text/plain', size: '5', md5Checksum: 'x' }],
    good: [{ id: 'b', name: 'b.txt', mimeType: 'text/plain', size: '5', md5Checksum: 'y' }],
  };
  const mkFetch = (rootFails) => async (url) => {
    const u = String(url);
    if (u.includes('/token')) return new Response(JSON.stringify({ access_token: 't', expires_in: 3600 }), { status: 200 });
    const q = decodeURIComponent(/q=([^&]+)/.exec(u)[1]);
    const id = /'([^']+)' in parents/.exec(q)[1];
    if (id === 'bad' || (rootFails && id === 'ROOT')) return new Response('{"error":{"message":"File not found"}}', { status: 404 });
    return new Response(JSON.stringify({ files: kids[id] || [] }), { status: 200 });
  };
  const c = loadConfig({ GOOGLE_CLIENT_ID: 'i', GOOGLE_CLIENT_SECRET: 's', GOOGLE_REFRESH_TOKEN: 'r', GOOGLE_API_BASE: 'http://drive.test', GOOGLE_TOKEN_URL: 'http://drive.test/token' });
  const w = await new Drive(c, mkFetch(false)).walk('ROOT');
  assert.deepEqual(w.files.map((f) => f.name).sort(), ['a.txt', 'b.txt']);
  assert.equal(w.incomplete.length, 1);
  assert.match(w.incomplete[0], /Bad/);
  await assert.rejects(() => new Drive(c, mkFetch(true)).walk('ROOT'), /Drive 404/);
});

test('the inbox keeps disagreements between sources when it is full', () => {
  const r = new Resolver({ facts: {}, inbox: [], records: {}, notes: {} });
  r._inbox({ kind: 'conflict', key: 'k', value: 1, source: { fileId: 'c', page: 1 } });
  for (let i = 0; i < 5100; i++) r._inbox({ kind: 'unverified_fact', key: 'k' + i, value: i, reason: 'quote_not_found', source: { fileId: 'f' + i, page: 1 } });
  assert.ok(r.inbox.length <= 5000);
  assert.ok(r.inbox.some((x) => x.kind === 'conflict'), 'the conflict is still there');
  assert.equal(r.inbox.length, r.inboxIds.size);
});
