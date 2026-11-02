import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { makePdf, startMockDrive, startMockGemini, interactionReply } from './helpers.js';

const BIN = fileURLToPath(new URL('../bin/ingest.js', import.meta.url));
const FOLDER = 'application/vnd.google-apps.folder';

function cli(args, env) {
  return new Promise((resolve) => {
    const p = spawn(process.execPath, [BIN, ...args], { env: { PATH: process.env.PATH, DECISIONS_FILE: path.join(os.tmpdir(), 'cli-no-decisions.csv'), ...env } });
    let out = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (out += d));
    p.on('close', (code) => resolve({ code, out }));
  });
}

async function world(handler) {
  const nodes = [
    { id: 'ROOT', name: 'Data room', mime: FOLDER },
    { id: 'F', name: 'Capital Structure', parent: 'ROOT', mime: FOLDER },
    { id: 'a', name: 'a.txt', parent: 'F', mime: 'text/plain', data: Buffer.from('Share capital of Rs 10 crore is stated in this text file.'), modified: 'x' },
  ];
  const drive = await startMockDrive('ROOT', nodes);
  const gem = await startMockGemini(handler);
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'cli-'));
  const env = {
    GEMINI_API_KEY: 'AIzaSyTESTKEY1234567890', GEMINI_API_BASE: gem.url, GOOGLE_API_BASE: drive.url, GOOGLE_TOKEN_URL: drive.url + '/token',
    GOOGLE_CLIENT_ID: 'client-id-123456', GOOGLE_CLIENT_SECRET: 'secret', GOOGLE_REFRESH_TOKEN: 'RT', GDRIVE_ROOT_FOLDER_ID: 'ROOT',
    INGEST_STATE_FILE: path.join(dir, 'store.json'), GEMINI_RPM_TARGET: '600', GITHUB_STEP_SUMMARY: path.join(dir, 'summary.md'),
  };
  return { drive, gem, env, dir, close: async () => { await drive.close(); await gem.close(); } };
}

test('doctor passes when everything works, never prints a full key, and writes a summary', async () => {
  const w = await world(async (call) => {
    if (call.body.input.some((p) => p.type === 'document')) return interactionReply({ total: 1234 });
    return interactionReply({ ok: true, say: 'ready' });
  });
  try {
    const r = await cli(['doctor'], w.env);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /text answer works with style=interactions/);
    assert.match(r.out, /PDF input works/);
    assert.match(r.out, /All checks passed/);
    assert.ok(!r.out.includes('AIzaSyTESTKEY1234567890'), 'the key must never be printed');
    assert.match(fs.readFileSync(w.env.GITHUB_STEP_SUMMARY, 'utf8'), /All checks passed/);
    assert.equal(w.gem.calls.length, 2);
  } finally { await w.close(); }
});

test('doctor finds the working setting when Google refuses "thinking_level", and says what to set', async () => {
  const w = await world(async (call) => {
    if (call.body.generation_config && call.body.generation_config.thinking_level) return { status: 400, json: { error: { message: 'Unknown name "thinking_level"' } } };
    if (call.body.input && call.body.input.some((p) => p.type === 'document')) return interactionReply({ total: 1234 });
    return interactionReply({ ok: true, say: 'ready' });
  });
  try {
    const r = await cli(['doctor'], w.env);
    assert.equal(r.code, 1, r.out); // not ready until the setting is changed
    assert.match(r.out, /text answer works with style=interactions, thinking=\(off\)/);
    assert.match(r.out, /GEMINI_THINKING=off/);
    assert.match(r.out, /GEMINI_API_STYLE=interactions/);
    assert.match(r.out, /set the variables listed above/);
    // and with that setting the run works
    const ok = await cli(['doctor'], { ...w.env, GEMINI_THINKING: 'off' });
    assert.equal(ok.code, 0, ok.out);
  } finally { await w.close(); }
});

test('doctor reports a bad key plainly and exits with an error', async () => {
  const w = await world(async () => ({ status: 400, json: { error: { message: 'API key not valid. Please pass a valid API key.' } } }));
  try {
    const r = await cli(['doctor'], w.env);
    assert.equal(r.code, 1);
    assert.match(r.out, /FAIL .*\[auth\]/);
  } finally { await w.close(); }
});

test('doctor reports an expired Google token plainly', async () => {
  const w = await world(async () => interactionReply({ ok: true, say: 'ready' }));
  try {
    const r = await cli(['doctor'], { ...w.env, GOOGLE_REFRESH_TOKEN: 'EXPIRED' });
    assert.equal(r.code, 1);
    assert.match(r.out, /Google sign-in failed: Bad refresh token/);
  } finally { await w.close(); }
});

