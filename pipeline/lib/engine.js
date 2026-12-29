// The run loop: find files, queue them, and push each one through Gemini inside the free limits.
//   discover()  - lists the Drive folder (no Gemini), adds new/changed files to the queue
//   runQueue()  - takes pending files in order; one file (or one window of a long file) = one Gemini call
// Order of work: the "baseline" (every file found on the first listing) is finished completely first.
// Only after that do edited files ("update") and then brand-new files ("new") get their turn.
// Everything is saved as it goes, so a stopped run simply continues next time.
import { classify, prepare, expandArchive } from './convert.js';
import { route } from './routes.js';
import { RECIPES, METRICS, buildSchema } from './recipes.js';
import { SYSTEM, userText } from './prompt.js';
import { GeminiError, parseJsonAnswer } from './gemini.js';
import { DailyCapReached } from './limiter.js';
import { validateAnswer, mergeResults, valueInQuote, crossCheck, couldBeRelaxed, pageIndex, quoteFoundOnPage, foundVia, ocrQuoteFound, fixPeriod, garbageLayer } from './validate.js';
import { formLayerLines, layerSupports } from './formlayer.js';
import { pdfPageTexts, pdfPageCount, hasPdfHeader, unwrapSigned } from './pdf.js';
import { ocrTools, ocrPdfPages, ocrImage } from './ocr.js';
import { Resolver } from './resolve.js';
import { inboxBreakdown, splitInbox } from './inbox.js';
import { seedDecisions } from './decisions.js';
import { AppError, md5, log, nextPacificReset, istString } from './util.js';

export class FatalError extends Error {}

export function kindOf(name, mime) {
  if (mime === 'application/vnd.google-apps.document' || mime === 'application/vnd.google-apps.presentation') return 'pdf';
  if (mime === 'application/vnd.google-apps.spreadsheet') return 'excel';
  return classify(name, mime);
}

function initialStatus(rec, cfg) {
  const full = `${rec.path}/${rec.name}`;
  for (const s of cfg.skipPaths) {
    try { if (new RegExp(s, 'i').test(full)) return { status: 'skipped', reason: 'skip-list' }; } catch { /* bad pattern */ }
  }
  if (rec.kind === 'media') return { status: 'skipped', reason: `video/audio files are not read (${rec.mime || rec.name})` };
  if (rec.kind === 'unsupported') return { status: 'skipped', reason: `unsupported file type (${rec.mime || 'unknown'})` };
  return { status: 'pending', reason: null };
}

