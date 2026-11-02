#!/usr/bin/env node
// Command line entry. Usage:
//   node bin/ingest.js doctor         checks every connection (uses at most 5 Gemini calls)
//   node bin/ingest.js ocr            only the free scanned-page check (no Gemini calls, no Drive listing)
//   node bin/ingest.js discover       lists the Drive folder and queues new/changed files (no Gemini)
//   node bin/ingest.js run            discover + process the queue until today's cap (default)
//   node bin/ingest.js status         shows where things stand
//   node bin/ingest.js retry          puts failed files back in the queue
//   node bin/ingest.js rebuild        re-applies saved results with the current rules (no Gemini)
//   node bin/ingest.js decisions      checks decisions.csv (the figures signed off by a person) against the stored figures (no Gemini)
//   node bin/ingest.js manifest       writes the file register, the inbox list, the reference list and the notices timeline (CSV, open in Excel) from the saved state (no Gemini)
//   node bin/ingest.js publish        writes the data file the website reads (live/data.js) from the saved state (no Drive, no Gemini); --out FILE, --force
// Options: --limit N (max files this run)  --only REGEX (only matching paths)  --no-discover  --out FILE (register)  --inbox-out FILE (inbox list)
//          --reference-out FILE (supporting papers)  --notices-out FILE (deadlines that have passed, as a timeline)
import fs from 'node:fs';
import { PDFDocument, StandardFonts } from 'pdf-lib';
import { loadConfig } from '../lib/config.js';
import { createStore } from '../lib/store.js';
import { Limiter } from '../lib/limiter.js';
import { Drive } from '../lib/drive.js';
import { Gemini, GeminiError, parseJsonAnswer } from '../lib/gemini.js';
import { discover, runQueue, retryFailed, rebuild, batchOf, FatalError } from '../lib/engine.js';
import { buildRows, toCsv, progressLines } from '../lib/manifest.js';
import { INBOX_COLUMNS, inboxRows, inboxBreakdown, inboxCountByFile, splitInbox, REFERENCE_COLUMNS, referenceRows, NOTICE_COLUMNS, noticeRows } from '../lib/inbox.js';
import { sleep, log, mask, pacificDate, nextPacificReset, istString } from '../lib/util.js';
import { ocrTools } from '../lib/ocr.js';
import { syncDecisions, compareDecisions } from '../lib/decisions.js';
import { publishLive } from '../lib/publish.js';

const args = process.argv.slice(2);
const cmd = args.find((a) => !a.startsWith('--')) || 'run';
const opt = (name) => { const i = args.indexOf(`--${name}`); return i >= 0 ? args[i + 1] : undefined; };
const flag = (name) => args.includes(`--${name}`);

function stepSummary(lines) {
  if (process.env.GITHUB_STEP_SUMMARY) fs.appendFileSync(process.env.GITHUB_STEP_SUMMARY, lines.join('\n') + '\n');
}

