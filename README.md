# RPEL IPO Control Room

Static dashboard (plain HTML, CSS and JavaScript). No build step, no dependencies.
Version 19, last content update 9 November 2026.

## Folder layout

```
index.html                          page shell; loads the files below in this order
css/styles.css                      base styles (light and dark theme variables at the top)
css/tabs.css                        styles for This week, Checklist status and Drive sync
css/drhp-data.css                   styles for the DRHP data tab
css/live.css                        styles for the Data room tab, the hints on Documents and data, and the Internal tab
css/sections.css                    styles for the "Select Sections" table and the "Search this tab" box on the long tabs
js/data/figures.js                  the numbers that appear on more than one tab, kept once (edit the numbers here)
js/data/week-plan.js                the week plan (23 to 30 Oct 2026), pre-IPO steps, timeline, risks
js/data/chapters.js                 the 34 DRHP chapters: status, evidence, owner
js/data/drive-snapshot.js           snapshot of the data-room folders (23 Oct 2026)
js/data/docs-map.js                 which data-room folders belong to which document group
js/data/drhp-risk.js                risk-factor titles of the Final DRHP
js/data/drhp-newer.js               "Newer than the Final DRHP" rows
js/data/drhp-docs.js                `Documents referred to` lines (Drive files) under the DRHP data points
js/data/docs-rules.js               what to look for in the data room for each checklist item (one line per item)
live/data.js                        WRITTEN BY THE DAILY JOB from the database: figures, written details, registers, file counts, internal block. Never edit or upload it by hand
js/views/figures.js                 the code behind the figures and the Figures tab (normally not edited)
js/views/live.js                    code of the Data room and Internal tabs, the live counts and the hints on Documents and data
js/views/week-checklist-drive.js    code of the This week, Checklist status and Drive sync tabs
js/views/drhp-data.js               code and figures of the DRHP data tab (16 sections)
js/views/sections.js                "Select Sections" table (one section at a time) for DRHP Data, Peer DRHPs, Order Book, Business Facts, FY26 Review, Plan and Targets, Meeting Prep and Figures and the "Search this tab" box under it
js/app.js                           core: saved state, navigation and the original tabs
docs/CHANGELOG.md                   what changed in each version
vercel.json                         Vercel settings (no-index headers)
package.json                        only holds the dev shortcuts
```

The scripts in `index.html` must stay in this order: `js/data/figures.js` and `js/views/figures.js` first, then the other data files (including `js/data/docs-rules.js` and `live/data.js`), then the tab files (`js/views/live.js` before `js/views/week-checklist-drive.js`, and `js/views/sections.js` after them), then `js/app.js`.

## Which file to edit

| To change | Edit |
|---|---|
| A number that appears on more than one tab (revenue, profit, net worth, borrowings, order book, shares and holdings, loans, contingent liabilities) | `js/data/figures.js` (change the `v` of that figure; see Figures below) |
| A task in the week plan, a pre-IPO step, the timeline, a risk | `js/data/week-plan.js` |
| Status, evidence or owner of a DRHP chapter | `js/data/chapters.js` |
| The saved Drive folder counts | `js/data/drive-snapshot.js` |
| A fact that is newer than the DRHP | `js/data/drhp-newer.js` (one row per fact: topic, text, date and source) |
| A Drive document behind a DRHP data point | `js/data/drhp-docs.js` (add the file under `files`, then its key under the point heading in `refs`) |
| Risk-factor titles | `js/data/drhp-risk.js` |
| Put another tab on the "Select Sections" table and its search box, or give a section a shorter cell text | `SEC_TABS` in `js/views/sections.js` (each `<div class="sec"><h2>Title</h2>...</div>` block of a listed tab becomes one cell by itself) |
| Change what the "Search this tab" box looks through | `SEC_ITEM_SEL` in `js/views/sections.js` (table rows, points, notes, sub-headings and tiles are searched; nothing has to be listed for a new section) |
| A figure or table on the DRHP data tab | `js/views/drhp-data.js` (one `ddSec(...)` per section, tables made by `ddTbl(...)`) |
| The original tabs (Start Here, Roadmap, Can We List, Order Book, FY26 Review, Plan and Targets and so on) | `js/app.js` (one function per tab: `vOverview`, `vRoadmap`, `vElig`, `vTeam`, `vDocs`, `vDrhp`, `vPeers`, `vOrder`, `vFacts`, `vAudit`, `vPlan`, `vPrep`, `vRules`, `vNotes`, `vGloss`, `vSrc`) |
| The tab list or its order | `VIEWS` and `RENDER` in `js/app.js` (the Internal tab stays last) |
| Which checklist items get a "Found in the data room" line | `js/data/docs-rules.js` |
| What is hidden from the main tabs and shown only on Internal | `HIDDEN_*` and `RED_STATUS` at the top of `pipeline/lib/publish.js` |
| Colours, spacing, tables | `css/styles.css` (base), `css/tabs.css`, `css/drhp-data.css` |

Because the data sits in small files, a normal update usually changes one or two of them and nothing else.

Writing rules:
- Emphasis in long paragraphs: use `<b>` for a key figure and `<u>` (amber underline, defined in `css/styles.css`) for the one takeaway of a paragraph. Keep it to a few per paragraph.
- Inside single-quoted strings in the `.js` files, do not type a bare apostrophe (write "shareholders fund", or escape it as `\'`). This broke the page three times during development. Rows in `js/data/drhp-newer.js` are in double quotes, so apostrophes are safe there.

