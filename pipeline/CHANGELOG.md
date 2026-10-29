# Changelog (data room reader)

## 1.2.6 - 29 Oct 2026

Found in the result of the first OCR run (run 11: 95 files and 350 pages read, 458 figures confirmed). The inbox showed 189 figures parked as "the number is not inside the quote", up from 41. Only the changed files are in this update; extract it over the project root (version 1.2.5 must already be there).

* **Numbers written with international grouping are one number.** The audited statements of 2019 to 2024 print 284,008,500 where the Indian form is 28,40,08,500. The number check cut the first into 284,008 and 500, so a correct figure of 28.40085 crore was "not inside its quote" and was parked. Measured on the 189 parked items: 137 of them were correct figures parked for this reason (about 105 of them scanned pages whose quote OCR had found, and 44 figures that had been stored before version 1.2.4 re-checked them). Both ways of grouping now give one number. A piece of a number is still not a number: 284,008 is not 284,008,500, and a really wrong figure is still caught (an other income of Rs 10 against 12,338,687, a sanctioned limit of 1.8 crore against Rs 18,00,00,000).
* **One-time repair, from the saved results (no Gemini call, no new reading).** At the next run the saved figures are checked again: figures parked for that reason that now pass are confirmed, and the stored figures are rebuilt. A figure that was confirmed only through a piece of an international number is parked. The run log shows "Checked saved figures again for numbers written like 284,008,500 (version 1.2.6)" with the counts. About 137 figures are expected to be confirmed; the exact count is in that line.
* Tests: 181.

## 1.2.5 - 29 Oct 2026

Only the changed files are in this update; extract it over the project root (version 1.2.4 must already be there). The 313 figures that came from scanned pages were all waiting in the inbox because a scan has no text to check a quote against; this update reads those pages with free OCR. It also makes the schedule less dependent on when GitHub starts a run.

* **Free OCR check for scanned pages.** At the end of every run (and alone with the new `ocr` command), the pages next to every unchecked item are turned into pictures and read with tesseract (free, on the GitHub machine, no Gemini call). The quote is looked for in that text: a word with one wrong letter still counts, but every number of the quote must be on the page, whole. Confirmed items are stored like any other (marked *confirmed by OCR*); the rest stay in the inbox with a clearer reason (*quote not found in the text read from the page*, or *page could not be read by OCR*). Each file is checked once, up to 25 minutes per run, and carries on at the next run. The two programs are installed by the job the first time they are needed. Settings: `OCR_CHECK=off`, `OCR_MINUTES`, `OCR_DPI`. The `ocr` command is also in the *Run workflow* list, so it can be run at once without waiting for Google's quota.
* **Quotes: a number must be a number of the page.** Found while testing: the loose match (most words of the quote, or the pieces around "...") and the table-row match could accept a quote with a misread last digit when those digits happened to end another number on the page ("25,10,67,201" against a page with 25,10,67,200 and 17,02,45,201). Every number of the quote must now be a whole number of the page in these matches too. Only new readings are affected; nothing already stored is changed by this.
* **Ten schedule slots instead of four.** The observed delays of scheduled runs were 3h44, 4h59, 5h52 and 6h51, and they changed from day to day. Six early slots (10:47, 11:17, 11:47, 12:17, 12:47, 13:17 IST) were added in front of the 13:47 one, so that a slot GitHub starts 3 to 4 hours late still lands in the afternoon on the fresh quota day. A slot that starts too early, or finds the calls used, stops by itself in about 30 seconds (about 1 billed minute).
* `doctor` reports whether the OCR programs are there. Tests: 178.

## 1.2.4 - 28 Oct 2026

Result of the first full day of reading (725 of 1,950 files, 867 items in the inbox). Only the changed files are in this update; extract it over the project root (version 1.2.3 must already be there).