const BATCH_RANK = { baseline: 0, update: 1, new: 2 };
export const batchOf = (r) => r.batch || 'baseline'; // records written before batches existed count as baseline
const cmp = (a, b) => ((BATCH_RANK[batchOf(a)] ?? 1) - (BATCH_RANK[batchOf(b)] ?? 1)) || (a.priority - b.priority) || ((a.path + '/' + a.name) < (b.path + '/' + b.name) ? -1 : 1);
const clipText = (x, n) => { const t = String(x || '').replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

// ---------- discovery ----------
export async function discover(ctx) {
  const { cfg, store, drive } = ctx;
  const t0 = Date.now();
  const listing = await drive.walk(cfg.rootFolderId, { onProgress: ctx.onProgress });
  const existing = await store.hgetall('files');
  const baseline = await store.get('baseline'); // set once, after the very first listing
  const stamp = new Date().toISOString();
  const changed = {};
  const seen = new Set();
  const c = { total: listing.files.length, folders: listing.folders, added: 0, updated: 0, gone: 0, reset: 0, baseline: !baseline };
  for (const f of listing.files) {
    seen.add(f.id);
    const fp = f.md5 || `${f.modified}|${f.size}`;
    const { recipe, priority } = route(f.path, f.name);
    const kind = kindOf(f.name, f.mime);
    const old = existing[f.id];
    const base = { id: f.id, name: f.name, path: f.path, mime: f.mime, size: f.size, fp, modified: f.modified, kind, recipe, priority, depth: 0 };
    if (!old) {
      const rec = { ...base, batch: baseline ? 'new' : 'baseline', addedAt: stamp, tries: 0, calls: 0, ...initialStatus({ ...base }, cfg) };
      changed[f.id] = rec; c.added++;
    } else if (old.fp !== fp) {
      // an edited file that was already analysed goes to the "update" batch; one still waiting keeps its place
      const wasDone = old.status === 'done' || (old.status === 'gone' && old.prevStatus === 'done');
      const rec = { ...old, ...base, batch: wasDone ? 'update' : batchOf(old), changedAt: stamp, tries: 0, error: null, permanent: false, dropped: false, ...initialStatus({ ...base }, cfg) };
      changed[f.id] = rec; c.updated++;
    } else {
      const want = initialStatus({ ...base }, cfg);
      const moved = old.recipe !== recipe || old.priority !== priority || old.kind !== kind || old.path !== f.path || old.name !== f.name;
      let rec = old;
      if (moved) rec = { ...old, recipe, priority, kind, path: f.path, name: f.name };
      if (old.status === 'skipped' && want.status === 'pending') rec = { ...rec, status: 'pending', reason: null };
      else if (old.status === 'pending' && want.status === 'skipped') rec = { ...rec, ...want };
      else if (old.status === 'gone') {
        // The file is back unchanged. If its results were already withdrawn it has to be read again; otherwise it simply returns.
        if (old.dropped) rec = { ...rec, status: want.status, reason: want.reason, batch: 'update', changedAt: stamp, dropped: false, tries: 0, error: null };
        else rec = { ...rec, status: want.status === 'skipped' ? 'skipped' : (old.prevStatus && old.prevStatus !== 'gone' ? old.prevStatus : want.status), reason: want.reason, dropped: false };
      }
      if (rec !== old) { changed[f.id] = rec; c.reset++; }
    }
  }
  // Files that are missing from the listing are withdrawn (their figures are taken out) - but not when the listing looks
  // incomplete: a folder that could not be opened, or a list that suddenly shrank by a fifth or more (a sharing problem,
  // a folder moved out for a moment). Withdrawing deletes saved results and costs a whole day of calls to read them again.
  const known = Object.values(existing).filter((r) => !r.parent && r.status !== 'gone').length;
  const incomplete = listing.incomplete || [];
  const shrunk = known >= 20 && listing.files.length < known * 0.8;
  c.incomplete = incomplete.length;
  if (incomplete.length) log(`WARNING: ${incomplete.length} folder(s) could not be opened, so no file is treated as removed this time: ${incomplete.slice(0, 3).join('; ')}`);
  if (shrunk) log(`WARNING: the listing has ${listing.files.length} files but ${known} are known; no file is treated as removed this time (if files really were removed, the next listing will confirm it only when it is no longer this much smaller).`);
  if (!incomplete.length && !shrunk) {
    for (const [id, rec] of Object.entries(existing)) {
      if (!rec.parent && !seen.has(id) && rec.status !== 'gone') { changed[id] = { ...rec, status: 'gone', prevStatus: rec.status, dropped: false, goneAt: stamp }; c.gone++; }
    }
  }
  // children of archives whose archive changed or disappeared are re-created when the archive is opened again.
  // An archive that was only moved or re-routed (same content, still done) keeps its children.
  const reopened = new Set(Object.values(changed)
    .filter((r) => (r.kind === 'zip' || r.kind === 'rar') && !(existing[r.id] && existing[r.id].status === 'done' && r.status === 'done' && existing[r.id].fp === r.fp))
    .map((r) => r.id));
  for (const [id, rec] of Object.entries(existing)) {
    if (rec.parent && reopened.has(rec.parent) && rec.status !== 'gone') changed[id] = { ...rec, status: 'gone', prevStatus: rec.status, dropped: false, goneAt: stamp };
  }
  await store.hset('files', changed);
  // Every folder's Drive id by path (also folders that are still empty), so the website can link a folder created after its last build.
  // When some folder could not be opened this time, the ids saved earlier are kept for the folders below it.
  if (listing.folderIds && Object.keys(listing.folderIds).length) {
    const kept = incomplete.length ? ((await store.get('folderids')) || {}) : {};
    await store.set('folderids', { ...kept, ...listing.folderIds });
  }
  if (!baseline && listing.files.length) {
    const n = Object.values({ ...existing, ...changed }).filter((r) => batchOf(r) === 'baseline' && r.status !== 'gone').length;
    await store.set('baseline', { ts: stamp, total: n, listed: listing.files.length });
  }
  await store.set('lastdiscover', { ts: new Date().toISOString(), ...c, seconds: Math.round((Date.now() - t0) / 1000) });
  return c;
}

// ---------- resolver persistence ----------
// Notes are stored in 16 shards (by the first hex character of their id) so that no single saved value grows too large.
export const NOTE_SHARDS = '0123456789abcdef'.split('');
export async function loadResolver(store) {
  const [facts, inbox, types] = await Promise.all([store.get('facts'), store.get('inbox'), store.get('rec_types')]);
  const list = types || [];
  const recs = await store.mget(list.map((t) => `rec:${t}`));
  const records = {};
  list.forEach((t, i) => { records[t] = recs[i] || {}; });
  const shards = await store.mget(NOTE_SHARDS.map((c) => `notes:${c}`));
  const notes = Object.assign({}, ...shards.map((x) => x || {}));
  return new Resolver({ facts: facts || {}, inbox: inbox || [], records, notes });
}
export async function saveResolver(store, r) {
  // The "needs saving" flags are cleared before writing (the value is captured at that moment) and put back if the write fails,
  // so a file that finishes while a save is in progress is never left out of the next save.
  if (r.dirty.facts) {
    r.dirty.facts = false;
    try { await store.set('facts', r.facts); } catch (e) { r.dirty.facts = true; throw e; }
  }
  if (r.dirty.inbox) {
    r.dirty.inbox = false;
    try { await store.set('inbox', r.inbox); } catch (e) { r.dirty.inbox = true; throw e; }
  }
  if (r.dirty.records.size) {
    const types = [...r.dirty.records];
    r.dirty.records.clear();
    try {
      for (const t of types) await store.set(`rec:${t}`, r.records[t]);
      await store.set('rec_types', Object.keys(r.records));
    } catch (e) { types.forEach((t) => r.dirty.records.add(t)); throw e; }
  }
  if (r.dirty.notes.size) {
    const shards = [...r.dirty.notes];
    r.dirty.notes.clear();
    try {
      for (const c of shards) {
        const part = {};
        for (const [id, n] of Object.entries(r.notes)) if (id[0] === c) part[id] = n;
        await store.set(`notes:${c}`, part);
      }
    } catch (e) { shards.forEach((c) => r.dirty.notes.add(c)); throw e; }
  }
}

// ---------- one-time fix-ups ----------
// Version 1.2 can read MCA e-forms (their data sits in a hidden layer, and certified copies come in a signed envelope).
// Files that failed on them, or were marked "done" with nothing in them, are put back in the queue once.
const FORM_FAILED = /No PDF header found|PDF could not be read/i;
const FORM_EMPTY = /placeholder|please wait|unrendered|unreadable|adobe|viewer|xfa/i;
export function formFilesToRequeue(files) {
  return Object.values(files).filter((r) => r.kind === 'pdf' && (
    (r.status === 'failed' && FORM_FAILED.test(r.error || '')) ||
    (r.status === 'done' && r.counts && !r.counts.facts && !r.counts.records && !r.counts.notes && (r.readable === false || FORM_EMPTY.test(r.summary || '')))));
}
export async function requeueFormFiles(store, files) {
  const done = (await store.get('migrated')) || {};
  if (done.formdata1) return 0;
  const changed = {};
  for (const r of formFilesToRequeue(files)) {
    changed[r.id] = { ...r, status: 'pending', tries: 0, error: null, permanent: false, doneAt: null, calls: 0, counts: null, nWindows: undefined,
      docType: null, docDate: null, entity: null, title: null, summary: '', readable: undefined, partial: false,
      note: 'Put back in the queue to be read again from the form data layer (version 1.2)' };
  }
  if (Object.keys(changed).length) await store.hset('files', changed);
  Object.assign(files, changed);
  await store.set('migrated', { ...done, formdata1: new Date().toISOString(), formdata1Files: Object.keys(changed).length });
  return Object.keys(changed).length;
}

// Version 1.2.1 reads PDFs that only have an edit/copy lock (they open without a password). Before, every locked PDF failed with
// "PDF is password-protected". Those failures are put back in the queue once. A PDF that really needs a password fails again at once,
// before any Gemini call is made, so it costs nothing.
const LOCKED_FAILED = /password-protected/i;
export function lockedFilesToRequeue(files) {
  return Object.values(files).filter((r) => r.kind === 'pdf' && r.status === 'failed' && LOCKED_FAILED.test(r.error || ''));
}
export async function requeueLockedFiles(store, files) {
  const done = (await store.get('migrated')) || {};
  if (done.locked1) return 0;
  const changed = {};
  for (const r of lockedFilesToRequeue(files)) {
    changed[r.id] = { ...r, status: 'pending', tries: 0, error: null, permanent: false,
      note: 'Put back in the queue: PDFs that only have an edit/copy lock can be read now (version 1.2.1)' };
  }
  if (Object.keys(changed).length) await store.hset('files', changed);
  Object.assign(files, changed);
  await store.set('migrated', { ...((await store.get('migrated')) || {}), locked1: new Date().toISOString(), locked1Files: Object.keys(changed).length });
  return Object.keys(changed).length;
}

// Version 1.2.1 checks figures better (comma separated table cells, amounts written in another unit, totals of quoted amounts).
// Once: figures parked because "the number is not inside the quote" are checked again from the saved results (no Gemini call),
// the stored figures are rebuilt, and e-form / XBRL files that still have figures parked for a quote that could not be found
// are put back in the queue, because version 1.2 can read their hidden data layer.
const FORM_NAME = /xbrl|\bmgt[-\s]?\d|\baoc[-\s]?\d|\bsh[-\s]?7\b|\bpas[-\s]?[36]\b|spice|\bchg[-\s]?\d|\.oct\b/i;
const QUOTE_REASONS = new Set(['quote_not_found', 'no_text_layer']);
export async function recheckParked(store, files) {
  const done = (await store.get('migrated')) || {};
  if (done.recheck1) return { fixed: 0, files: 0, requeued: 0, skipped: true };
  const list = Object.values(files).filter((r) => r.status === 'done' && !(r.kind === 'zip' || r.kind === 'rar')).sort(cmp);
  let fixed = 0, touched = 0;
  const changed = {};
  const retry = !!done.recheck1Started; // an earlier attempt stopped half way: its saved results are already corrected, the stored figures may not be
  if (!retry) await store.set('migrated', { ...done, recheck1Started: new Date().toISOString() });
  for (let i = 0; i < list.length; i += 100) {
    const part = list.slice(i, i + 100);
    const res = await store.mget(part.map((r) => `res:${r.id}`));
    for (let j = 0; j < part.length; j++) {
      const x = res[j], rec = part[j];
      if (!x || !Array.isArray(x.facts)) continue;
      let n = 0;
      for (const f of x.facts) {
        if (f.status !== 'unverified' || f.reason !== 'value_not_in_quote' || typeof f.rawValue !== 'number') continue;
        const def = METRICS[f.metric];
        if (valueInQuote(f.rawValue, f.quote, def && def.kind === 'money' ? f.rawUnit : undefined)) { f.status = 'verified'; f.reason = null; n++; }
      }
      if (n) {
        crossCheck(x.facts); // a figure that is now confirmed still has to add up with its neighbours
        await store.set(`res:${x.id}`, x);
        fixed += n; touched++;
      }
      const isForm = rec.kind === 'pdf' && ((x.doc && x.doc.type === 'roc_form') || FORM_NAME.test(rec.name || ''));
      const parked = [...x.facts, ...(x.records || []), ...(x.notes || [])].some((it) => it.status === 'unverified' && QUOTE_REASONS.has(it.reason));
      if (isForm && parked) {
        changed[rec.id] = { ...rec, status: 'pending', tries: 0, error: null, permanent: false, doneAt: null, calls: 0, counts: null, nWindows: undefined,
          docType: null, docDate: null, entity: null, title: null, summary: '', readable: undefined, partial: false,
          note: 'Put back in the queue to check its quotes against the form data layer (version 1.2.1)' };
      }
    }
  }
  // Rebuild first (while every file is still "done"), then put the form files back. Their old figures stay until the new reading replaces them.
  if (fixed || retry) await rebuild(store);
  if (Object.keys(changed).length) await store.hset('files', changed);
  Object.assign(files, changed);
  await store.set('migrated', { ...((await store.get('migrated')) || {}), recheck1: new Date().toISOString(), recheck1Fixed: fixed, recheck1Files: touched, recheck1Requeued: Object.keys(changed).length });
  return { fixed, files: touched, requeued: Object.keys(changed).length };
}

// Version 1.2.4 checks quotes more carefully and more fairly:
//   - the pieces of a grouped number are no longer numbers of their own ("50" inside 50,00,000 used to confirm a figure of 50 crore);
//   - a quote that is only a number, or a table row with its cells in another order, can now be found on the page;
//   - a share printed as a fraction in an XBRL form ("0.7 Pure") is stored as a percent.
// Once, from the saved results (no Gemini call): figures that were confirmed only through a piece of a grouped number are parked again,
// figures that now pass are confirmed, and the stored figures are rebuilt. Files that have figures parked because their quote
// was not found, and whose quote has a shape the new checks can find, are put back in the queue (about one call each).
export async function recheckStrict(store, files) {
  const done = (await store.get('migrated')) || {};
  if (done.strict1) return { demoted: 0, promoted: 0, files: 0, requeued: 0, skipped: true };
  const retry = !!done.strict1Started; // an earlier attempt stopped half way: its saved results are already corrected, the stored figures may not be
  if (!retry) await store.set('migrated', { ...done, strict1Started: new Date().toISOString() });
  const list = Object.values(files).filter((r) => r.status === 'done' && !(r.kind === 'zip' || r.kind === 'rar')).sort(cmp);
  let demoted = 0, promoted = 0, touched = 0;
  const changed = {};
  for (let i = 0; i < list.length; i += 100) {
    const part = list.slice(i, i + 100);
    const res = await store.mget(part.map((r) => `res:${r.id}`));
    for (let j = 0; j < part.length; j++) {
      const x = res[j], rec = part[j];
      if (!x || !Array.isArray(x.facts)) continue;
      let n = 0;
      for (const f of x.facts) {
        const def = METRICS[f.metric];
        if (!def || typeof f.rawValue !== 'number') continue;
        const q = String(f.quote || '');
        const pure = def.kind === 'percent' && /\bpure\b/i.test(q);
        if (pure && f.value > 0 && f.value <= 1 && f.rawValue <= 1) { f.value = Math.round(f.rawValue * 100 * 1e6) / 1e6; n++; }
        const inQuote = valueInQuote(f.rawValue, q, def.kind === 'money' ? f.rawUnit : undefined) || (pure && valueInQuote(f.rawValue / 100, q));
        if (f.status === 'verified' && !inQuote && q.length < 290) { f.status = 'unverified'; f.reason = 'value_not_in_quote'; demoted++; n++; } // (a clipped quote may have lost the number: left alone)
        else if (f.status === 'unverified' && f.reason === 'value_not_in_quote' && inQuote) { f.status = 'verified'; f.reason = null; promoted++; n++; }
      }
      if (n) {
        crossCheck(x.facts);
        await store.set(`res:${x.id}`, x);
        touched++;
      }
      if (rec.kind !== 'image' && x.facts.some((f) => f.status === 'unverified' && f.reason === 'quote_not_found' && couldBeRelaxed(f.quote))) {
        changed[rec.id] = { ...rec, status: 'pending', tries: 0, error: null, permanent: false, doneAt: null, calls: 0, counts: null, nWindows: undefined,
          docType: null, docDate: null, entity: null, title: null, summary: '', readable: undefined, partial: false,
          note: 'Put back in the queue to check its figures again with the improved quote check (version 1.2.4)' };
      }
    }
  }
  // Files that failed only because they have a ".pdf" name but are not PDFs are read again (version 1.2.4 can read them as what they are).
  for (const r of Object.values(files)) {
    if (r.status === 'failed' && /not a readable PDF/.test(r.error || '')) {
      changed[r.id] = { ...r, status: 'pending', tries: 0, error: null, permanent: false, note: 'Put back in the queue: a file with a .pdf name that is not a PDF can be read now (version 1.2.4)' };
    }
  }
  // Rebuild first (while every file is still "done"), then put the files back. Their old figures stay until the new reading replaces them.
  if (demoted || promoted || retry) await rebuild(store);
  if (Object.keys(changed).length) await store.hset('files', changed);
  Object.assign(files, changed);
  await store.set('migrated', { ...((await store.get('migrated')) || {}), strict1: new Date().toISOString(), strict1Demoted: demoted, strict1Promoted: promoted, strict1Requeued: Object.keys(changed).length });
  return { demoted, promoted, files: touched, requeued: Object.keys(changed).length };
}

// Version 1.2.6 reads numbers printed with international grouping (284,008,500) as ONE number. Before, they were cut into 284,008 and 500,
// so a correct figure of 28.40085 crore was "not inside its quote" and was parked, in the checked scanned pages and also in
// figures that had been confirmed before (the check of version 1.2.4 parked 44 of those). Once, from the saved results (no Gemini call,
// no new reading): figures parked for that reason that now pass are confirmed again, and a figure that is confirmed only through a
// piece of an international number is parked. The stored figures are rebuilt.
export async function recheckGrouped(store, files, tag = 'group1') {
  const done = (await store.get('migrated')) || {};
  if (done[tag]) return { demoted: 0, promoted: 0, files: 0, skipped: true };
  const retry = !!done[`${tag}Started`]; // an earlier attempt stopped half way: its saved results are already corrected, the stored figures may not be
  if (!retry) await store.set('migrated', { ...done, [`${tag}Started`]: new Date().toISOString() });
  const list = Object.values(files).filter((r) => (r.status === 'done' || r.status === 'pending') && !(r.kind === 'zip' || r.kind === 'rar')).sort(cmp);
  let demoted = 0, promoted = 0, touched = 0;
  for (let i = 0; i < list.length; i += 100) {
    const part = list.slice(i, i + 100);
    const res = await store.mget(part.map((r) => `res:${r.id}`));
    for (let j = 0; j < part.length; j++) {
      const x = res[j];
      if (!x || !Array.isArray(x.facts)) continue;
      let n = 0;
      for (const f of x.facts) {
        const def = METRICS[f.metric];
        if (!def || typeof f.rawValue !== 'number') continue;
        const q = String(f.quote || '');
        const pure = def.kind === 'percent' && /\bpure\b/i.test(q);
        const inQuote = valueInQuote(f.rawValue, q, def.kind === 'money' ? f.rawUnit : undefined) || (pure && valueInQuote(f.rawValue / 100, q));
        if (f.status === 'verified' && !inQuote && q.length < 290) { f.status = 'unverified'; f.reason = 'value_not_in_quote'; demoted++; n++; } // (a clipped quote may have lost the number: left alone)
        else if (f.status === 'unverified' && f.reason === 'value_not_in_quote' && inQuote) { f.status = 'verified'; f.reason = null; promoted++; n++; }
      }
      if (n) {
        crossCheck(x.facts); // a figure that is confirmed again still has to add up with its neighbours
        await store.set(`res:${x.id}`, x);
        touched++;
      }
    }
  }
  if (demoted || promoted || retry) await rebuild(store);
  await store.set('migrated', { ...((await store.get('migrated')) || {}), [tag]: new Date().toISOString(), [`${tag}Demoted`]: demoted, [`${tag}Promoted`]: promoted, [`${tag}Files`]: touched });
  return { demoted, promoted, files: touched };
}

// Version 1.2.7, one time. (1) Puts the saved figures of files that wait to be read again back into the store (version 1.2.6 took them
// out by mistake). (2) Corrects the year of figures whose quote states the period (MCA e-forms). (3) Parks the figures still labelled
// with the year the old prompt used as its example ("FY2025-26") in documents dated before that year ended, and puts those files back
// in the queue, so that the improved prompt reads them again.
const COPIED_YEAR = 'FY2025-26';
const endedBeforeCopiedYear = (d) => {
  const m = /^(\d{4})(?:-(\d{2}))?/.exec(String(d || ''));
  if (!m) return false;
  const y = +m[1], mo = m[2] ? +m[2] : 0;
  return y < 2026 || (y === 2026 && mo >= 1 && mo <= 2); // a document dated March 2026 or later may really cover FY2025-26
};
export async function recheckPeriods(store, files) {
  const done = (await store.get('migrated')) || {};
  if (done.period1) return { fixed: 0, parked: 0, requeued: 0, restored: 0, files: 0, skipped: true };
  const retry = !!done.period1Started;
  if (!retry) await store.set('migrated', { ...done, period1Started: new Date().toISOString() });
  const list = Object.values(files).filter((r) => (r.status === 'done' || r.status === 'pending') && !(r.kind === 'zip' || r.kind === 'rar')).sort(cmp);
  let fixed = 0, parked = 0, touched = 0, waiting = 0;
  const changed = {};
  for (let i = 0; i < list.length; i += 100) {
    const part = list.slice(i, i + 100);
    const res = await store.mget(part.map((r) => `res:${r.id}`));
    for (let j = 0; j < part.length; j++) {
      const x = res[j], rec = part[j];
      if (!x || !Array.isArray(x.facts)) continue;
      if (rec.status === 'pending') waiting++;
      let n = 0, doubtful = 0;
      for (const f of x.facts) {
        const p = fixPeriod(f.period, f.quote);
        if (p !== f.period) {
          f.periodWas = f.period; f.period = p;
          f.key = [f.metric, p, ...String(f.key || '').split('|').slice(2)].join('|');
          fixed++; n++;
        }
        if (f.period === COPIED_YEAR && endedBeforeCopiedYear(x.doc && x.doc.date)) {
          doubtful++;
          if (f.status === 'verified') { f.status = 'unverified'; f.reason = 'period_doubtful'; parked++; n++; }
        }
      }
      if (n) { crossCheck(x.facts); await store.set(`res:${x.id}`, x); touched++; }
      if (doubtful && rec.status === 'done') {
        changed[rec.id] = { ...rec, status: 'pending', tries: 0, error: null, permanent: false, doneAt: null, calls: 0, counts: null, nWindows: undefined,
          docType: null, docDate: null, entity: null, title: null, summary: '', readable: undefined, partial: false,
          note: 'Put back in the queue: some figures carried a financial year that does not fit the document (version 1.2.7)' };
      }
    }
  }
  if (fixed || parked || waiting || retry) await rebuild(store); // also brings back the figures of files that wait to be read again
  // Two money figures of the same rank that differ by exactly 100 point to a unit the model could not write down before ("Amount in
  // hundreds"; found in the accounts PDF of FY2022-23, whose figures were stored 100 times too small). Both files are read again.
  const hundreds = new Set();
  try {
    const r = await loadResolver(store);
    for (const it of r.inbox) {
      if (it.kind !== 'conflict' || it.unit !== 'INR_crore' || !it.current || !it.source) continue;
      const a = Math.abs(it.value), b = Math.abs(it.current.value);
      if (!(a > 0 && b > 0) || Math.abs(Math.max(a, b) / Math.min(a, b) / 100 - 1) > 2e-3) continue;
      for (const id of [it.source.fileId, it.current.source && it.current.source.fileId]) if (id) hundreds.add(id);
    }
  } catch { /* the check is optional; the conflicts stay in the inbox */ }
  for (const id of hundreds) {
    const rec = files[id];
    if (!rec || rec.status !== 'done' || (rec.kind === 'zip' || rec.kind === 'rar')) continue;
    changed[id] = { ...rec, status: 'pending', tries: 0, error: null, permanent: false, doneAt: null, calls: 0, counts: null, nWindows: undefined,
      docType: null, docDate: null, entity: null, title: null, summary: '', readable: undefined, partial: false,
      note: 'Put back in the queue: its figures differ by exactly 100 from another source (a statement "in hundreds"), read again with the new unit (version 1.2.7)' };
  }
  if (Object.keys(changed).length) await store.hset('files', changed);
  Object.assign(files, changed);
  await store.set('migrated', { ...((await store.get('migrated')) || {}), period1: new Date().toISOString(), period1Fixed: fixed, period1Parked: parked, period1Requeued: Object.keys(changed).length, period1Restored: waiting });
  return { fixed, parked, requeued: Object.keys(changed).length, restored: waiting, files: touched };
}

// Version 1.2.9, one time, from the saved results (no Gemini call):
//   * a consolidated figure that was parked only because it did not "add up" is confirmed again (the add-up check now skips consolidated statements);
//   * a figure parked as "the number is not inside the quote" is checked again with the digit-box reader ("1 0 0 0 0" is 10000);
//   * every file that still has parked figures gets its scanned-page check again, because that check now also re-reads quotes on pages with
//     text, finds table rows with unit tags, reads pages whose text layer is junk by OCR and backs e-form figures with the form's data layer;
//   * the stored figures, flags and inbox are rebuilt (identity papers raise no flags, valuations of different properties stay apart).
export async function recheckRules(store, files) {
  const done = (await store.get('migrated')) || {};
  if (done.rules1) return { restored: 0, joined: 0, files: 0, again: 0, skipped: true };
  const retry = !!done.rules1Started; // an earlier attempt stopped half way: its saved results are already corrected, the stored figures may not be
  if (!retry) await store.set('migrated', { ...done, rules1Started: new Date().toISOString() });
  const list = Object.values(files).filter((r) => (r.status === 'done' || r.status === 'pending') && !(r.kind === 'zip' || r.kind === 'rar')).sort(cmp);
  let restored = 0, joined = 0, touched = 0;
  const changed = {};
  for (let i = 0; i < list.length; i += 100) {
    const part = list.slice(i, i + 100);
    const res = await store.mget(part.map((r) => `res:${r.id}`));
    for (let j = 0; j < part.length; j++) {
      const x = res[j], rec = part[j];
      if (!x || !Array.isArray(x.facts)) continue;
      let n = 0;
      for (const f of x.facts) {
        if (f.status !== 'unverified') continue;
        if (f.reason === 'arithmetic_mismatch' && /consolidat/i.test(String(f.scope || ''))) { f.status = 'verified'; f.reason = null; restored++; n++; continue; }
        if (f.reason === 'value_not_in_quote' && typeof f.rawValue === 'number') {
          const def = METRICS[f.metric];
          const pure = def && def.kind === 'percent' && /\bpure\b/i.test(String(f.quote || ''));
          if (valueInQuote(f.rawValue, f.quote, def && def.kind === 'money' ? f.rawUnit : undefined) || (pure && valueInQuote(f.rawValue / 100, f.quote))) { f.status = 'verified'; f.reason = null; joined++; n++; }
        }
      }
      if (n) { crossCheck(x.facts); await store.set(`res:${x.id}`, x); touched++; }
      const parked = [...x.facts, ...(x.records || []), ...(x.notes || [])].some((it) => it.status === 'unverified' && OCR_REASONS.has(it.reason));
      if (parked && rec.status === 'done' && (rec.kind === 'pdf' || rec.kind === 'image')) changed[rec.id] = { ...rec, ocrAt: null, ocrTries: 0 };
    }
  }
  await rebuild(store); // always: the flag rules and the property keys of 1.2.9 apply to the stored state, not only to new readings
  if (Object.keys(changed).length) await store.hset('files', changed);
  Object.assign(files, changed);
  await store.set('migrated', { ...((await store.get('migrated')) || {}), rules1: new Date().toISOString(), rules1Restored: restored, rules1Joined: joined, rules1Files: touched, rules1Again: Object.keys(changed).length });
  return { restored, joined, files: touched, again: Object.keys(changed).length };
}

// ---------- scanned pages: the free OCR check (version 1.2.5) ----------
// A figure read from a scanned page cannot be checked against a text layer (there is none), so it used to wait in the inbox.
// Now the page is read by OCR (tesseract, free, on the GitHub machine, no Gemini call) and the quote is looked for in that text.
// Found: the figure is confirmed (and marked as confirmed by OCR). Not found: it stays in the inbox, with a clearer reason.
// This runs at the end of every run, and alone with the "ocr" command. It works from the saved results (res:<id>), re-applies
// only the files it changed, and marks each finished file (ocrAt) so it is not read again; a file that is read by Gemini again
// loses that mark.
const OCR_REASONS = new Set(['no_text_layer', 'image_not_checkable', 'quote_not_found']);
const OCR_MAX_PAGES = 40;   // pages read by OCR per file and run (the rest follows at the next run)
const OCR_NO_TEXT = 30;     // fewer letters than this on a page that was read = nothing could be read there
const OCR_NOTE = /\s*\|?\s*Scanned-page check \(OCR\):[^|]*$/;

// file id -> 0 (has scanned pages for sure: no text layer / picture file) or 1 (only "quote not found": a page of a mixed file may be a scan)
export function ocrCandidateIds(resolver) {
  const ids = new Map();
  const add = (id, reason) => { if (id) ids.set(id, Math.min(ids.has(id) ? ids.get(id) : 1, reason === 'quote_not_found' ? 1 : 0)); };
  for (const it of resolver.inbox) if (it.kind === 'unverified_fact' && OCR_REASONS.has(it.reason) && it.source) add(it.source.fileId, it.reason);
  const viaSources = (x) => { if (x.status === 'unverified' && OCR_REASONS.has(x.reason)) for (const s of x.sources || []) add(s.fileId, x.reason); };
  for (const bucket of Object.values(resolver.records)) for (const r of Object.values(bucket)) viaSources(r);
  for (const n of Object.values(resolver.notes)) viaSources(n);
  return ids;
}

// Reads the pages one file needs, checks the quotes, and changes the saved result x. Returns the counts, or null when nothing was done.
async function ocrOneFile(rec, x, buf, o) {
  const items = [...(x.facts || []), ...(x.records || []), ...(x.notes || [])].filter((it) => it.status === 'unverified' && OCR_REASONS.has(it.reason));
  const r = { confirmed: 0, noMatch: 0, noText: 0, pages: 0, failed: 0, unread: 0 };
  if (!items.length) return { ...r, changed: false, complete: true };
  let n, layer, pdf = null;
  if (rec.kind === 'image') { n = 1; layer = () => ''; }
  else {
    pdf = buf;
    if (!hasPdfHeader(buf)) { const inner = unwrapSigned(buf); if (!inner.length) return { ...r, changed: false, complete: true }; pdf = inner[0].data; }
    let texts = null;
    try { texts = await pdfPageTexts(pdf); } catch { /* every page is then treated as a scan */ }
    n = texts ? texts.length : await pdfPageCount(pdf);
    layer = (p) => (texts && texts[p - 1]) || '';
  }
  // A page "has a text layer" when it has real text. A layer made by a poor OCR program (version 1.2.9: "Signmul't:, Of Wilnc,s") is junk, and
  // such a page is read by OCR like a scan.
  const layerOk = new Map();
  const hasLayer = (p) => {
    if (!layerOk.has(p)) { const t = layer(p); layerOk.set(p, t.replace(/\s/g, '').length >= 40 && !garbageLayer(t)); }
    return layerOk.get(p);
  };
  const near = (it) => {
    const p = Number.isInteger(it.page) && it.page >= 1 ? Math.min(it.page, n) : 1;
    return [p, p - 1, p + 1].filter((q) => q >= 1 && q <= n);
  };
  // Every parked item is looked at again: the page checks of version 1.2.9 find quotes the older checks missed (table rows with unit
  // tags), and the form's data layer can back a figure whose quote is not in the page text.
  const work = items;
  const need = [];
  for (const it of work) for (const p of near(it)) if (!hasLayer(p) && !need.includes(p)) need.push(p);
  const todo = need.slice(0, OCR_MAX_PAGES);
  let texts = new Map(), failed = [];
  if (todo.length) {
    if (rec.kind === 'image') {
      try { texts.set(1, await ocrImage(buf, { run: o.run })); } catch (e) { failed.push({ page: 1, error: String(e.message || e) }); }
    } else {
      const got = await ocrPdfPages(pdf, todo, { run: o.run, dpi: o.cfg.ocrDpi, deadline: o.deadline, now: o.now });
      texts = got.texts; failed = got.failed;
    }
  }
  r.pages = texts.size; r.failed = failed.length;
  for (const f of failed) texts.set(f.page, ''); // a page that could not be read counts as a page with nothing on it
  const idx = new Map();
  const index = (p, raw) => { if (!idx.has(p)) idx.set(p, pageIndex(raw)); return idx.get(p); };
  let changed = false;
  let layerLines; // the data layer of an e-form, read once and only when a figure needs it
  const dataLayer = async () => (layerLines ||= (rec.kind === 'pdf' && pdf ? await formLayerLines(pdf) : []));
  for (const it of work) {
    let found = null, sawOcr = false, sawOcrText = false, sawLayer = false, unread = false;
    for (const p of near(it)) {
      if (hasLayer(p)) {
        sawLayer = true;
        const via = !found && foundVia(index(p, layer(p)), it.quote);
        if (via) found = { page: p, ocr: false, via: via === 'row' ? 'row' : null };
      } else if (texts.has(p)) {
        sawOcr = true;
        const t = texts.get(p);
        if (t.replace(/\s/g, '').length >= OCR_NO_TEXT) sawOcrText = true;
        if (!found && ocrQuoteFound(index(`o${p}`, t), it.quote)) found = { page: p, ocr: true };
      } else unread = true;
    }
    // the quote is on another page than the one Gemini named (a page of a text document, not a scan)
    if (!found && !unread && it.reason === 'quote_not_found' && n <= 80) {
      for (let p = 1; p <= n && !found; p++) {
        if (near(it).includes(p) || !hasLayer(p)) continue;
        const via = foundVia(index(p, layer(p)), it.quote);
        if (via) found = { page: p, ocr: false, via: via === 'row' ? 'row' : null };
      }
    }
    // an e-form: the figure is backed by the form's own data layer
    if (!found && !unread && it.kind === 'fact' && (it.reason === 'quote_not_found' || it.reason === 'no_text_layer')) {
      const line = layerSupports(it, await dataLayer());
      if (line) found = { page: it.page, ocr: false, via: 'data layer', field: String(line).split(':')[0].slice(0, 80) };
    }
    if (found) {
      it.page = found.page; it.status = 'verified'; it.reason = null;
      if (found.ocr) it.via = 'ocr'; else if (found.via) it.via = found.via;
      if (found.field) it.layerField = found.field;
      if (it.kind === 'fact') {
        const def = METRICS[it.metric];
        const pure = def && def.kind === 'percent' && /\bpure\b/i.test(String(it.quote || ''));
        const inQuote = typeof it.rawValue !== 'number' || valueInQuote(it.rawValue, it.quote, def && def.kind === 'money' ? it.rawUnit : undefined) || (pure && valueInQuote(it.rawValue / 100, it.quote));
        if (!inQuote) { it.status = 'unverified'; it.reason = 'value_not_in_quote'; }
      }
      r.confirmed++; changed = true;
    } else if (unread) r.unread++; // some page next to it was not read yet (page limit or time): it stays as it was and is tried again
    else if (sawOcrText) { it.reason = 'ocr_no_match'; r.noMatch++; changed = true; }
    else if (sawOcr) { it.reason = 'ocr_no_text'; r.noText++; changed = true; }
    else if (sawLayer && it.reason !== 'quote_not_found') { it.reason = 'quote_not_found'; changed = true; } // the page has text of its own, and the quote is not in it
  }
  if (changed) crossCheck(x.facts || []);
  return { ...r, changed, complete: r.unread === 0 };
}

export async function ocrRecheck(o) {
  const { cfg, store, files, resolver, loadBytes, touch, flush } = o;
  const now = o.now || Date.now;
  const lg = o.log || (() => {});
  const out = { files: 0, confirmed: 0, noMatch: 0, noText: 0, pages: 0, pagesFailed: 0, filesLeft: 0, unavailable: null };
  if (!cfg.ocr) return out;
  const ids = ocrCandidateIds(resolver);
  const list = Object.values(files).filter((r) => ids.has(r.id) && r.status === 'done' && (r.kind === 'pdf' || r.kind === 'image') && !r.ocrAt && !r.dropped)
    .sort((a, b) => (ids.get(a.id) - ids.get(b.id)) || cmp(a, b)); // files that surely have scanned pages first
  if (!list.length) return out;
  const tools = await ocrTools({ run: o.run, install: cfg.ocrInstall, log: lg });
  if (!tools.ok) { out.unavailable = tools.why; out.filesLeft = list.length; lg(`WARNING: the scanned-page check could not run: ${tools.why}. ${list.length} file(s) with unchecked scanned figures wait for the next run.`); return out; }
  lg(`Scanned-page check (free OCR): ${list.length} file(s) have figures or entries from pages that cannot be checked against text.`);
  let sinceFlush = 0;
  for (const rec of list) {
    if (now() > o.deadline) { out.filesLeft++; continue; }
    const where = `${rec.path}/${rec.name}`;
    try {
      const x = await store.get(`res:${rec.id}`);
      let r = { confirmed: 0, noMatch: 0, noText: 0, pages: 0, failed: 0, changed: false, complete: true };
      if (x) {
        r = await ocrOneFile(rec, x, await loadBytes(rec), { cfg, run: o.run, deadline: o.deadline, now });
        if (r.changed) await store.set(`res:${rec.id}`, x);
        // the saved result is applied to the stored figures again (also when an earlier attempt stopped before it got that far)
        resolver.applyFile({ doc: x.doc, facts: x.facts, records: x.records, notes: x.notes || [], flags: x.flags }, { fileId: x.id, path: x.path, name: rec.name });
        if (x.partial) resolver._inbox({ kind: 'partial_file', value: x.note, reason: 'file too long to read fully in one pass', source: { fileId: x.id, path: x.path, name: rec.name } });
      }
      const text = r.confirmed || r.noMatch || r.noText
        ? `Scanned-page check (OCR): ${r.confirmed} confirmed${r.noMatch ? `, ${r.noMatch} not found on the page` : ''}${r.noText ? `, ${r.noText} on pages that could not be read` : ''}`
        : null;
      const base = String(rec.note || '').replace(OCR_NOTE, '');
      touch({ ...rec, ...(r.complete ? { ocrAt: new Date().toISOString() } : {}), ocrTries: 0, ...(text ? { note: [base, text].filter(Boolean).join(' | ') } : {}) });
      out.files++; out.confirmed += r.confirmed; out.noMatch += r.noMatch; out.noText += r.noText; out.pages += r.pages; out.pagesFailed += r.failed;
      if (!r.complete) out.filesLeft++;
      if (r.confirmed || r.noMatch || r.noText) lg(`ocr   ${where}: ${r.confirmed} confirmed, ${r.noMatch + r.noText} not confirmed (${r.pages} page(s) read${r.failed ? `, ${r.failed} could not be read` : ''})`);
    } catch (e) {
      const tries = (rec.ocrTries || 0) + 1;
      lg(`FAIL  ocr ${where}: ${String(e.message || e).slice(0, 160)}${tries >= 2 ? ' (given up)' : ''}`);
      touch({ ...rec, ocrTries: tries, ...(tries >= 2 ? { ocrAt: new Date().toISOString(), ocrError: String(e.message || e).slice(0, 160) } : {}) });
      out.pagesFailed++;
    }
    if (++sinceFlush >= 5) { sinceFlush = 0; try { await flush(); } catch (e) { lg(`WARNING: progress could not be saved just now (${String(e.message || e).slice(0, 160)}).`); } }
  }
  await flush();
  return out;
}

// ---------- the queue ----------
export async function runQueue(ctx) {
  const { cfg, store, drive, gemini, limiter } = ctx;
  const now = ctx.now || (() => Date.now());
  const sleep = ctx.sleep;
  const startedAt = now();
  const deadline = ctx.deadline ?? startedAt + cfg.runBudgetMinutes * 60000;
  const files = await store.hgetall('files');
  const repairs = []; // what the one-time checks did in this run: logged, and shown in the run summary
  const note = (m) => { log(m); repairs.push(m); };
  if (!ctx.resolver) {
    try {
      const rc = await recheckParked(store, files);
      if (rc.fixed || rc.requeued) note(`Checked parked figures again: ${rc.fixed} now confirmed (${rc.files} file(s)); ${rc.requeued} e-form file(s) put back in the queue.`);
    } catch (e) {
      log(`WARNING: the one-time re-check of parked figures failed (${String(e.message || e).slice(0, 200)}); it will be tried again at the next run.`);
    }
  }
  if (!ctx.resolver) {
    try {
      const sc = await recheckStrict(store, files);
      if (sc.demoted || sc.promoted || sc.requeued) note(`Checked saved figures with the improved quote check (version 1.2.4): ${sc.demoted} parked again, ${sc.promoted} now confirmed; ${sc.requeued} file(s) put back in the queue.`);
    } catch (e) {
      log(`WARNING: the one-time check of saved figures failed (${String(e.message || e).slice(0, 200)}); it will be tried again at the next run.`);
    }
  }
  if (!ctx.resolver) {
    try {
      const gc = await recheckGrouped(store, files);
      if (gc.demoted || gc.promoted) note(`Checked saved figures again for numbers written like 284,008,500 (version 1.2.6): ${gc.promoted} now confirmed, ${gc.demoted} parked (${gc.files} file(s)).`);
    } catch (e) {
      log(`WARNING: the one-time check of saved figures (version 1.2.6) failed (${String(e.message || e).slice(0, 200)}); it will be tried again at the next run.`);
    }
  }
  if (!ctx.resolver) {
    try {
      const g2 = await recheckGrouped(store, files, 'group2'); // same check again with the number reader of 1.2.7 (first group of three digits, 184,46,18,140)
      if (g2.demoted || g2.promoted) note(`Checked saved figures again for numbers written like 184,46,18,140 (version 1.2.7): ${g2.promoted} now confirmed, ${g2.demoted} parked (${g2.files} file(s)).`);
    } catch (e) {
      log(`WARNING: the one-time check of saved figures (version 1.2.7, numbers) failed (${String(e.message || e).slice(0, 200)}); it will be tried again at the next run.`);
    }
  }
  if (!ctx.resolver) {
    try {
      const pc = await recheckPeriods(store, files);
      if (pc.fixed || pc.parked || pc.requeued || pc.restored) note(`Checked saved figures for the financial year (version 1.2.7): ${pc.fixed} year(s) corrected from the document, ${pc.parked} figure(s) parked, ${pc.requeued} file(s) put back in the queue; the saved figures of ${pc.restored} file(s) waiting to be read again are back in the store.`);
    } catch (e) {
      log(`WARNING: the one-time check of saved figures (version 1.2.7) failed (${String(e.message || e).slice(0, 200)}); it will be tried again at the next run.`);
    }
  }
  if (!ctx.resolver) {
    try {
      const rl = await recheckRules(store, files);
      if (rl.restored || rl.joined || rl.again) note(`Applied the rules of version 1.2.9 to the saved results: ${rl.restored} consolidated figure(s) no longer parked for adding up, ${rl.joined} figure(s) confirmed with the digit-box reader; ${rl.again} file(s) with parked figures get the scanned-page check again.`);
    } catch (e) {
      log(`WARNING: the one-time check of saved figures (version 1.2.9) failed (${String(e.message || e).slice(0, 200)}); it will be tried again at the next run.`);
    }
  }
  const requeued = await requeueFormFiles(store, files);
  if (requeued) log(`Put ${requeued} MCA e-form file(s) back in the queue (they can be read now).`);
  const relocked = await requeueLockedFiles(store, files);
  if (relocked) log(`Put ${relocked} PDF(s) that only have an edit/copy lock back in the queue (they can be read now).`);
  const resolver = ctx.resolver || await loadResolver(store);
  try {
    const sd = seedDecisions(resolver, (await store.get('decisions')) || []);
    if (sd.set || sd.closed) {
      note(`Applied ${sd.set} signed-off figure(s) from decisions.csv${sd.closed ? `; ${sd.closed} inbox item(s) about them closed` : ''}.`);
      await saveResolver(store, resolver);
    }
  } catch (e) {
    log(`WARNING: the signed-off figures (decisions.csv) could not be applied (${String(e.message || e).slice(0, 200)}); they are tried again at the next run.`);
  }
  const dirty = {};
  const archiveCache = new Map();
  const stats = { done: 0, failed: 0, deferred: 0, expanded: 0, partial: [], failures: [], callsBefore: limiter.used, filesLimit: ctx.limit || Infinity, started: 0, dropped: 0 };
  let stopReason = null;
  let fatal = null;
  let consecutiveBad = 0;
  let successes = 0;
  let flushChain = Promise.resolve();

  // Files that disappeared from Drive: withdraw what they contributed, once. Children of an archive that is about to be
  // opened again wait until it has been opened, because some of them may simply be back.
  const dropGone = async () => {
    for (const r of Object.values(files)) {
      if (r.status !== 'gone' || r.dropped) continue;
      if (r.parent && files[r.parent] && files[r.parent].status === 'pending') continue;
      resolver.dropFile(r.id);
      await store.del(`res:${r.id}`);
      touch({ ...r, dropped: true });
      stats.dropped++;
    }
  };
  const queue = Object.values(files).filter((r) => r.status === 'pending' && (!ctx.only || ctx.only.test(`${r.path}/${r.name}`))).sort(cmp);
  const taken = new Set();
  const take = () => {
    for (const r of queue) if (!taken.has(r.id) && files[r.id].status === 'pending') { taken.add(r.id); return files[r.id]; }
    return null;
  };
  const touch = (rec) => { dirty[rec.id] = rec; files[rec.id] = rec; };
  const flush = () => {
    // The figures are saved first and the file status after them: if something fails in between, a file may be read again
    // (some calls wasted), but it can never be marked done without its figures.
    flushChain = flushChain.catch(() => {}).then(async () => {
      const snap = { ...dirty };
      for (const k of Object.keys(snap)) delete dirty[k];
      try {
        await saveResolver(store, resolver);
        if (Object.keys(snap).length) await store.hset('files', snap);
      } catch (e) {
        for (const [k, v] of Object.entries(snap)) if (!(k in dirty)) dirty[k] = v; // keep it for the next try
        throw e;
      }
    });
    return flushChain;
  };

  await dropGone();

  // ----- reading bytes (from Drive, or from inside an archive) -----
  async function loadBytes(rec) {
    if (!rec.parent) return (await drive.download(rec)).buf;
    const entries = await archiveEntries(files[rec.parent]);
    const buf = entries.get(rec.inner);
    if (!buf) throw new AppError('The file is no longer inside the archive', 'ARCHIVE');
    return buf;
  }
  function archiveEntries(arc) {
    if (!arc) return Promise.reject(new AppError('Archive record missing', 'ARCHIVE'));
    if (archiveCache.has(arc.id)) return archiveCache.get(arc.id);
    const p = (async () => {
      const buf = await loadBytes(arc);
      const list = await expandArchive(arc.kind, buf, cfg);
      return new Map(list.map((e) => [e.path, e.data]));
    })();
    archiveCache.set(arc.id, p);
    p.catch(() => archiveCache.delete(arc.id));
    if (archiveCache.size > 2) archiveCache.delete(archiveCache.keys().next().value);
    return p;
  }

  async function expandRecord(rec) {
    const entries = await archiveEntries(rec);
    const ids = new Set();
    for (const [p, data] of entries) {
      const innerName = p.split('/').pop();
      const dir = p.includes('/') ? '/' + p.split('/').slice(0, -1).join('/') : '';
      const id = `${rec.id}::${p}`;
      ids.add(id);
      const fp = md5(data);
      const old = files[id];
      if (old && old.fp === fp && old.status !== 'gone') continue;
      if (old && old.fp === fp && old.status === 'gone' && !old.dropped) { // the same file is still inside the archive
        touch({ ...old, status: old.prevStatus && old.prevStatus !== 'gone' ? old.prevStatus : 'pending', dropped: false });
        if (files[id].status === 'pending') queue.push(files[id]);
        continue;
      }
      const kind = classify(innerName, '');
      const childPath = `${rec.path}/${rec.name}${dir}`;
      const { recipe, priority } = route(childPath, innerName);
      const child = { id, name: innerName, path: childPath, mime: '', size: data.length, fp, kind, recipe, priority, batch: batchOf(rec), addedAt: new Date().toISOString(), tries: 0, calls: 0, parent: rec.id, inner: p, depth: (rec.depth || 0) + 1 };
      Object.assign(child, child.depth > cfg.archiveDepth ? { status: 'skipped', reason: 'archives nested too deeply' } : initialStatus(child, cfg));
      touch(child);
      if (child.status === 'pending') queue.push(child);
    }
    for (const r of Object.values(files)) if (r.parent === rec.id && !ids.has(r.id) && r.status !== 'gone') touch({ ...r, status: 'gone', prevStatus: r.status, dropped: false, goneAt: new Date().toISOString() });
    queue.sort(cmp);
    rec.status = 'done'; rec.expanded = entries.size; rec.doneAt = new Date().toISOString(); rec.error = null;
    stats.expanded++;
    await dropGone();
  }

  // ----- one Gemini call, with waiting and retrying -----
  async function callWindow(rec, prep, win, built, prior, schema) {
    const text = userText({ rec, prep, win, prior });
    let lastErr;
    for (let attempt = 1; attempt <= cfg.maxTries; attempt++) {
      const ticket = await limiter.acquire(win.tokens);
      rec.calls = (rec.calls || 0) + 1;
      try {
        const res = await gemini.generate({ system: SYSTEM, userText: text, parts: built.parts, schema });
        ticket.done(res.usage.total, res.usage.input);
        return parseJsonAnswer(res.text);
      } catch (e) {
        if (!(e instanceof GeminiError)) throw e;
        lastErr = e;
        if (e.kind === 'rate_day') { limiter.markExhausted(); throw new DailyCapReached(`Google says today's quota is used: ${e.message}`); }
        if (e.kind === 'rate_minute') {
          // Google says we are too fast: ALL workers wait (not just this one), and the rest of the run goes slower and lighter
          const pause = Math.max(e.retryAfterMs || 0, 20000 * attempt);
          // A per-minute limit never needs more than a minute or two. If Google asks for longer than 5 minutes it is really a
          // bigger (daily) limit: stop for today instead of letting every worker sleep until the job is cancelled.
          if (pause > 300000) { limiter.markExhausted(); throw new DailyCapReached(`Google asks us to wait ${Math.round(pause / 60000)} minutes: ${e.message}`); }
          limiter.backoff(pause);
          limiter.slowDown();
          continue;
        }
        if (e.kind === 'server' || e.kind === 'bad_json') { await sleep(5000 * attempt); continue; }
        throw e;
      }
    }
    throw lastErr;
  }

  async function processOne(rec) {
    if (rec.kind === 'zip' || rec.kind === 'rar') { await expandRecord(rec); return 'ok'; }
    const recipe = RECIPES[rec.recipe] || RECIPES.general;
    const schema = buildSchema(recipe);
    const buf = await loadBytes(rec);
    const prep = await prepare({ kind: rec.kind, buf, name: rec.name }, cfg);
    rec.pages = prep.pages; rec.nWindows = prep.windows.length;
    if (!limiter.tryReserve(prep.windows.length)) { rec.nWindows = prep.windows.length; return 'deferred'; }
    const before = rec.calls || 0;
    const results = [];
    let prior = null;
    try {
      const todo = [...prep.windows];
      while (todo.length) {
        const win = todo.shift();
        const built = await prep.build(win);
        if (built.split) { todo.unshift(...built.split); continue; }
        let parsed;
        try {
          parsed = await callWindow(rec, prep, win, built, prior, schema);
        } catch (e) {
          if (e instanceof GeminiError && e.kind === 'truncated') {
            const halves = prep.split(win);
            if (!halves) throw new GeminiError('Answer too long and the part cannot be split further', 'bad_request');
            todo.unshift(...halves);
            continue;
          }
          throw e;
        }
        const v = validateAnswer(parsed, { recipe, prep, win });
        if (!prior && v.doc.readable) prior = v.doc;
        results.push(v);
      }
    } finally {
      limiter.release(Math.max(0, prep.windows.length - ((rec.calls || 0) - before)));
    }
    const merged = results.length === 1 ? results[0] : mergeResults(results);
    const fileCtx = { fileId: rec.id, path: `${rec.path}/${rec.name}`, name: rec.name };
    const applied = resolver.applyFile(merged, fileCtx);
    await store.set(`res:${rec.id}`, {
      id: rec.id, path: fileCtx.path, recipe: rec.recipe, calls: (rec.calls || 0) - before, windows: prep.windows.length,
      partial: prep.partial, note: prep.note, doc: merged.doc, facts: merged.facts, records: merged.records, notes: merged.notes || [], flags: merged.flags,
      rejected: merged.rejected.length, ts: new Date().toISOString(),
    });
    rec.status = 'done'; rec.docType = merged.doc.type; rec.doneAt = new Date().toISOString(); rec.error = null;
    rec.partial = !!prep.partial; rec.note = prep.note || (prep.via ? `Read from the ${prep.via}` : null); rec.readable = merged.doc.readable; rec.applied = applied;
    rec.title = clipText(merged.doc.title, 160); rec.docDate = merged.doc.date || null; rec.entity = merged.doc.entity || null;
    rec.summary = clipText(merged.doc.summary, 450); rec.dropped = false;
    rec.ocrAt = null; rec.ocrTries = 0; rec.ocrError = null; // a new reading starts a new scanned-page check
    rec.counts = { facts: merged.facts.length, records: merged.records.length, notes: (merged.notes || []).length, flags: merged.flags.length };
    if (prep.partial) {
      stats.partial.push(`${fileCtx.path}: ${prep.note}`);
      resolver._inbox({ kind: 'partial_file', value: prep.note, reason: 'file too long to read fully in one pass', source: { fileId: rec.id, path: fileCtx.path, name: rec.name } });
    }
    return 'ok';
  }

  function fail(rec, e, permanent) {
    rec.error = String(e.message || e).slice(0, 300);
    rec.tries = (rec.tries || 0) + 1;
    if (permanent || rec.tries >= cfg.maxTries) {
      rec.status = 'failed'; rec.permanent = !!permanent;
      stats.failed++; stats.failures.push(`${rec.path}/${rec.name}: ${rec.error}`);
    }
  }

  async function worker() {
    for (;;) {
      if (stopReason) return;
      if (now() > deadline) { stopReason = 'time budget for this run used up'; return; }
      if (stats.started >= stats.filesLimit) return;
      await limiter.refresh();
      if (stats.started >= stats.filesLimit) return; // checked again after the wait: another worker may have taken the last slot
      if (limiter.remaining() <= 0) {
        // nothing more can start today; do not download the rest of the queue just to put it back
        if (limiter.exhausted || limiter.used >= cfg.dailyCap) stopReason = stopReason || `today's call limit is used (${limiter.used} of ${cfg.dailyCap})`;
        return;
      }
      const rec = take();
      if (!rec) return;
      if (rec.nWindows && rec.nWindows > limiter.remaining()) { stats.deferred++; continue; } // known to be too big for what is left today
      stats.started++;
      try {
        const out = await processOne(rec);
        if (out === 'deferred') { stats.deferred++; continue; }
        successes++; consecutiveBad = 0; stats.done++;
        log(`done  ${rec.recipe.padEnd(15)} ${rec.path}/${rec.name} (${rec.calls || 0} call${rec.calls === 1 ? '' : 's'})`);
      } catch (e) {
        if (e instanceof DailyCapReached) { stopReason = e.message; continue; }
        if (e instanceof AppError) { fail(rec, e, true); log(`FAIL  ${rec.path}/${rec.name}: ${e.message}`); }
        else if (e instanceof GeminiError) {
          if (e.kind === 'auth') { fatal = e; stopReason = `Gemini rejected the key: ${e.message}`; continue; }
          if (e.kind === 'bad_request' || e.kind === 'not_found') {
            consecutiveBad++;
            if (successes === 0 && consecutiveBad >= 3) { fatal = e; stopReason = `Gemini refuses our requests (${e.kind}): ${e.message}. Run "doctor".`; continue; }
            fail(rec, e, true);
          } else if (e.kind === 'blocked') fail(rec, e, true);
          else fail(rec, e, false);
          log(`FAIL  ${rec.path}/${rec.name}: [${e.kind}] ${e.message.slice(0, 160)}`);
        } else { fail(rec, e, false); log(`FAIL  ${rec.path}/${rec.name}: ${e.message}`); }
      }
      touch(rec);
      if (Object.keys(dirty).length >= 10) {
        try { await flush(); } catch (e) { log(`WARNING: progress could not be saved just now (${String(e.message || e).slice(0, 160)}); it will be tried again with the next batch.`); }
      }
    }
  }

  if (ctx.ocrOnly) stopReason = 'only the scanned-page check was run (no Gemini calls)';
  else await Promise.all(Array.from({ length: Math.max(1, ctx.concurrency || cfg.concurrency) }, () => worker()));
  for (const r of queue) if (taken.has(r.id) && files[r.id].status === 'pending' && files[r.id].nWindows) touch(files[r.id]);
  await flush();

  // Scanned pages: read by OCR, quotes looked for in that text. Uses no Gemini call, so it also runs on a day when the quota is used up.
  let ocr = null;
  if (!fatal) {
    try {
      ocr = await ocrRecheck({
        cfg, store, files, resolver, loadBytes, touch, flush, now, log, run: ctx.ocrRun,
        deadline: Math.min(now() + cfg.ocrMinutes * 60000, startedAt + 165 * 60000),
      });
      if (ocr.files || ocr.unavailable) log(ocr.unavailable
        ? `Scanned-page check: could not run (${ocr.unavailable}).`
        : `Scanned-page check: ${ocr.files} file(s) looked at, ${ocr.confirmed} figure(s)/entries confirmed, ${ocr.noMatch + ocr.noText} not confirmed${ocr.filesLeft ? `; ${ocr.filesLeft} file(s) wait for the next run` : ''}.`);
    } catch (e) {
      log(`WARNING: the scanned-page check stopped (${String(e.message || e).slice(0, 200)}); it will be tried again at the next run.`);
      try { await flush(); } catch { /* the next run saves it */ }
    }
  }

  const all = Object.values(files);
  const count = (s) => all.filter((r) => r.status === s).length;
  const pending = all.filter((r) => r.status === 'pending');
  const bl = all.filter((r) => batchOf(r) === 'baseline');
  const baselineInfo = {
    total: bl.filter((r) => r.status !== 'gone' && r.status !== 'skipped').length,
    done: bl.filter((r) => r.status === 'done').length,
    pending: bl.filter((r) => r.status === 'pending').length,
    failed: bl.filter((r) => r.status === 'failed').length,
    skipped: bl.filter((r) => r.status === 'skipped').length,
  };
  const phase = baselineInfo.pending > 0 ? 'baseline' : 'steady';
  const baseRec = await store.get('baseline');
  if (baseRec && !baseRec.doneAt && baselineInfo.pending === 0 && baselineInfo.done > 0) await store.set('baseline', { ...baseRec, doneAt: new Date().toISOString() });
  const pendingCalls = pending.reduce((a, r) => a + (r.nWindows || 1), 0);
  const split = splitInbox(resolver.inbox);
  const summary = {
    ts: new Date().toISOString(), stopReason: stopReason || (stats.deferred ? 'rest of the queue waits for tomorrow\'s quota' : 'queue finished'),
    callsThisRun: limiter.used - stats.callsBefore, callsToday: limiter.used, dailyCap: cfg.dailyCap,
    done: stats.done, failed: stats.failed, deferred: stats.deferred, archivesOpened: stats.expanded,
    totals: { done: count('done'), pending: pending.length, failed: count('failed'), skipped: count('skipped'), gone: count('gone') },
    baseline: baselineInfo, phase, withdrawn: stats.dropped,
    pendingByBatch: pending.reduce((m, r) => ((m[batchOf(r)] = (m[batchOf(r)] || 0) + 1), m), {}),
    pendingCalls, daysLeft: Math.ceil(pendingCalls / Math.max(1, cfg.dailyCap)),
    pace: limiter.stats ? { ...limiter.stats(), rpm: cfg.rpm, tokenBudget: limiter.tokenBudget } : null,
    factsStored: Object.keys(resolver.facts).length, inbox: split.open.length, inboxByReason: inboxBreakdown(split.open).slice(0, 12), referenceItems: split.reference.length, noticeItems: split.notices.length, notesStored: Object.keys(resolver.notes).length,
    recordsStored: Object.values(resolver.records).reduce((a, m) => a + Object.keys(m).length, 0),
    partial: stats.partial, failures: stats.failures.slice(0, 50), nextQuotaReset: istString(nextPacificReset(now())),
    ocr, repairs,
  };
  await store.set('lastrun', summary);
  if (fatal) throw Object.assign(new FatalError(stopReason), { summary });
  return summary;
}

export async function retryFailed(store) {
  const files = await store.hgetall('files');
  const changed = {};
  for (const r of Object.values(files)) if (r.status === 'failed' && !r.permanent) changed[r.id] = { ...r, status: 'pending', tries: 0, error: null };
  await store.hset('files', changed);
  return Object.keys(changed).length;
}

// Re-applies every saved result with the current rules, using no Gemini calls.
export async function rebuild(store) {
  const files = await store.hgetall('files');
  // A file that waits to be read again (edited in Drive, or put back in the queue by a check) keeps its old figures until the new
  // reading replaces them; only files that are gone have their figures taken out. (Version 1.2.6 left such files out by mistake.)
  const done = Object.values(files).filter((r) => (r.status === 'done' || r.status === 'pending' || r.status === 'failed') && !(r.kind === 'zip' || r.kind === 'rar')).sort(cmp);
  const resolver = new Resolver({});
  // Signed-off figures (decisions.csv, copied into the store by every command) go in first, so that no paper can dispute them.
  const decisions = (await store.get('decisions')) || [];
  seedDecisions(resolver, decisions);
  let n = 0;
  for (let i = 0; i < done.length; i += 100) {
    const part = done.slice(i, i + 100);
    const res = await store.mget(part.map((r) => `res:${r.id}`));
    res.forEach((x, j) => {
      if (!x) return;
      resolver.applyFile({ doc: x.doc, facts: x.facts, records: x.records, notes: x.notes || [], flags: x.flags }, { fileId: x.id, path: x.path, name: part[j].name });
      if (x.partial) resolver._inbox({ kind: 'partial_file', value: x.note, reason: 'file too long to read fully in one pass', source: { fileId: x.id, path: x.path, name: part[j].name } });
      n++;
    });
  }
  resolver.dirty.facts = resolver.dirty.inbox = true;
  Object.keys(resolver.records).forEach((t) => resolver.dirty.records.add(t));
  NOTE_SHARDS.forEach((c) => resolver.dirty.notes.add(c));
  await saveResolver(store, resolver);
  return { files: n, facts: Object.keys(resolver.facts).length, notes: Object.keys(resolver.notes).length, inbox: resolver.inbox.length, signedOff: decisions.filter((d) => !d.rejected).length };
}