function printSummary(s) {
  const lines = [
    `Calls today: ${s.callsToday} of ${s.dailyCap} (this run: ${s.callsThisRun})`,
    `Files: ${s.totals.done} done, ${s.totals.pending} waiting, ${s.totals.failed} failed, ${s.totals.skipped} skipped`,
    ...(s.baseline ? [
      `First pass (all files found on the first listing): ${s.baseline.done} of ${s.baseline.total} analysed, ${s.baseline.pending} waiting, ${s.baseline.failed} failed`,
      s.phase === 'baseline' ? 'Edited and newly added files wait until the first pass is finished' : 'First pass finished; edited and newly added files are now handled',
    ] : []),
    `Waiting work needs about ${s.pendingCalls} more calls, i.e. about ${s.daysLeft} more day(s) at ${s.dailyCap} a day`,
    ...(s.ocr && s.ocr.unavailable ? [`Scanned-page check could not run: ${s.ocr.unavailable}`] : []),
    ...(s.ocr && s.ocr.files ? [`Scanned-page check (free OCR): ${s.ocr.files} file(s) looked at, ${s.ocr.pages} page(s) read, ${s.ocr.confirmed} figure(s)/entries confirmed, ${s.ocr.noMatch + s.ocr.noText} not confirmed${s.ocr.filesLeft ? `; ${s.ocr.filesLeft} file(s) wait for the next run` : ''}`] : []),
    ...(s.repairs && s.repairs.length ? s.repairs.map((m) => `One-time check: ${m}`) : []),
    `Stored: ${s.factsStored} figures, ${s.recordsStored} register entries, ${s.notesStored ?? 0} notes, ${s.inbox} open items in the inbox${s.referenceItems || s.noticeItems ? ` (and ${s.referenceItems || 0} supporting paper(s) in reference.csv, ${s.noticeItems || 0} past deadline(s) in notices.csv)` : ''}`,
    ...(s.inboxByReason && s.inboxByReason.length ? ['Inbox by reason:', ...s.inboxByReason.map((x) => `  ${x.count} x ${x.label}`)] : []),
    ...(s.withdrawn ? [`Withdrawn because the file left Drive: ${s.withdrawn}`] : []),
    ...(s.pace ? [`Pace check (our own count): in the busiest 60 seconds ${s.pace.peakStarts} calls were started and about ${Math.round(s.pace.peakTokens / 1000)}K tokens were used (Google's free limit: 15 calls, 250K tokens). Token estimate correction: x${s.pace.scale}${s.pace.slowdowns ? `; slowed down ${s.pace.slowdowns} time(s) because Google said "too many requests"` : ''}`] : []),
    `Stopped because: ${s.stopReason}`,
    `Google's quota resets next at ${s.nextQuotaReset}`,
  ];
  if (s.partial.length) lines.push('Files read only in part (need your decision):', ...s.partial.map((x) => `  - ${x}`));
  if (s.failures.length) lines.push(`Files that failed (${s.failures.length} shown):`, ...s.failures.slice(0, 20).map((x) => `  - ${x}`));
  console.log('\n' + lines.join('\n'));
  stepSummary(['## Data room ingest', '', ...lines.map((l) => (l.startsWith('  ') ? l : `- ${l}`))]);
}