test('run: discovers, reads the file, prints the summary; status then shows it; a second run makes no calls', async () => {
  const w = await world(async () => interactionReply({
    doc: { type: 'other', matches_expected: true, title: 'x', date: null, parties: [], readable: true, note: null }, facts: [], records: [], flags: [],
  }));
  try {
    const r = await cli(['run'], w.env);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Calls today: 1 of 475/);
    assert.match(r.out, /Pace check \(our own count\): in the busiest 60 seconds 1 calls were started/);
    assert.match(r.out, /1 done, 0 waiting/);
    assert.match(r.out, /First listing: these 1 files form the first pass/);
    assert.match(r.out, /First pass \(all files found on the first listing\): 1 of 1 analysed, 0 waiting/);
    assert.match(r.out, /First pass finished; edited and newly added files are now handled/);
    const st = await cli(['status'], w.env);
    assert.equal(st.code, 0);
    assert.match(st.out, /done: 1/);
    assert.match(st.out, /First pass: 1 of 1 analysed/);
    const r2 = await cli(['run'], w.env);
    assert.match(r2.out, /this run: 0/);
    assert.equal(w.gem.calls.length, 1);
    const rb = await cli(['rebuild'], w.env);
    assert.equal(rb.code, 0);
    assert.match(rb.out, /files: 1/);
  } finally { await w.close(); }
});

test('run without a Gemini key stops with a clear sentence; an unknown command prints usage', async () => {
  const w = await world(async () => interactionReply({}));
  try {
    const r = await cli(['run'], { ...w.env, GEMINI_API_KEY: '' });
    assert.equal(r.code, 1);
    assert.match(r.out, /GEMINI_API_KEY is not set/);
    const u = await cli(['wat'], w.env);
    assert.equal(u.code, 2);
    assert.match(u.out, /Use: doctor \| discover/);
  } finally { await w.close(); }
});

test('manifest writes the file register as an Excel-friendly CSV, before and after the work, with no Gemini call', async () => {
  const w = await world(async () => interactionReply({
    doc: { type: 'other', matches_expected: true, title: 'x', date: null, parties: [], entity: 'Rays Power Experts Limited', period_covered: null, summary: 'A short statement of the share capital, with a comma.', readable: true, note: null },
    facts: [], records: [], notes: [], flags: [],
  }));
  const out = path.join(w.dir, 'register.csv');
  try {
    const d = await cli(['discover'], w.env);
    assert.equal(d.code, 0, d.out);
    let m = await cli(['manifest', '--out', out], w.env);
    assert.equal(m.code, 0, m.out);
    assert.match(m.out, /File register written to .*register\.csv: 1 rows/);
    let csv = fs.readFileSync(out, 'utf8');
    assert.equal(csv.charCodeAt(0), 0xfeff);
    assert.match(csv, /Capital Structure,a\.txt,/);
    assert.match(csv, /,Waiting,Day 1,/);
    assert.equal(w.gem.calls.length, 0);
    // restricting the run to a pattern that matches nothing makes no call; then a real run, then the register shows it
    const none = await cli(['run', '--no-discover', '--only', 'zzz-no-match'], w.env);
    assert.equal(none.code, 0, none.out);
    assert.equal(w.gem.calls.length, 0);
    const r = await cli(['run', '--limit', '1'], w.env);
    assert.equal(r.code, 0, r.out);
    m = await cli(['manifest', '--out', out], w.env);
    csv = fs.readFileSync(out, 'utf8');
    assert.match(csv, /,Analysis done,,\d{4}-\d{2}-\d{2} \d{2}:\d{2},/);
    assert.match(csv, /"A short statement of the share capital, with a comma\."/);
    assert.match(m.out, /Analysed per day:\n\s+\d{4}-\d{2}-\d{2}: 1 file\(s\) analysed/);
    assert.match(fs.readFileSync(w.env.GITHUB_STEP_SUMMARY, 'utf8'), /File register/);
  } finally { await w.close(); }
});

test('manifest also writes the inbox list (why each item is parked), and the run summary breaks the inbox down by reason', async () => {
  const w = await world(async () => interactionReply({
    doc: { type: 'other', matches_expected: true, title: 'x', date: null, parties: [], entity: 'Rays Power Experts Limited', period_covered: null, summary: 'Share capital statement.', readable: true, note: null },
    facts: [{ metric: 'paid_up_share_capital', scope: null, period: '2026-03-31', value: 10, unit: 'INR_crore', page: 1, quote: 'a line that is not in the file at all, honestly', confidence: 'high', entity: null }],
    records: [], notes: [], flags: [{ kind: 'deadline', text: 'Filing due on 30 November 2099', page: 1, quote: null }],
  }));
  const reg = path.join(w.dir, 'register.csv');
  const inb = path.join(w.dir, 'inbox.csv');
  try {
    const r = await cli(['run'], w.env);
    assert.equal(r.code, 0, r.out);
    assert.match(r.out, /Inbox by reason:\n\s+1 x Figure not confirmed: quote not found on the page/);
    const m = await cli(['manifest', '--out', reg, '--inbox-out', inb], w.env);
    assert.equal(m.code, 0, m.out);
    assert.match(m.out, /Inbox list written to .*inbox\.csv: 2 open items/);
    const csv = fs.readFileSync(inb, 'utf8');
    assert.equal(csv.charCodeAt(0), 0xfeff);
    assert.match(csv, /Why it is in the inbox,Figure,Period,Company/);
    assert.match(csv, /Figure not confirmed: quote not found on the page,paid_up_share_capital,2026-03-31,rpel/);
    assert.match(csv, /Flagged by Gemini: deadline/);
    assert.match(fs.readFileSync(reg, 'utf8'), /Items in inbox/);
    const st = await cli(['status'], w.env);
    assert.match(st.out, /Inbox: 2 open items/);
  } finally { await w.close(); }
});