## Live data from the data room

`live/data.js` is written by the daily job (GitHub Actions, *Data room ingest*, step *Publish to the website*) and committed to this repository only when something changed; Vercel then redeploys. The first file appears after you run Actions > Data room ingest > Run workflow > `publish` once. Until then the page shows what it showed before and the Data room tab says it is waiting for the first file.

- Do not edit `live/data.js` and do not upload it by hand. When you replace the project with a ZIP, leave `live/data.js` out of the ZIP (or do not let it overwrite the newer file in the repository).
- Red flags, legal and tax entries and notes about disputes, tax and risk appear only on the Internal tab (last in the list). To change which entries count as such, edit `pipeline/lib/publish.js` (see `pipeline/README.md`, *The website data file*).
- If the push in that step is refused, set the repository's *Settings > Actions > General > Workflow permissions* to *Read and write*.
- **Which Drive folder is read.** The daily job reads only the one folder set in `GDRIVE_ROOT_FOLDER_ID` (the built-in default is *Project Inferno- Offer Document Folders*). A paper saved in any other Drive folder, for example a separate *IPO Files* folder, is not read until it is also placed in that folder. The audited FY26 statements (consolidated and standalone PDFs, report of 8 Sep 2026) belong in its *Financial Information* subfolder.

## Figures

`js/data/figures.js` holds the numbers that appear on more than one tab, once each (46 of them, in 7 groups). The Figures tab lists every figure with its value, date, source and the tabs that use it.

- **How a tab uses a figure.** In the text, the number is replaced by its key in double curly brackets, for example `₹{{rev_fy26}} Cr`. Each time a tab is drawn, `fx()` in `js/views/figures.js` swaps in the value. Code that needs the number itself writes `FIGN('ob_price')`.
- **Changing a number.** Change `v` in `js/data/figures.js`, save, reload. Do not rename the key. About 240 places in the text follow.
- **Worked-out figures.** Six figures are calculated from others (billed to date, opening FY27 order book, still to bill, the promoters' shares and holding, the factory cost). They have `f:function(g){...}` instead of `v`. Edit the figures they use, not these.
- **What stays as typed text.** Percentages, gaps and multiples worked out from a figure (for example the staircase on Plan and targets, or 45.0% after the issue) are typed text, because they depend on the date and on choices made in the sentence. The note on each figure says where this applies. The ₹400 Cr issue size is also left as text: it is the same number as the SEBI minimum offer, so a blind swap would change the wrong sentences. ₹10.13 Cr (Mayur Dyechem) is left as text for the same kind of reason.
- **Adding a figure.** Add one line to `js/data/figures.js` (copy a neighbouring line, give it a new key, a value, a date and a source), then write `{{newkey}}` in place of the number wherever it appears in a string. Every occurrence must mean the same thing.
- **Live feed later.** A figure can be overridden without touching any tab: set `window.FIG_LIVE = { rev_fy26: { v: 410.2, asof: '31 Mar 2026', src: 'Zoho Books' } }` before `js/app.js` loads, or call `figApply({ ... })` after a fetch. The page then redraws, and the Figures tab marks the figure as live. A server function that returns this shape is all a live version needs.

## Run locally

Any of these, then open http://localhost:3000

```
npm run dev            # needs Node
npm run dev:python     # needs Python 3
python3 -m http.server 3000
```

Opening `index.html` by double-click also works.

## Deploy to Vercel

1. Push this folder to a new Git repository (make it **private**, see below).
2. In Vercel: Add New, Project, import the repository.
3. Framework Preset: **Other**. Build command: leave empty. Output directory: leave empty (root).
4. Deploy.

## Read before sharing the live link

- This page holds unpublished IPO plans, audited and provisional financials, bank terms, litigation, the auditors' queries and valuation views of a company that has not yet filed its DRHP. Do not leave it on an open public URL. Keep the Git repository private and switch on Vercel Deployment Protection (Project, Settings, Deployment Protection), or put it behind a password, and share only with the Board, bankers and counsel.
- `vercel.json` and a meta tag ask search engines not to index the site, but that is not access control.
- Tick-box progress is saved in each visitor's own browser (localStorage key `rpel-ipo-control-room-v1`). It is not shared between people or devices.
- Drive sync: the "Quick check" and "Full re-scan" buttons work only when the page is opened inside Claude with the Google Drive connection. On Vercel they are hidden and the tab shows the saved snapshot in `js/data/drive-snapshot.js`.
- The Google Fonts stylesheet loads from the internet. Offline, the page falls back to system fonts.
- Figures are as of the dates shown on each tab. Past figures use the first source that holds them: Zoho Books, then the audited accounts, then other official records, then live websites or databases, then documents provided earlier (see the Sources tab). Projections, targets and plans are shown as they stand in the documents. The "FY26 review" tab uses Zoho Books figures only, and "Plan and targets" holds the projections and the items management must settle.
- Contingent liabilities, Mayur Dyechem and income tax AY 2022-23 on the DRHP data tab follow the audited Note 28(i) (standalone) and Note 27(i) (consolidated). They were checked against the signed FY26 accounts (auditor report of 8 September 2026) on 9 November 2026 and agree.
