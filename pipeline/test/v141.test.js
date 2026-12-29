// Version 1.4.1: every Drive folder id travels to the website (live/data.js, key "fid"), so Drive sync can link a folder created after the page was built.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { loadConfig } from '../lib/config.js';
import { FileStore } from '../lib/store.js';
import { Drive } from '../lib/drive.js';
import { discover } from '../lib/engine.js';
import { buildSnapshot, loadState } from '../lib/publish.js';

const silence = (fn) => async (...a) => { const o = console.log; console.log = () => {}; try { return await fn(...a); } finally { console.log = o; } };
const tmpStore = () => new FileStore(path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'fid-')), 's.json'));
const cfg = loadConfig({ GDRIVE_ROOT_FOLDER_ID: 'ROOT' });
const FOLDER = 'application/vnd.google-apps.folder';
const file = (id, name, p) => ({ id, name, path: p, mime: 'text/plain', size: 10, md5: 'm' + id, modified: '2026-01-01T00:00:00Z', shortcutOf: null });

test('the Drive listing returns the id of every folder it reached, empty ones and one that cannot be opened included', async () => {
  const kids = {
    ROOT: [{ id: 'A', name: 'RPEL DRHP - Final', mimeType: FOLDER }, { id: 'B', name: 'Empty new folder', mimeType: FOLDER }, { id: 'X', name: 'Locked', mimeType: FOLDER }],
    A: [{ id: 'A1', name: 'Drafts', mimeType: FOLDER }, { id: 'f1', name: 'a.txt', mimeType: 'text/plain', size: '5', md5Checksum: 'x' }],
    A1: [{ id: 'f2', name: 'b.txt', mimeType: 'text/plain', size: '5', md5Checksum: 'y' }],
    B: [],
  };
  const fetch = async (url) => {
    const u = String(url);
    if (u.includes('/token')) return new Response(JSON.stringify({ access_token: 't', expires_in: 3600 }), { status: 200 });
    const id = /'([^']+)' in parents/.exec(decodeURIComponent(/q=([^&]+)/.exec(u)[1]))[1];
    if (id === 'X') return new Response('{"error":{"message":"File not found"}}', { status: 404 });
    return new Response(JSON.stringify({ files: kids[id] || [] }), { status: 200 });
  };
  const c = loadConfig({ GOOGLE_CLIENT_ID: 'i', GOOGLE_CLIENT_SECRET: 's', GOOGLE_REFRESH_TOKEN: 'r', GOOGLE_API_BASE: 'http://drive.test', GOOGLE_TOKEN_URL: 'http://drive.test/token' });
  const w = await new Drive(c, fetch).walk('ROOT');
  assert.deepEqual(w.folderIds, { 'RPEL DRHP - Final': 'A', 'RPEL DRHP - Final/Drafts': 'A1', 'Empty new folder': 'B', Locked: 'X' });
  assert.equal(w.incomplete.length, 1);
});

test('discovery saves the folder ids; a partial listing keeps the ids saved earlier, a complete one replaces them', async () => {
  const store = tmpStore();
  const files = [file('f1', 'a.txt', 'New')];
  await silence(discover)({ cfg, store, drive: { walk: async () => ({ files, folders: 2, incomplete: [], folderIds: { New: 'N1', Old: 'O1' } }) } });
  assert.deepEqual(await store.get('folderids'), { New: 'N1', Old: 'O1' });
  // one folder could not be opened this time: Old is not in the listing but its id is kept
  await silence(discover)({ cfg, store, drive: { walk: async () => ({ files, folders: 1, incomplete: ['Old: Drive 404'], folderIds: { New: 'N1', Fresh: 'F1' } }) } });
  assert.deepEqual(await store.get('folderids'), { New: 'N1', Old: 'O1', Fresh: 'F1' });
  // a complete listing: folders that are gone are dropped
  await silence(discover)({ cfg, store, drive: { walk: async () => ({ files, folders: 1, incomplete: [], folderIds: { New: 'N1' } }) } });
  assert.deepEqual(await store.get('folderids'), { New: 'N1' });
  // a listing from an older Drive object (no folderIds) leaves what was saved
  await silence(discover)({ cfg, store, drive: { walk: async () => ({ files, folders: 1, incomplete: [] }) } });
  assert.deepEqual(await store.get('folderids'), { New: 'N1' });
});

test('the data file carries the folder ids, sorted by path, and loadState reads them from the store', async () => {
  const snap = buildSnapshot({ files: { f1: { id: 'f1', name: 'a.pdf', path: 'RPEL DRHP - Final', status: 'done', kind: 'pdf', modified: '2026-11-09T10:00:00Z' } }, folderIds: { 'RPEL IPO Data Room': 'D', 'RPEL DRHP - Final': 'A' }, now: 1 });
  assert.deepEqual(Object.keys(snap.fid), ['RPEL DRHP - Final', 'RPEL IPO Data Room']);
  assert.equal(snap.fid['RPEL DRHP - Final'], 'A');
  const none = buildSnapshot({ now: 1 });
  assert.deepEqual(none.fid, {});
  const store = tmpStore();
  await store.set('folderids', { Capital: 'C1' });
  assert.deepEqual((await loadState(store)).folderIds, { Capital: 'C1' });
  assert.notEqual(snap.h, buildSnapshot({ files: { f1: { id: 'f1', name: 'a.pdf', path: 'RPEL DRHP - Final', status: 'done', kind: 'pdf', modified: '2026-11-09T10:00:00Z' } }, folderIds: { 'RPEL DRHP - Final': 'Z' }, now: 1 }).h, 'a changed folder id changes the data file');
});