* **A wrong figure can no longer be "confirmed" by a piece of a number.** The check that a figure is inside its quote used to split a grouped number into pieces, so "50" taken out of 50,00,000 confirmed a share capital of 50 crore in a quote about 5 crore. Grouped numbers (1,23,45,678 and 12,345,678) are now one number. Once, at the next run, every saved figure is checked again from the saved results (no Gemini call): the ones that only passed through such a piece go to the inbox, and the stored figures are rebuilt.
* **Quotes that are only a number are now found.** A quote shorter than 8 characters could never be found, so every Excel cell quote ("9529109", "1387926") ended in the inbox, and so did any table cell written differently on the page (4,50,00,000 against 45000000). A number-only quote is now found when the page holds the same number, in any writing (at least four digits).
* **Table rows with their cells in another order are found.** A figure quoted as "RAHUL GUPTA | 02585172 | Director | 3150000" is confirmed when every word and number of the quote is on the page, close together. Only for figures (not notes or records), and only for quotes with at least four different words or numbers, two of them numbers.
* **XBRL percentages.** A share printed as a fraction ("0.7 Pure") is stored as 70 percent, as the other forms print it.
* **Files with a .pdf name that are not PDFs** (a Word file, a picture, a web page, plain text) are read as what they are. When a file really cannot be read, the message now says its size and first bytes. The one file that failed in the first day (a Hearing Notice of 31 Oct 2023) is put back in the queue.
* **One-time re-queue.** Files that have figures parked because their quote was not found, and whose quote has a shape the new checks can find, are read again (about 40 files, about one call each).

## 1.2.3 - 28 Oct 2026

Result of a full read-through of every module by two independent reviewers and a random-failure stress test, done before the 13:47 run. This update contains everything since version 1.2.0, so one extract covers 1.2.1, 1.2.2 and 1.2.3.

* **Saved results can no longer be wiped by a moved archive.** A ZIP or RAR that was only moved to another folder (same content) used to have the files inside it marked as removed, and their saved results deleted for good. It now keeps them.
* **Nothing is withdrawn from an incomplete listing.** If a folder cannot be opened (deleted, unshared, a shortcut without access) the rest of the Drive is still listed and the run goes on; before, one such folder stopped the whole listing, twice a day. If any folder failed, or the list is a fifth or more smaller than what is known, no file is treated as removed that time (a warning is printed). A listing that fails altogether no longer stops the queue either (a sign-in problem still does).
* **Saving no longer drops figures.** The "needs saving" marks are cleared before the write and put back if it fails, so a file that finishes while a save is in progress is never left out. Figures are saved before the file status, a failed save keeps its work for the next try, and one failed save no longer stops all workers.
* **Spreadsheets.** A sheet that declares a huge range (A1:XFD1048576) but holds a few cells is now read over its real cells only. Before, such a file could keep the run busy for hours without saving anything.
* **Entity names.** "Rays O&M Experts Pvt Ltd (subsidiary of Rays Power Experts Limited)" and similar are filed under the subsidiary, not under RPEL; the name that comes first wins.
* **Inbox.** Capacity 5,000 (was 3,000); when full, ordinary items are dropped first and disagreements between sources, unreadable files and part-read files are kept.
* **inbox.csv / file-register.csv.** Text from documents that starts with = + - or @ is written as plain text (Excel would treat it as a formula). Plain numbers are unchanged.
* **Settings.** A mistyped GitHub variable ("ten", 0, a negative number) now falls back to the built-in value instead of switching a limit off; a very long "retry after" from Google is treated like the daily limit (the run stops) instead of sleeping for hours; PDF page windows always move forward.
* Tests: 156.

## 1.2.2 - 28 Oct 2026

Found by comparing Google AI Studio's rate-limit panel (12 calls and 348K input tokens in the busiest minute, against limits of 15 and 250K) with our own limiter. Google did not refuse anything (the file register shows no rate-limit failures), but we were running closer to the edge than we meant to. Replace the files listed in the update.

