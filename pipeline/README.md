# Data room reader (pipeline)

This folder reads every file of the IPO data room in Google Drive, one file per Gemini call, and fills the database. It runs by itself every day on GitHub, inside the free limits. After the one-time setup below nobody needs to start anything.

The website (Vercel) ignores this folder (`.vercelignore`), but it does read the result: after every run the job saves `live/data.js` (see *The website data file* below) and Vercel redeploys the site with it.

## What happens each day

| When (IST) | What |
|---|---|
| 08:17, 09:27, 10:37, 11:47 | Morning slots, meant to be late. GitHub treats start times as best effort, and on 28-29 October it started the slots between 3.5 and 7 hours late. A slot that GitHub starts 2 to 5 hours late is a run after Google's reset, on the fresh quota day. A slot that GitHub does start on time, before the reset, works only on what is left of the previous quota day and stops by itself after about 30 seconds (about 1 billed minute) when that is used up. It does no harm. |
| 16:47 | The first slot that is always after Google's reset. GitHub starts the job. It lists the Drive folder (no Gemini), queues new or changed files, then sends files to Gemini one at a time, at most 11 new calls a minute (and at most 4 running at the same time), until 475 calls are used. At the end it checks the scanned pages with free OCR (see below). |
| 21:47 | Confirmation start of the same job. It uses only what is left of the same quota day. Only one run works at a time; when several slots arrive together, one runs, one waits, and the others show as *cancelled* on the Actions page, which is normal. Each run page shows, under *How this run was started*, when GitHub actually started it. |

Google's free quota day ends at midnight Pacific time (12:30 IST in summer, 13:30 IST in winter). The 16:47 slot is always after that, and the morning slots usually start late enough to be after it too, so every day starts with a fresh allowance.

About 2,000 files need roughly 2,000 to 2,400 calls (a few long PDFs take several calls each), so the first full read takes **about 5 days**. After that a normal day only reads files that are new or changed, and finishes in minutes.

## Order of work

1. **First pass.** The first time the Drive folder is listed, every file found at that moment is stamped as the *first pass* and the size of that list is remembered. The job works through the whole first pass, folder priority first (financials, debt, corporate records, litigation ... bulky supporting papers last), over as many days as it takes.
2. **Edited files.** A file that was already analysed and is then edited in Drive goes to the *edited later* round. It is read again only after the first pass is finished. When it is read again, everything it said before is withdrawn first, so no old figure or note of that file survives.
3. **Added files.** Files that appear in Drive after the first listing form the *added later* round, handled after the edited ones.
4. **Removed files.** A file that disappears from Drive is marked *No longer in Drive* and everything it contributed is withdrawn (a figure it supported is taken over by the next best source, or disappears). If it comes back, it is read again.

No decision is needed from you for any of this. The run summary says which round is being worked on and how many first-pass files are done.

## The file register

After every run the job writes `file-register.csv`: one row per file in the Drive folder (including files inside ZIP/RAR archives), in the exact order of work, with

* **Status** in plain words: *Waiting*, *Analysis done*, *Failed*, *Skipped*, *No longer in Drive* (and *Waiting (edited since last analysis)*);
* **Planned day (estimate)** for waiting files, **Analysed on (IST)** for finished ones;
* round, folder path, file name, type, size, how it was read, Gemini calls, document type, company named, document date, how many figures / register entries / notes were found, a short summary, and any error.

Next to it the job writes `inbox.csv`: every figure or file it could not settle by itself, with the reason in plain words (quote not found on the page, scanned page, two equal sources disagree, flagged by Gemini ...), the figure, period, company, value, the quote and the file. The register shows how many inbox items each file has.

Since version 1.2.9 the inbox only holds what still needs a decision. Two kinds of item are kept out of it, each in a file of its own:

* `reference.csv`: papers that are "not the kind of document the folder expects" (a brochure in the financial folder, a letter of another kind ...). They were read, their figures are stored, and nothing is wrong with them; they are listed with the folder, the file and what the file is.
* `notices.csv`: deadlines that have already passed, as a timeline, earliest first, with the date found (a date written in the text, or "within N days / weeks / months" counted from the date in the text or from the end of the document's date). A deadline is only moved here when it is surely past; one whose date cannot be worked out, or that is still ahead, stays in the inbox. Nothing is stored for this: when the date passes, the item moves by itself at the next run or `manifest`.

Also from 1.2.9: identity papers (Aadhaar, PAN, driving licence, passport, voter ID) are still read but never raise a red flag, a remark such as "numbers omitted in compliance with privacy rules" is not a finding, a consolidated statement is not "added up" (only standalone figures are checked: profit after tax = profit before tax - tax, net worth = capital + reserves), and valuation reports of different properties are separate figures, never a disagreement between sources.

Where to find them: *Actions > Data room ingest >* the latest run *> Artifacts > file-register* (a ZIP with all four files). Open it in Excel. It is kept for 30 days per run, so each day's run shows how far the reading had got that day. The run summary also lists how many files were analysed on each day.

## Starting a day by hand (only a safety net)

Nothing needs this; the six slots start the job by themselves (if GitHub starts them late, the other slots or the late run itself still cover the day). If you want to start a day yourself, for example because a run was missed: *Actions > Data room ingest > Run workflow*, command `run`, leave the two boxes empty, press the green button. It uses the same day counter as the scheduled runs, so a manual run plus a scheduled run can never use more than 475 calls in one Google quota day. Optional boxes: *limit* (stop after this many files) and *only* (only files whose folder path or name contains this text).

## One-time setup (about 30 minutes)

1. **GitHub repository.** Use the private repository that holds the dashboard (Vercel deploys from it). If the dashboard is not on GitHub yet, create a private repository and upload the whole project folder. Keep it private: GitHub switches off scheduled jobs of public repositories that have had no activity for 60 days.
2. **Gemini key, free only.** Open Google AI Studio, choose *Get API key*, then *Create API key in new project*. Do not link a billing account to that project, then nobody can be charged. In AI Studio the project should show "Free tier".
3. **Upstash database (free).** On upstash.com create a Redis database (any region, *Eviction* off). On its page copy the *REST URL* and the *REST Token*.
4. **Google Drive access with your own account.** In Google Cloud Console create an OAuth client (type *Web application*, redirect URI `https://developers.google.com/oauthplayground`). In the OAuth Playground tick *Use your own OAuth credentials*, authorise the scope `https://www.googleapis.com/auth/drive.readonly` with your own Google account, and exchange the code. Copy the *Refresh token*. (Read-only: the job can never change or delete a file.)
5. **Add the secrets.** In the repository: *Settings > Secrets and variables > Actions > New repository secret*. Add these six:

   | Secret | Value |
   |---|---|
   | `GEMINI_API_KEY` | key from step 2 |
   | `GOOGLE_CLIENT_ID` | OAuth client id from step 4 |
   | `GOOGLE_CLIENT_SECRET` | OAuth client secret from step 4 |
   | `GOOGLE_REFRESH_TOKEN` | refresh token from step 4 |
   | `UPSTASH_REDIS_REST_URL` | from step 3 |
   | `UPSTASH_REDIS_REST_TOKEN` | from step 3 |

6. **Check everything.** *Actions > Data room ingest > Run workflow*, choose `doctor`. It checks the database, the Drive folder and Gemini (it uses at most 5 Gemini calls) and prints OK or FAIL for each. If it says Gemini works only with another setting, add the variables it lists under *Settings > Secrets and variables > Actions > Variables*, then run `doctor` again.
7. **Start.** Run the workflow once with `run` (or just wait for the next slot). From now on it repeats by itself.

If the dashboard repository is not the one where you put this folder, the files `.github/workflows/ingest.yml`, `.vercelignore` and `pipeline/` must all be in the same repository, on its default branch.

## The website data file (live/data.js)

After every run (and after `manifest`, `rebuild`, `decisions`, `status`) the workflow runs `node pipeline/bin/ingest.js publish --out live/data.js`. The command reads the database and writes one file for the website. If the content is the same as the saved file nothing is written; otherwise the workflow commits it and Vercel redeploys the site (no Vercel setting is needed). You can also run it alone: Actions > Run workflow > `publish`.

| What is in the database | Where the website shows it |
|---|---|
| file counts per folder, files read | Drive sync, Checklist status (data-room cell), Start here (week card), Documents and data (per group) |
| kind, name and folder of each read file | Documents and data: a line "Found in the data room" under each checklist item that has a matching paper, and a button that ticks them |
| `facts` (one per company, period, scope; highest source) | Data room tab, Figures; a few figures on the Figures tab when the data room holds an audited or better source (`LV_FIG_MAP` in `js/views/live.js`) |
| `notes` (checked, high or medium confidence) | Data room tab, written details by DRHP chapter, with a search box |
| `rec:<type>` (checked) | Data room tab, Registers (bank statements and ledger extracts are only counted) |
| `inbox` flags, legal and tax register entries, notes about disputes, tax and risk, entries whose status says expired, overdue, default, disputed | **Internal tab only** (last in the list, small). Not in any other view. |

The IPO process steps, the week plan and the chapter statuses are decisions, not data, so they stay manual on the website.

**Safety.** `publish` refuses a local file database and an empty database, and will not replace a good file with one that holds less than half of its figures and notes (use `--force` if that is really wanted). It needs only the two Upstash secrets.

**If the push is refused** (HTTP 403 in the step "Publish to the website"): repository *Settings > Actions > General > Workflow permissions* > *Read and write permissions*. If the repository has a protected branch, allow the Actions user to push, or run `publish` by hand and commit the file yourself.

**Changing what is hidden.** `HIDDEN_RECORD_TYPES`, `HIDDEN_NOTE_TOPICS`, `RED_STATUS`, `HIDDEN_FILE_TYPES` and `HIDDEN_FILE_WORDS` at the top of `lib/publish.js`. Do not upload `live/data.js` by hand and do not let a ZIP overwrite it: the next run replaces it.

## Reading the result

* **Each run** shows a summary on its Actions page: calls used today, files done, waiting, failed, skipped, how many days are left, which files were only read in part, and which failed.
* **Commands** (Actions > Run workflow): `run` (normal), `ocr` (only the free scanned-page check, no Gemini calls, about 15-25 minutes), `doctor` (check connections), `publish` (refresh the website data file only, no Drive, no Gemini), `status` (where things stand, no Gemini), `discover` (list Drive only), `retry` (put non-permanent failures back), `rebuild` (re-apply saved results with the current rules, no Gemini), `manifest` (only rewrite the file register and the inbox, reference and notices lists; `status` also does this), `decisions` (check the signed-off figures and rejected readings in `decisions.csv` against the stored figures, no Gemini).
* **Database** (Upstash keys, all start with `rpel:`):

  | Key | Content |
  |---|---|
  | `files` | one entry per file: path, type, round (first pass / edited later / added later), status (pending, done, failed, skipped, gone), calls used, summary, company, counts, error |
  | `facts` | every accepted number with its company, period, source file, page, exact quote, the other files that state the same number, and earlier values it replaced |
  | `notes:0` ... `notes:f` | the written content of the files (terms, conditions, obligations, claims, risks ...), 16 keys; each note has a topic, its text, the exact quote, the page, whether the quote was verified, and every file that says it |
  | `baseline` | size of the first pass and when it finished |
  | `rec:<type>` | table-like items: loans, charges, guarantees, litigation, tax matters, approvals, properties, insurance, contracts, people (one key per type) |
  | `inbox` | things that need your decision: unverified numbers, equal-rank conflicts, red flags and deadlines, unreadable or partly read files |
  | `res:<fileId>` | the full validated answer for one file: summary, figures, register entries, notes, flags (nothing else is stored from Gemini) |
  | `lastrun` | the last summary |
  | `quota:<date>` | calls used on that Pacific date |

## How each kind of file is read

Gemini accepts PDFs, images, plain text and CSV directly. It refuses Word, Excel, PowerPoint and archives, so the code opens those and reads them itself, without changing their content.

| Kind | What happens |
|---|---|
| PDF | Sent whole up to 150 pages (one call). Longer files go in windows of 100 pages that overlap by 5 pages (several calls, one per window). A file is read in at most 12 windows (about 1,000 pages); beyond that it is marked *partial* and listed for you. Scanned PDFs are sent as they are; their numbers cannot be checked against a text layer, so they wait in the inbox as unverified. |
| Images (png, jpg, webp, heic) | Sent as they are, same note as scanned PDFs. |
| Word (.docx, .doc) | Text and tables are read in code (table cells joined with ` | `) and sent as text. |
| Excel (.xlsx, .xls) | Every sheet becomes CSV text (hidden sheets are marked). A sheet is cut at 5,000 rows and flagged. |
| PowerPoint (.pptx) | Slide and note text. (Old .ppt is skipped with a reason.) |
| RTF, txt, csv, html, json | Read as text. |
| MCA e-forms (MGT-7, AOC-4, Form 23AC, CHG-1 ...) | The pages of these PDFs only say "Please wait"; the filled-in data is read from the hidden form layer, with the files attached inside (AOC-4: the XBRL financial statements). Certified copies named `.OCT.pdf` are a signed envelope around a ZIP and are opened first. Sent as text, so quotes can be checked. A scanned attachment is named as not read. |
| ZIP and RAR | Opened; each file inside becomes a file of its own, with its inner path, up to 3 levels deep and 500 entries. The archive itself costs no Gemini call. A password-protected RAR or a damaged archive is reported as failed with the reason. |
| Google Docs / Slides / Sheets | Exported (PDF / PDF / xlsx) and read as above. |
| Video, audio, other types | Skipped, with the reason shown in `files`. |

Every call carries the file's Drive path and name, and a short list of the numbers, register items and kinds of written content that matter for that part of the data room (chosen from the folder name, see `lib/routes.js` and `lib/recipes.js`). Gemini may only answer with those ids, must name the company each number belongs to, and must quote the words it relied on. The exact wording of the instructions is in `lib/prompt.js`.

What comes back for every file: a *document card* (type, title, date, parties, company, period covered, a 2-4 sentence summary), *figures* (numbers with unit, period, company, page and quote), *register entries* (loans, charges, guarantees, cases, approvals, properties ...), *notes* (up to 12 self-contained statements of what the document says, each with a topic, page and quote) and *flags* (deadlines, red flags, contradictions).

## What is accepted into the database

Nothing comes from Gemini unchecked:

* the quote must be found on the stated page of the file's own text (a trigram match of at least 80%) and must contain the number;
* amounts are converted to rupees crore by the code, never by Gemini; the unit must fit the metric;
* dates and periods are normalised, impossible values are refused, and simple arithmetic is cross-checked (PAT = PBT − tax; net worth = share capital + reserves);
* PAN, Aadhaar, e-mail, phone and address details are removed before anything is stored;
* a number that fails any check is **not applied**; it waits in the inbox;
* a number is tied to the **company** it belongs to (RPEL, Rays O&M Experts, RPE Energy Reserve ... are different companies and never share a figure);
* **notes are text for people to read.** Their quote is checked against the page; a note whose quote cannot be found is stored but marked *unverified* (for a scanned page see the next section). No number inside a note is ever copied into a figure.

## Signed-off figures (decisions.csv)

Some numbers cannot be settled by a machine: two papers of the same standing state different figures (a total and one of its parts, a figure before and after an adjustment, a definition). A person looks at the papers and decides. The decision goes into `pipeline/decisions.csv`, one row per figure:

| Column | Meaning |
|---|---|
| `figure` | the figure name as in the register (for example `total_income`, `profit_before_tax`) |
| `period` | a financial year (`FY2022-23`) or a date (`2015-03-31`) |
| `company` | `RPEL` or the full name; the same spelling rules as in the papers apply |
| `scope` | `standalone` or `consolidated` for company figures; the holder for `shares_held` and `holding_percent`; the lender and facility for loan figures (exactly as the inbox shows it) |
| `value` | the decided value, in rupees crore for money; or the word `reject` (see below) |
| `page` | page of the paper where it was read (optional) |
| `basis` | **required**: the paper and the line the number was read from |
| `decided_on`, `note` | the date of the decision and why the other numbers were not taken (optional) |

What a decision does:

* it becomes the stored figure for that company, period and scope, **above every source, Zoho Books included**;
* it closes the inbox items about that figure (disagreements and readings that could not be confirmed);
* the figure it replaced, and every other number found later in a paper, is kept as history, never as a rival; a paper that states the same number is listed as one more source;
* it survives `rebuild` and every later `run`, because the file is read each time (the rows are copied into the database on every command except `doctor`, `manifest` and `retry`).

**Rejecting a wrong reading (since 1.3.1).** A row whose `value` is the word `reject` says: this reading was checked against the paper and is not a fact (a proposal instead of a holding, a transfer quantity, a balance-sheet date on a whole-year figure, a number from the wrong field). It stores nothing; it closes the inbox items parked under that key and keeps the same reading from being parked again when the paper is read again. `basis` says why the reading is wrong. A figure and a rejection cannot share one key. A rejection never hides a disagreement between two papers and never removes a stored figure.

To add or change a decision: edit the file, push, run `rebuild`, then `manifest`. To withdraw one: delete the row, push, run `rebuild`. The `decisions` command lists every row and says whether it is in use; a row with a problem (unknown figure name, a period that is not a year or a date, a value that is not a number or too large for crore, an empty `basis`, a figure decided twice) is left out and named, and the rest still count. Version 1.3.0 shipped ten decisions made on 2 Nov 2026 after checking the primary papers (ROC XBRL filings, audited statements, minutes). Version 1.3.1 adds 143 more figures and 21 rejected readings from a second check on the same day, in which every one of the 210 unconfirmed readings left in the inbox was read again in its original paper; each row names its paper. Four readings (three subjects) stay open on purpose: the Noor Rides share count (100 in the contract, 300 in the commercial register; the company has to say which is right), the HDFC MG Hector car loan (listed under the separate 'cyrun' heading of the MIS, so it may not be an RPEL loan), and the ICICI overdraft balance of 12 March 2025 (its annexure is too large to open). The `decisions` command shows a figure, a rejection or a difference from the stored figure for each row.

## Scanned pages: the free OCR check

A scanned page has no text to check Gemini's quote against, so before version 1.2.5 every figure, entry or note from a scanned page waited in the inbox. Now, at the end of each run (and alone with the `ocr` command), the job:

1. takes every file that has such items (reason *scanned page*, *picture file*, or *quote not found* on a page that has no text of its own), the surely scanned ones first;
2. turns the pages next to each item into a picture (`pdftoppm`) and reads it with tesseract, a free open-source OCR program that runs on the GitHub machine, so nothing is sent anywhere and no Gemini call is used;
3. looks for the quote in that text. OCR slips now and then, so the check is a little looser for letters (a word with one wrong letter still counts, and most words of the quote must be there) but **never for numbers**: every number of the quote must be on the page, whole, or the item stays parked;
4. confirms what it finds (the item is marked *confirmed by OCR*, and a confirmed figure is stored like any other) and leaves the rest in the inbox with a clearer reason: *scanned page: the quote was not found in the text read from the page* or *scanned page that could not be read by OCR*. Those are the ones to look at by eye.

**Stricter recovery of figures that could not be confirmed (version 1.2.9, still free, no Gemini call).** The same phase now also looks again at every parked figure with five more checks, none of which loosens the rule that a number must be whole and exact:

1. **Table rows with unit tags.** XBRL statements printed as PDF put a tag between the label and every number (`Par value per share [INR/shares] 10 [INR/shares] 10`). A quote that drops the tags is found when its label words stand one after the other and every number of the quote is a cell of that row. A one-word label, a different number, or one digit off is not found.
2. **Numbers printed one digit to a box** (`7 0 0 0`). A whole run of single digits is read as one number; a run that could be two boxes run together (`7 0 0 0 1 0`) is never taken to be 7,000.
3. **Junk text layers.** A scanned page that carries a poor machine-made "text layer" is treated like a scan and read by OCR.
4. **The data layer of MCA e-forms.** A figure whose quote is not in the page text is confirmed against the form's hidden filled-in data (and the XBRL attached to an AOC-4) when the quote shows the number, the form holds exactly that number (to the rupee), and the number is distinctive (five digits or more, or a field whose name fits). A number that differs from the form by even one digit stays in the inbox.
5. **Other pages.** If the quote is on another page than the one Gemini named, it is found there (files up to 80 pages).

What is not covered: bare numbers in spreadsheet cells and RTF files. A row-level match shows that the number is in the row, not which column (period) it belongs to.

Each file is checked once (it is checked again only when Gemini reads it again). The check uses at most 25 minutes at the end of a run and carries on at the next run. The file register's *Remark* column says how many items of a file were confirmed. The two OCR programs are not on the GitHub machine; the job installs them itself the first time they are needed (about half a minute, `sudo apt-get`), so a run with nothing to check installs nothing. Settings (GitHub variables, all optional): `OCR_CHECK=off` switches it off, `OCR_MINUTES` (default 25), `OCR_DPI` (default 300, the sharpness of the page picture). OCR cannot read handwriting or very faint scans well; those items stay in the inbox.

Source order for a number stated more than once: 1 Zoho Books, 2 audited accounts, 3 other official papers, 4 other live site or database, 5 earlier-provided papers. The highest source is shown once; the others are kept quietly as "also stated in". Two sources of the same rank that disagree go to the inbox and change nothing, with one exception: if both are **audited accounts** for the same company, period and scope and the later-dated one gives a different number, the later one is taken as the restated figure and the earlier number is kept in the figure's history. The rank comes from what the document *is* (as read by Gemini), not from the folder it sits in; the folder only chooses which questions are asked and in which order files are read. (Zoho Books itself is added by its own daily job, not by this folder.)

## Staying inside the free limits

| Limit (Gemini 3.5 Flash-Lite, free) | Google allows | We use |
|---|---|---|
| Calls per minute | 15 | 11 started at most, about 5.5 seconds apart, never more than 4 running at once (Google counts a call when it finishes, so calls still running add to the next minute: at most 15 can land in one minute, about 13 are seen in practice) |
| Tokens per minute | 250,000 | 200,000 at most (counted over any 60 seconds; a PDF page is counted as 560 tokens, and the real size of every answer is used to correct the estimate) |
| Calls per day | 500 | 475 at most |

* The day count is kept in the database, so two runs on the same day can never add up to more than 475. The count follows Google's Pacific-time day.
* A file that needs several calls is started only if all of them fit in what is left today; otherwise a smaller file goes first and the big one waits for tomorrow.
* If Google itself says the day's quota is used, the run stops cleanly and the file stays queued.
* Failed calls may also count against Google's quota, so the cap leaves 25 calls of headroom.
* GitHub Actions: a private repository has 2,000 free minutes a month. A full day of calls takes about 60 to 85 minutes (11 calls a minute is the pace limit, but the token limit and the number of calls running at once usually set the real speed), so the first five days use roughly 250 to 450 minutes; later days take a few minutes. The scanned-page check adds up to 25 minutes on the days it has work. Each of the six daily slots that has nothing to do costs about 1 minute (at most about 180 a month).
* Upstash free tier: 500,000 commands a month. The first full read uses roughly 10,000 to 15,000 (about 4 per file plus 1 per call).
* Free-tier Gemini requests may be used by Google to improve its products; this was accepted for this data room.

## Changing things

| I want to... | Change |
|---|---|
| leave a folder out | GitHub variable `SKIP_PATHS` = a regular expression, several separated by `|||` (empty = send everything) |
| send a folder to a different question list | `lib/routes.js` (first matching line wins) |
| ask for a new number or item | add an id to `METRICS` or `RECORD_TYPES` in `lib/recipes.js` and to the recipe that should use it, then `retry`/re-read only those files by changing them or clearing their status |
| use another model or the older endpoint | variables `GEMINI_MODEL`, `GEMINI_API_STYLE` (`interactions` or `generateContent`), `GEMINI_THINKING` (`low`, `medium`, `high` or `off`) |
| slow down, or go faster | GitHub variables `GEMINI_RPM_TARGET` (calls started a minute, default 11), `GEMINI_TPM_USE` (share of the token limit, default 0.8), `GEMINI_DAILY_CAP` (default 475), `INGEST_CONCURRENCY` (calls running at once, default 4; with 11 a minute do not go above 4, Google could then count more than 15 in one minute; set 3 if Google's panel ever shows 15 or the run summary says it had to slow down). A variable that is set beats the built-in value, so delete an old one if you set it earlier |
| switch the scanned-page check off, or give it more time | `OCR_CHECK=off`, `OCR_MINUTES` |
| re-apply the saved answers with new rules (no Gemini) | run `rebuild` |
| settle a figure the papers disagree on | add a row to `pipeline/decisions.csv` (see above), push, run `rebuild` then `manifest` |

## When something goes wrong

| Message | Meaning and fix |
|---|---|
| `Google sign-in failed ... invalid_grant` | The Drive refresh token expired or was revoked (tokens of apps left in *Testing* mode expire after 7 days). Make the OAuth app *Internal* or *In production*, create a new refresh token in the OAuth Playground, replace the secret. |
| `Gemini rejected the key` | Key wrong or removed. Create a new key (step 2) and replace the secret. |
| `Gemini refuses our requests (bad_request)... Run "doctor"` | Google changed or rejected a setting. Run `doctor`; it tries the alternatives and says which variable to set. |
| `today's call limit is used` | Normal. The rest continues tomorrow. |
| `Upstash ... failed` | Wrong URL or token, or the free database was deleted for inactivity. |
| A file under "failed" | The reason is in `files` and in the run summary (encrypted PDF, damaged archive, no readable text, blocked by Gemini). Fix or replace the file in Drive; a changed file is picked up automatically. |
| A file under "partial" | Longer than 12 windows. Decide whether the rest matters; the inbox lists it. |
| Nothing runs at all | GitHub disables schedules on public repositories after 60 days of no activity; in a private repository open *Actions* and check the workflow is enabled. |

## Tests

`npm ci` then `npm test` inside this folder runs the checks against pretend Drive, Gemini and Upstash servers (no keys needed): file readers, windows, the checker, company-aware figures, notes, source order, edits and removals, order of work, the file register, limits, day rollover, failure handling and the command line.
