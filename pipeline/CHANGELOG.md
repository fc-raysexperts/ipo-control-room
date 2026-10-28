# Changelog (data room reader)

## 1.2.0 - 27 Oct 2026

Found in the first real run (436 files read, 24 failed, 48 "done" with nothing in them). Replace the files listed in the update.

* **MCA e-forms are now readable.** Forms filed with the Registrar of Companies (MGT-7, AOC-4, Form 23AC, Schedule V, SH-7, PAS-3, MGT-14, CHG-1, SPICe MoA/AoA ...) are "XFA" PDFs: the pages only say "Please wait", and the real data sits in a hidden XML layer. That layer is now read (as `section / field: value` lines), together with the files attached inside the form (the XBRL financial statements of an AOC-4; text of attached PDFs; scanned attachments are named as not read). Quotes are checked against these lines like any other text.
* **Signed certified copies (`.OCT.pdf`).** These are not PDFs but a digitally signed envelope around a ZIP with the form; they used to fail with "No PDF header found". They are now opened and read the same way.
* **One-time re-queue.** The first time version 1.2 runs, files that failed with "No PDF header found" and files marked done with no figures, entries or notes and a "placeholder" summary are put back in the queue (still in the first pass). Stored in the key `migrated`; it happens once.
* **Inbox list.** `inbox.csv` is written with the file register (artifact `file-register`, 30 days): every parked item with the reason in plain words, figure, period, company, value, the page quote, folder and file. The run summary and `status` show the inbox counted by reason. The register has a new column *Items in inbox*.
* **Honest status.** A file that was read but had nothing readable inside shows *Analysis done (nothing readable inside)*.
* **Company names.** "Pvt. Ltd." and "Private Limited", and ALL CAPITALS and Title Case, are one spelling; the figure key ignores case, hyphens and full stops (the six group companies are unchanged).
* Tests: 125 (all earlier ones kept), new ones for e-form data, signed envelopes, attachments, XBRL lines, the re-queue, the inbox list and company names.

## 1.1.0 - 27 Oct 2026

Order of work, a readable file register, written content, company-aware figures, edits and removals. Replace the files listed in the update; nothing else changes.

* **First pass first.** The first listing of the Drive folder is stamped as the first pass and finished completely (in folder-priority order) before edited files ("edited later") and new files ("added later") are read.
* **File register.** `file-register.csv` after every run (also `manifest` command): all files in work order with *Waiting / Analysis done / Failed / Skipped / No longer in Drive*, planned day, analysed-on date, counts and summary. Attached to each run as a download; per-day progress is printed in the run summary.
* **Manual start.** The workflow's *Run workflow* form now has optional `limit` and `only` boxes and a `manifest` command. The `limit` option no longer overshoots when several files are picked up at once.
* **Written content.** Every file now also returns a summary and up to 12 *notes* (topic, text, page, exact quote). Stored in 16 shard keys `notes:0`..`notes:f`, deduplicated across files, marked verified or unverified.
* **Company-aware figures.** Each figure names its company; the figure key is now `metric|period|company|scope`. Group companies can no longer overwrite each other. New figures: cost of materials, employee benefit, other expenses, current assets and liabilities, long- and short-term borrowings, capital work in progress, the three cash-flow totals, order book value, installed capacity (MW).
* **Edits and removals.** When a file is read again, or disappears from Drive, everything it contributed is withdrawn first (the next best source takes over a figure; register entries and notes lose that source). A file that returns is read again.
* **Restated audited figures.** Two audited statements for the same company, period and scope that differ: the later-dated one wins; the earlier number is kept in history.
* Prompt rewritten (12 rules; notes, company and summary); the exact wording is in `lib/prompt.js`.
* Tests: all earlier tests kept (with the new figure key), plus tests for order of work, edits, removals, notes, company-aware keys, the audited date rule, the file register and the command line.

## 1.0.0 - 26 Oct 2026

First version. New files only; nothing in the dashboard changed.

* Reads the whole data room from Google Drive (root folder id in `GDRIVE_ROOT_FOLDER_ID`), one file per Gemini call, with the file's Drive path in every call.
* Runs on GitHub Actions every day (`.github/workflows/ingest.yml`), fully automatic; free tier only (10 calls/min, 200,000 tokens/min, 450 calls/day; the day count follows Google's Pacific-time quota day and is shared through the database).
* PDFs and images go in as they are (long PDFs in overlapping 100-page windows); Word, Excel, PowerPoint and RTF are read in code and sent as text; ZIP and RAR are opened and each inner file is read separately; Google Docs/Slides/Sheets are exported first; video and audio are skipped with a reason. No skip list (`SKIP_PATHS` is empty by default).
* Twelve question lists ("recipes") chosen from the folder path (`lib/routes.js`, `lib/recipes.js`): financials, debt, bank statements, corporate, litigation, accounts support, approvals, property, insurance, business, people, general. All 1,820 files in the current tree are routed.
* Answers are accepted only after code checks: exact quote found on the stated page, number inside the quote, units and periods valid, amounts converted to rupees crore by code, simple arithmetic cross-checks, personal identifiers removed. Failed checks wait in the inbox.
* Source order Zoho Books, audited accounts, other official papers, other live source, earlier-provided papers; the highest source is stored once, the rest are kept quietly as extra sources; equal-rank disagreements go to the inbox.
* Commands: `doctor`, `run`, `status`, `discover`, `retry`, `rebuild`.
* 90 automatic tests against pretend Drive, Gemini and Upstash servers.

Not yet connected: the dashboard endpoints that read `facts` and `inbox`, and the daily Zoho Books pull.