* **Token estimate corrected.** A PDF page was counted as 258 tokens, which is the old Gemini 2 figure. Google's media-resolution guide gives 560 tokens per page for Gemini 3 models, so every PDF was counted at less than half its real size and the 200K guard let through up to about 350K in a busy minute. Now 560 per page.
* **The limiter learns from every answer.** After each call the real input size (from Google's answer) is compared with our estimate. If we were too low, later estimates are raised at once (up to 4 times); if we were too high, the correction comes down slowly, and never below the starting figure. Calls that are still running are counted at the corrected size.
* **Safer defaults.** Share of Google's token limit we may use: 70% (175,000 a minute, was 80%). New calls started per minute: 9 (was 10). Files in progress at once: 3 (was 4). Google appears to count a call when it finishes, not when it starts, so calls still running at a minute's edge add up: with 10 starts and 4 running, up to 14 can land in one minute (the real run showed 13). With 9 and 3 the most that can land is 12. A full day of 450 calls now takes about 65 to 75 minutes instead of 50; the time limit of the job is 175 minutes. Changeable with `GEMINI_RPM_TARGET`, `GEMINI_TPM_USE` and `INGEST_CONCURRENCY` (a GitHub variable that is set overrides the new defaults).
* **"Too many requests" from Google now stops everyone.** Before, only the worker that got the answer waited; the other workers kept sending and could be turned away too, using up their tries and the day's calls. Now all workers wait (at least the time Google names, and 20 seconds times the try number), and the rest of the run goes 25% slower with a 15% smaller token budget each time it happens (never more than 3 times slower or half the budget).
* **Pace check in the run summary.** One new line says how many calls were started and how many tokens were used in the busiest 60 seconds (as we counted them), how far the estimate had to be corrected, and whether the run had to slow down. This is the number to compare with AI Studio.
* Tests: 143 (all 136 earlier ones kept; 5 new for the limiter and 2 for the run; the summary line is also checked in the existing run test). A simulation of 450 calls with the old and new settings (real size 560 tokens a page) gave a busiest minute of 265K to 280K tokens before and 165K to 171K after.

## 1.2.1 - 28 Oct 2026

Found by reading the first v1.2 file register and inbox (434 files read, 1,211 items in the inbox). Replace the files listed in the update; nothing else changes.

* **Figure check fixed.** 484 inbox items said "the number is not inside the quote". Most were wrong: 456 were shareholder rows from depository files, where a quote such as `1201770100895458,90000,NAME` was read as one huge number because of the commas. The check now (1) reads every number in a comma separated row, (2) accepts money written in another unit in the quote (the figure is 12.05 crore and the quote says Rs. 12,05,00,000), and (3) accepts a total of two or three amounts that are all in the quote (for example long-term plus short-term borrowings). A number that is not there, or a total that does not add up, is still parked. On the real inbox 472 of the 484 items now pass; the other 12 are genuine mismatches and stay in the inbox.
* **Shortened quotes.** A quote that Gemini shortened with "..." or an ellipsis character is now found when every piece is on the page in the same order (one piece at least 8 characters long). Used when a file is read.
* **One-time re-check (no Gemini calls for the first part).** The first run of 1.2.1 looks at every saved result once: figures parked for "number not inside the quote" are checked again with the new rules and confirmed where they pass (and still have to add up with their neighbours, such as profit before tax, tax and profit after tax); the stored figures and the inbox are then rebuilt from the saved results. After that, PDFs that are MCA e-forms or XBRL filings (document type "roc form", or MGT, AOC, SH-7, PAS-3, SPICe, CHG, XBRL or .OCT in the name) and still have a figure parked because its quote was not found, are put back in the queue (still in the first pass), because version 1.2 can read their hidden data layer. Their old figures stay until the new reading replaces them. Stored in the key `migrated` (`recheck1`); it happens once. If it stops half way, the next run completes it.
* **PDFs with only an edit/copy lock.** The two ITR computation PDFs failed with "PDF is password-protected", but they open without a password: they only carry an edit/copy/print lock (the "owner" password), which is very common for tax software and bank PDFs. The PDF library used for page counting refuses every encrypted file, so any lock was reported as a password. Now such a file is opened with pdfjs (which opens it like any viewer) and sent to Gemini as text with page markers; the quotes are checked against that text. A PDF that really asks for a password to open still fails with the same message, before any Gemini call is made (it costs nothing). A locked scan without a text layer fails with its own message. One-time re-queue (`migrated.locked1`): files that failed with "PDF is password-protected" are put back in the queue once.
* **Rebuild.** The `rebuild` command now keeps the "file too long, only part was read" items in the inbox (they were dropped before).
* Tests: 136 (all 125 earlier ones kept); new fixtures: three small locked PDFs in `test/fixtures` (40-bit and 256-bit owner lock, and one with a real password).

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