test('version 1.2.9: manifest writes reference.csv (papers that are not what the folder expects) and notices.csv (deadlines that have passed); only future deadlines stay in the inbox', async () => {
  const w = await world(async (call) => {
    // the same file is read twice? no: one file, one answer with a past deadline, a future deadline and a document that is not what was expected
    return interactionReply({
      doc: { type: 'presentation', matches_expected: false, title: 'Product brochure', date: '2019-02-20', parties: [], entity: 'Rays Power Experts Limited', period_covered: null, summary: 'A brochure.', readable: true, note: 'A marketing brochure, not a financial paper' },
      facts: [], records: [],
      flags: [
        { kind: 'deadline', text: 'Reply to the notice by 05/03/2019', page: 1, quote: 'reply by 05/03/2019' },
        { kind: 'deadline', text: 'Hearing is fixed for 05/11/2099', page: 1, quote: 'hearing 05/11/2099' },
        { kind: 'red_flag', text: 'Penalty clause is open ended', page: 1, quote: 'penalty' },
      ],
    });
  });
  const reg = path.join(w.dir, 'register.csv'), inb = path.join(w.dir, 'inbox.csv'), ref = path.join(w.dir, 'reference.csv'), not = path.join(w.dir, 'notices.csv');
  try {
    const r = await cli(['run'], w.env);
    assert.equal(r.code, 0, r.out);
    const m = await cli(['manifest', '--out', reg, '--inbox-out', inb, '--reference-out', ref, '--notices-out', not], w.env);
    assert.equal(m.code, 0, m.out);
    assert.match(m.out, /Inbox list written to .*inbox\.csv: 2 open items/);
    assert.match(m.out, /Reference list written to .*reference\.csv: 1 /);
    assert.match(m.out, /Notices timeline written to .*notices\.csv: 1 /);
    const inbox = fs.readFileSync(inb, 'utf8');
    assert.match(inbox, /05\/11\/2099/, 'the future hearing stays open');
    assert.match(inbox, /Penalty clause is open ended/);
    assert.ok(!/05\/03\/2019/.test(inbox), 'the past deadline is not in the inbox');
    assert.ok(!/Product brochure|marketing brochure/.test(inbox), 'the reference paper is not in the inbox');
    const notices = fs.readFileSync(not, 'utf8');
    assert.equal(notices.charCodeAt(0), 0xfeff);
    assert.match(notices, /Date due,How the date was found/);
    assert.match(notices, /2019-03-05,date in the text,deadline,Reply to the notice by 05\/03\/2019/);
    const reference = fs.readFileSync(ref, 'utf8');
    assert.match(reference, /Document type \(as read\),Document date,Folder path,File name,What the file is/);
    assert.match(reference, /presentation,2019-02-20,Capital Structure,a\.txt/);
    const st = await cli(['status'], w.env);
    assert.match(st.out, /Inbox: 2 open items/);
    assert.match(st.out, /1 supporting paper\(s\) \(reference\.csv\)/);
    assert.match(st.out, /1 deadline\(s\) already passed \(notices\.csv\)/);
  } finally { await w.close(); }
});

test('ocr: runs only the scanned-page check (no Drive listing, no Gemini call) and says so; doctor reports the OCR programs without failing', async () => {
  const w = await world(async () => interactionReply({
    doc: { type: 'other', matches_expected: true, title: 'x', date: null, parties: [], readable: true, note: null }, facts: [], records: [], flags: [],
  }));
  try {
    const r = await cli(['run'], w.env);
    assert.equal(r.code, 0, r.out);
    assert.equal(w.gem.calls.length, 1);
    const o = await cli(['ocr'], w.env);
    assert.equal(o.code, 0, o.out);
    assert.match(o.out, /only the scanned-page check was run/);
    assert.equal(w.gem.calls.length, 1, 'no Gemini call');
    assert.ok(!/Listing the Drive folder/.test(o.out), 'no Drive listing');
    const d = await cli(['doctor'], w.env);
    assert.match(d.out, /Scanned pages \(free OCR\)/);
    assert.match(d.out, /tesseract/);
  } finally { await w.close(); }
});