async function makeCtx() {
  const cfg = loadConfig();
  const store = createStore(cfg);
  const limiter = await new Limiter({ store, rpm: cfg.rpm, tpm: cfg.tpm, tpmUse: cfg.tpmUse, dailyCap: cfg.dailyCap }).init();
  // "only" is plain text unless it happens to be a valid pattern; either way it is matched against folder path + file name
  let only;
  if (opt('only')) {
    try { only = new RegExp(opt('only'), 'i'); } catch { only = new RegExp(opt('only').replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'); }
  }
  const n = parseInt(opt('limit'), 10);
  const limit = Number.isFinite(n) && n > 0 ? n : undefined;
  return { cfg, store, limiter, drive: new Drive(cfg), gemini: new Gemini(cfg), sleep, only, limit, onProgress: null };
}

async function tinyPdf() {
  const doc = await PDFDocument.create();
  const page = doc.addPage([300, 200]);
  const font = await doc.embedFont(StandardFonts.Helvetica);
  page.drawText('Invoice total: 1,234 rupees', { x: 20, y: 100, size: 14, font });
  return Buffer.from(await doc.save());
}

async function doctor(ctx) {
  const { cfg } = ctx;
  let bad = 0;
  const ok = (m) => console.log('  OK   ' + m);
  const no = (m) => { bad++; console.log('  FAIL ' + m); };
  console.log('Settings');
  console.log(`  model ${cfg.model} | style ${cfg.apiStyle} | thinking ${cfg.thinking || '(off)'}`);
  console.log(`  pace ${cfg.rpm}/min, ${Math.floor(cfg.tpm * cfg.tpmUse)} tokens/min, ${cfg.dailyCap}/day (Google allows ${cfg.rpd})`);
  console.log(`  Pacific date for the quota: ${pacificDate()} | next reset: ${istString(nextPacificReset())}`);
  console.log(`  keys: GEMINI ${mask(cfg.geminiKey)} | Google client ${mask(cfg.driveClientId)} | refresh token ${mask(cfg.driveRefreshToken)}`);
  console.log(`  store: ${ctx.store.kind}`);
  console.log('Store');
  try {
    await ctx.store.set('doctor', { ts: new Date().toISOString() });
    const v = await ctx.store.get('doctor');
    v && v.ts ? ok(`wrote and read back (${ctx.store.kind})`) : no('could not read back');
  } catch (e) { no(e.message); }
  console.log('Google Drive');
  try {
    const f = await ctx.drive.getFile(cfg.rootFolderId);
    const kids = await ctx.drive.listChildren(cfg.rootFolderId);
    ok(`folder "${f.name}" opened, ${kids.length} items at the top level`);
  } catch (e) { no(e.message); }
  console.log('Scanned pages (free OCR)');
  try {
    const t = await ocrTools({ install: false });
    console.log(t.ok ? '  OK   tesseract and pdftoppm are installed here'
      : `  info ${cfg.ocrInstall ? 'tesseract and poppler are installed by the job itself the first time a run needs them' : t.why}${cfg.ocr ? '' : ' (the check is switched off: OCR_CHECK=off)'}`);
  } catch (e) { console.log(`  info OCR programs could not be checked: ${e.message}`); }
  console.log('Gemini');
  const schema = { type: 'object', properties: { ok: { type: 'boolean' }, say: { type: 'string' } }, required: ['ok', 'say'], additionalProperties: false };
  const combos = [];
  for (const style of [cfg.apiStyle, cfg.apiStyle === 'interactions' ? 'generateContent' : 'interactions']) {
    combos.push({ apiStyle: style, thinking: cfg.thinking });
    if (cfg.thinking) combos.push({ apiStyle: style, thinking: '' });
  }
  let working = null;
  for (const o of combos) {
    try {
      const t = await ctx.limiter.acquire(500);
      const res = await ctx.gemini.generate({ system: 'Reply in JSON only.', userText: 'Return ok=true and say="ready".', parts: [], schema }, o);
      t.done(res.usage.total, res.usage.input);
      const j = parseJsonAnswer(res.text);
      if (j.ok === true) { working = o; ok(`text answer works with style=${o.apiStyle}, thinking=${o.thinking || '(off)'} (${res.usage.total} tokens)`); break; }
      no(`odd answer with style=${o.apiStyle}: ${res.text.slice(0, 80)}`);
    } catch (e) {
      no(`style=${o.apiStyle}, thinking=${o.thinking || '(off)'}: ${e instanceof GeminiError ? `[${e.kind}] ` : ''}${e.message.slice(0, 200)}`);
      if (e.kind === 'auth' || e.kind === 'rate_day') break;
    }
  }
  if (working) {
    try {
      const pdf = await tinyPdf();
      const t = await ctx.limiter.acquire(800);
      const s2 = { type: 'object', properties: { total: { type: 'number' } }, required: ['total'], additionalProperties: false };
      const res = await ctx.gemini.generate({ system: 'Reply in JSON only.', userText: 'Read the invoice total from the PDF.', parts: [{ type: 'document', mime: 'application/pdf', data: pdf }], schema: s2 }, working);
      t.done(res.usage.total);
      const j = parseJsonAnswer(res.text);
      j.total === 1234 ? ok('PDF input works (read 1,234 from a test PDF)') : no(`PDF test returned ${res.text.slice(0, 80)}`);
    } catch (e) { no(`PDF test: ${e.message.slice(0, 200)}`); }
    if (working.apiStyle !== cfg.apiStyle || working.thinking !== cfg.thinking) {
      console.log(`\n  Set these in GitHub (Settings > Secrets and variables > Actions > Variables):`);
      console.log(`    GEMINI_API_STYLE=${working.apiStyle}`);
      console.log(`    GEMINI_THINKING=${working.thinking || 'off'}`);
    }
  }
  const needsChange = working && (working.apiStyle !== cfg.apiStyle || working.thinking !== cfg.thinking);
  console.log(bad
    ? `\n${bad} problem(s) found. ${needsChange ? 'Gemini works with a different setting: set the variables listed above, then run doctor again.' : 'Fix the FAIL lines and run doctor again.'}`
    : '\nAll checks passed.');
  stepSummary(['## Doctor', '', bad ? `${bad} problem(s). See the log.` : 'All checks passed.']);
  return bad ? 1 : 0;
}

async function manifest(ctx) {
  const files = Object.values(await ctx.store.hgetall('files'));
  const out = opt('out') || 'file-register.csv';
  const all = (await ctx.store.get('inbox')) || [];
  const { open: inbox, reference, notices } = splitInbox(all);
  const rows = buildRows(files, { dailyCap: ctx.cfg.dailyCap, inboxByFile: inboxCountByFile(inbox) });
  fs.writeFileSync(out, toCsv(rows));
  const by = (k) => rows.reduce((m, r) => ((m[r[k]] = (m[r[k]] || 0) + 1), m), {});
  const lines = [`File register written to ${out}: ${rows.length} rows`, ...Object.entries(by('status')).map(([k, v]) => `  ${k}: ${v}`), 'Analysed per day:', ...progressLines(files).map((x) => `  ${x}`)];
  const inboxOut = opt('inbox-out');
  if (inboxOut) {
    fs.writeFileSync(inboxOut, toCsv(inboxRows(inbox), INBOX_COLUMNS));
    lines.push(`Inbox list written to ${inboxOut}: ${inbox.length} open items`, ...inboxBreakdown(inbox).slice(0, 12).map((x) => `  ${x.count} x ${x.label}`));
  }
  const refOut = opt('reference-out');
  if (refOut) {
    fs.writeFileSync(refOut, toCsv(referenceRows(reference), REFERENCE_COLUMNS));
    lines.push(`Reference list written to ${refOut}: ${reference.length} supporting paper(s) (not the kind of document expected; kept out of the inbox)`);
  }
  const noticeOut = opt('notices-out');
  if (noticeOut) {
    fs.writeFileSync(noticeOut, toCsv(noticeRows(notices), NOTICE_COLUMNS));
    lines.push(`Notices timeline written to ${noticeOut}: ${notices.length} deadline(s) that have already passed, earliest first`);
  }
  console.log(lines.join('\n'));
  stepSummary(['## File register', '', ...lines.map((l) => (l.startsWith('  ') ? l : `- ${l}`))]);
  return 0;
}

async function publishCmd(ctx) {
  const out = opt('out') || 'live/data.js';
  const r = await publishLive(ctx.store, out, { force: flag('force'), allowLocal: flag('allow-local') });
  const n = r.snap.n;
  const lines = [
    r.written ? `Website data written to ${out} (${r.reason}): ${n.figures} figures, ${n.notes} written details, ${n.registers} register entries, ${r.snap.prog.direct} files in the data room, ${r.snap.prog.doneDirect} read` : `Website data unchanged (${out} already holds this state).`,
    `Internal tab only: ${r.snap.internal.flags.length} flags, ${r.snap.internal.legal.length} legal and tax entries, ${r.snap.internal.notes.length} notes about disputes and tax.`,
  ];
  console.log(lines.join('\n'));
  stepSummary(['## Website data', '', ...lines.map((l) => `- ${l}`)]);
  return 0;
}

async function status(ctx) {
  const files = Object.values(await ctx.store.hgetall('files'));
  const by = (k) => files.reduce((m, r) => ((m[r[k]] = (m[r[k]] || 0) + 1), m), {});
  console.log('Files by status:', by('status'));
  const bl = files.filter((r) => batchOf(r) === 'baseline' && r.status !== 'gone' && r.status !== 'skipped');
  if (bl.length) console.log(`First pass: ${bl.filter((r) => r.status === 'done').length} of ${bl.length} analysed`);
  console.log('Pending by round:', files.filter((r) => r.status === 'pending').reduce((m, r) => ((m[batchOf(r)] = (m[batchOf(r)] || 0) + 1), m), {}));
  console.log('Pending by recipe:', files.filter((r) => r.status === 'pending').reduce((m, r) => ((m[r.recipe] = (m[r.recipe] || 0) + 1), m), {}));
  console.log(`Calls today (${ctx.limiter.day}): ${ctx.limiter.used} of ${ctx.cfg.dailyCap}`);
  const last = await ctx.store.get('lastrun');
  if (last) printSummary(last);
  const { open: inbox, reference, notices } = splitInbox((await ctx.store.get('inbox')) || []);
  if (inbox.length) console.log(`\nInbox: ${inbox.length} open items\n` + inboxBreakdown(inbox).slice(0, 12).map((x) => `  ${x.count} x ${x.label}`).join('\n'));
  if (reference.length || notices.length) console.log(`Kept out of the inbox: ${reference.length} supporting paper(s) (reference.csv), ${notices.length} deadline(s) already passed (notices.csv)`);
  const decided = Object.values((await ctx.store.get('facts')) || {}).filter((f) => f.via === 'decision').length;
  if (decided) console.log(`Signed-off figures in use (decisions.csv): ${decided}`);
  const failed = files.filter((r) => r.status === 'failed');
  if (failed.length) console.log('\nFailed:\n' + failed.slice(0, 30).map((r) => `  - ${r.path}/${r.name}: ${r.error}`).join('\n'));
  return 0;
}

async function decisionsCmd(ctx, read) {
  const nRej = read.decisions.filter((d) => d.rejected).length;
  console.log(`decisions.csv: ${read.missing ? 'file not found (no figures signed off)' : `${read.decisions.length - nRej} signed-off figure(s), ${nRej} rejected reading(s)`}`);
  for (const p of read.problems) console.log(`PROBLEM: ${p}`);
  const facts = (await ctx.store.get('facts')) || {};
  for (const r of compareDecisions(read.decisions, facts)) console.log(`  ${r.metric} | ${r.period} | ${r.entity} | ${r.scope} ${r.rejected ? 'REJECTED' : `= ${r.value} ${r.unit === 'INR_crore' ? 'crore' : r.unit}`}: ${r.state}`);
  return read.problems.length ? 1 : 0;
}

(async () => {
  const ctx = await makeCtx();
  // The signed-off figures are copied into the store first, so that every command (also the one-time checks inside "run") sees them.
  let read = null;
  if (['run', 'ocr', 'discover', 'rebuild', 'decisions', 'status'].includes(cmd)) {
    read = await syncDecisions(ctx.store);
    for (const p of read.problems) log(`WARNING: ${p}`);
    if (read.decisions.length) log(`decisions.csv: ${read.decisions.filter((d) => !d.rejected).length} signed-off figure(s), ${read.decisions.filter((d) => d.rejected).length} rejected reading(s)${read.changed ? ' (changed since the last run)' : ''}`);
  }
  if (cmd === 'decisions') return process.exit(await decisionsCmd(ctx, read));
  if (cmd === 'doctor') return process.exit(await doctor(ctx));
  if (cmd === 'status') return process.exit(await status(ctx));
  if (cmd === 'manifest') return process.exit(await manifest(ctx));
  if (cmd === 'publish') return process.exit(await publishCmd(ctx));
  if (cmd === 'retry') { console.log(`Re-queued ${await retryFailed(ctx.store)} file(s).`); return; }
  if (cmd === 'rebuild') { console.log(await rebuild(ctx.store)); return; }
  if (cmd === 'ocr') { // only the scanned-page check: no Drive listing, no Gemini calls
    printSummary(await runQueue({ ...ctx, ocrOnly: true }));
    return;
  }
  if (cmd === 'discover' || cmd === 'run') {
    if (!flag('no-discover')) {
      log('Listing the Drive folder...');
      let d = null;
      try {
        d = await discover(ctx);
      } catch (e) {
        // Sign-in problems stop the run (nothing could be downloaded either). A temporary listing problem does not: the files
        // already in the queue are still worked on.
        if (cmd === 'discover' || e.code === 'AUTH' || e.code === 'NO_CREDENTIALS') throw e;
        log(`WARNING: the Drive folder could not be listed (${String(e.message || e).slice(0, 200)}). Carrying on with the files already in the queue.`);
      }
      if (d) {
        log(`Drive: ${d.total} files in ${d.folders} folders | new ${d.added}, changed ${d.updated}, removed ${d.gone}, re-routed ${d.reset}`);
        if (d.baseline) log(`First listing: these ${d.total} files form the first pass. They are all analysed first; edits and new files wait until then.`);
      }
    }
    if (cmd === 'discover') return;
    if (!ctx.cfg.geminiKey) throw new Error('GEMINI_API_KEY is not set');
    const s = await runQueue(ctx);
    printSummary(s);
    return;
  }
  console.log('Unknown command. Use: doctor | discover | run | ocr | status | retry | rebuild | decisions | manifest | publish');
  process.exit(2);
})().catch((e) => {
  console.error('\nSTOPPED:', e.message);
  if (e instanceof FatalError && e.summary) printSummary(e.summary);
  stepSummary(['## Ingest stopped', '', String(e.message)]);
  process.exit(1);
});
