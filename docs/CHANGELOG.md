# Changelog

## Version 25 (2 January 2027)

- **DRHP Data has the search box.** The "Search this tab" box now sits under its "Select Sections" table, and works exactly as on the other seven tabs (matches as cards with the words highlighted, a chip row to narrow to one section, "Show in section" to jump to the line). The tab now draws its table of sections with the same code as the other tabs (`js/views/sections.js`), so the two cannot drift apart. The look, the 16 sections and their short texts, the document links and the section you last chose are all as before. The old picker code in `js/views/drhp-data.js` and its styles in `css/drhp-data.css` are removed. A jump to a line inside a closed fold-out (the risk factor headings) opens the fold-out first.
- **Figures search in the Data room.** The Figures part now has a search box, like Written details and Registers. It filters the table of the chosen firm by figure name, group, year or value (commas in numbers are ignored, so 1126 finds 1,126.10), highlights what it found, and shows every year while you search. The number on each firm button, and in the More Companies list, becomes the number of matching figures, and a firm with none is dimmed. If the chosen firm has no match, a button leads straight to the firm that has the most. Figures stated for a single date open by themselves when they match. The text stays when you switch to another part and come back.
- **A little colour in the Data room.** Blues only, no icons: a deep blue table header with the latest year picked out, tinted group bands with a blue edge, the latest year column lightly tinted, blue count badges on the firm buttons, a coloured top edge on each kind of data tile, tinted paper headings in Written details, and a blue top edge on register cards. Negative figures are no longer shown in red. Everything is mixed from the theme colours, so dark mode follows.
- **Figures tab.** Because DRHP Data now hands the whole tab to the page (not one section), the "places in the text that follow them" count on the Figures tab includes every DRHP Data section.

Files changed: `js/views/live.js`, `css/live.css`, `js/views/drhp-data.js`, `css/drhp-data.css`, `js/views/sections.js`, `README.md`, `docs/CHANGELOG.md`, `package.json`.

## Version 24 (2 January 2027)

- **Search this tab.** Under the "Select Sections" table on Peer DRHPs, Order Book, Business Facts, FY26 Review, Plan and Targets, Meeting Prep and Figures there is now a search box. Typing looks through every section of the tab at once, including the introduction and the notes at the end. The matches come as cards, with the words found highlighted, the section each one is from (and the sub-heading it sits under), and a chip row to narrow the results to one section. "Show in section" opens that section and flashes the exact line. "Clear search" (or emptying the box, or choosing a cell) goes back to the section you had open.
- **How it matches.** Every word typed (two letters or more) has to be in the line, in any order, and lines with the words side by side come first. Commas in numbers are ignored, so 1126 finds 1,126.10. A table row is read together with its column headings, so "heerapura equity" finds the equity row of the storage table. The first 30 cards show, with "Show more" for the rest.
- **Figures.** The separate "Search figures" box is gone, because the shared box does the same job across its sections and looks the same as the other tabs.
- **Nothing to maintain.** The search reads whatever the tab draws, so a new section or a new table row is searchable as soon as it is written. The search is cleared when you leave the tab and kept if the tab is redrawn.

Files changed: `js/views/sections.js`, `css/sections.css`, `js/views/figures.js`, `README.md`, `docs/CHANGELOG.md`, `package.json`.

## Version 23 (2 January 2027)

- **Business Facts: twelve thin sections filled out.** Parks, BESS projects, Concentration, Top customer and supplier, FY27 so far, BESS factory, Debt, 2030 growth agenda, Items that could change the story, Ready answers, Use of proceeds and Cap table now carry between about 300 and 600 words each (tables and short points), up from one paragraph in most of them. Every line that was there before is kept as it was, and the section titles are unchanged, so the Select Sections picker works as before.
- **New facts, and where they come from.** Zoho Books (RPEL, 1 April to 21 October 2026): FY27 sales by customer group and purchases by supplier, with the FY26 comparison. The Park Wise Capacities sheet in Drive (capacity given to clients in six parks). The MIS order list (order book by park and by customer group). The RREC registration letter for the Sanchore park. The DRHP data tab, the lender correspondence and the TEV notes for the BESS projects, the BESS factory, debt terms, the cap table and the use of proceeds.
- **Left out on purpose.** Price terms of the BESS portfolio sale stay out of the page, as the existing text says. Litigation, settlements and other risk detail are not added to these sections.

Files changed: `js/app.js`, `docs/CHANGELOG.md`, `package.json`.

## Version 22 (2 January 2027)

- **Select Sections on seven more tabs.** Peer DRHPs (8 sections), Order Book (6), Business Facts (16), FY26 Review (10), Plan and Targets (5), Meeting Prep (7) and Figures (8) now show one section at a time, in the same way as DRHP data. The "Select Sections" table of four columns sits under the introduction of each tab, the first section is open at the start, and a click on any cell swaps the section. The heading, introduction, tiles and notes of a tab stay on the page whichever section is chosen. On Figures the search box looks through all sections while something is typed. The table is built from the section blocks already in each tab, so a new `<div class="sec">` block becomes a cell by itself (see `js/views/sections.js`).
- **Peer DRHPs** is cut into 8 blocks: the bankers, aftermarket and competing-issues tables are now separate sections.
- **Tab names in capitals.** Every tab name in the menu, and the heading of each page, now starts every main word with a capital (Order Book, Plan and Targets, Who to Appoint and so on). The same names are capitalised where the text points to a tab.
- **Data Room tab.** The four tiles are now inside a box titled "Select Data type" (the first tile, files read, is not clickable). The firm buttons are inside a box titled "Select Firm Name": row 1 holds the four firms with the most figures, row 2 is the drop-down "More Companies" with every other firm (Goblu Mobility and Rays Rooftop now sit there). A firm chosen from the drop-down is shown as chosen in the drop-down.

Files changed: `js/views/sections.js` (new), `css/sections.css` (new), `js/views/live.js`, `css/live.css`, `js/app.js`, `js/views/drhp-data.js`, `js/views/week-checklist-drive.js`, `js/data/figures.js`, `index.html`, `README.md`, `docs/CHANGELOG.md`, `package.json`.

## Version 21 (2 January 2027)

- **DRHP data tab, one section at a time.** A "Select Sections" table of four columns (one cell for each section) sits under the heading. Only the chosen section is shown, and "What the numbers say" is shown first. Clicking another cell swaps the section. The choice is kept while the page stays open.
- **DRHP data tab, documents referred to.** Under each point that is laid out one under the other (the single-column points), a line "Documents referred to" links the Google Drive files behind it. Tables with several columns never carry these lines. A point that rests only on the books of account, a chat or an email shows no line. The list is in `js/data/drhp-docs.js`, one entry for each point heading, and is edited there.
- **Open by default.** The empty-folder points at the bottom of Drive sync, every point on DRHP chapters and every point on Expert notes now open when the page loads.

Files changed: `js/views/drhp-data.js`, `js/data/drhp-docs.js` (new), `css/drhp-data.css`, `js/app.js`, `js/views/week-checklist-drive.js`, `index.html`, `README.md`, `docs/CHANGELOG.md`, `package.json`.

## Version 20 (29 December 2026)

Fix: five folders on the Drive sync tab had links that went nowhere (RPEL DRHP - Final, RPEL Due Diligence Drafts, RPEL IPO Data Room, RPEL Industry Report (Draft), RPEL Restated Financial Information). New folders are now linked on their own. Needs the data room reader 1.4.1 (same update) for the automatic part; the five links work as soon as this page is live.

Why it happened
- The page took a folder's link from the saved list of Drive folders made on 23 Oct 2026. The daily read sent only names and counts, never the folder's Drive id, so any folder created after 23 Oct had no id and its link became "#".

Changed
- Drive sync: a folder's link now comes from the daily read first (`fid` in `live/data.js`, every folder, empty ones too), then the 23 Oct list, then a short built-in list holding the five folders above, so they work before the next run. A folder with no id at all opens a Drive search for its name instead of "#".
- Drive sync: a folder that exists but holds no file yet now appears (as an empty folder to fill), instead of waiting for its first file.
- Empty folders list and Checklist status use the same link rule, so no "null" or "#" link can appear.
- The new folders are tied to where they belong: RPEL Restated Financial Information now shows against chapter 20 (Restated financial information) on Checklist status and in the Financials and accounting group on Documents and data; RPEL Industry Report (Draft) shows against chapter 13 (Industry overview). The other three new folders cover several chapters and stay as "Several".
- Tab icon: a chart-up emoji (📈) now shows on the Chrome tab (one line in `index.html`; change the emoji there to use another).
- `npm run dev` no longer prints the harmless clipboard error on Windows (`--no-clipboard` added to the dev command).

Files: `js/views/live.js`, `js/views/week-checklist-drive.js`, `js/data/chapters.js`, `js/data/docs-map.js`, `index.html`, `package.json`, and in the reader `lib/drive.js`, `lib/engine.js`, `lib/publish.js`, `test/v141.test.js`.

## Version 19 (9 November 2026)

Content update after the signed FY26 statements arrived and the restatement, industry report and due diligence drafts were prepared. No code changed. `live/data.js` and the data room reader are not touched, so nothing needs to be re-run.

Changed
- Figures: a new group, *FY26 consolidated (audited accounts, report of 8 Sep 2026)*, with revenue, profit before tax, profit after tax, earnings per share, total assets, equity, cash and cash from operations. Profit after tax and earnings per share moved into it from *Final DRHP* (values unchanged). Their source now starts with "Audited", so the live feed does not replace them.
- Checklist status: chapter 20 (Restated financial information) changes from Blocked to Partly drafted (management draft ready, auditor's examination pending). Chapters 7, 13, 21 and 22 say what now exists.
- This week: the timeline step *Finalize Restated Financial Statement of September* is In progress, and the first risk says a management draft exists.
- DRHP data, newer than the Final DRHP: five new rows (audited FY26 accounts, restatement draft, industry report draft, due diligence drafts, data-room tree). The contingent-liability, Mayur Dyechem and AY 2022-23 rows were checked against the signed FY26 accounts; the figures were right and are unchanged.
- Start here, What is new: one new entry.
- README: says which Drive folder the daily job reads, and that the contingent-liability figures are now checked.

Not changed on purpose
- No restated figure is shown anywhere on the page. The restatement is a management draft, so the page keeps showing the audited figure once, from the best source.
- Red flags and due diligence observations stay off the main tabs (the Internal tab only).

Files changed: `js/data/figures.js`, `js/data/chapters.js`, `js/data/drhp-newer.js`, `js/data/week-plan.js`, `js/app.js`, `README.md`, `docs/CHANGELOG.md`, `package.json`.

## Version 18 (2 November 2026)

The Data room tab is easier to read. Every detail is still there; only the layout changed. `live/data.js` and the data room reader (pipeline 1.4.0) are not touched, so nothing needs to be re-run.

Changed
- One part at a time: the tiles at the top (Figures, Written details, Registers) are buttons. Only the chosen part is on the page.
- Written details: the DRHP chapters are a list on the left (with the number of statements in each), and the chosen chapter fills the right side. Statements are grouped under the paper they were read from (8 papers at a time, then "Show more papers"), each statement on its own row with its page and "also in N more" when other papers say the same. The search box filters the chapter list and the statements and highlights what it found; "Search all chapters" shows every match in one list.
- Registers: the same list on the left, and every entry is a card (title, date, status and amount as small tags, the parties, the details as label and value, the paper and page), 12 at a time, with its own search box (title, parties, details, date, amount or paper).
- Figures: company and basis are buttons (the rest in a drop-down). The table is grouped under Profit and loss, Equity and liabilities, Assets, Cash flow, Share capital, Business, Valuation and Loans, shows the latest 6 years first ("Show all years" for the rest), keeps the first column in view while scrolling sideways, shows every figure in the same format (2 decimals, Indian digit grouping, losses in red and with a minus sign) and shows figures from live sites or earlier papers in lighter italic type. Hover over a figure for its exact value, paper and page.
- On a phone the chapter and register lists become a row of buttons that scrolls sideways, and the company buttons do the same.

Not changed
- What the tab shows: the same figures, statements and register entries, from the same data file. Flags, legal and tax entries stay on the small Internal tab only.
- Pipeline, workflow, Documents and data hints, Drive sync, Checklist status.

Files changed: `js/views/live.js`, `css/live.css`, `docs/CHANGELOG.md`, `package.json`.

## Version 17 (2 November 2026)

The dashboard now reads the data room reader's database. The reader saves `live/data.js` after every daily run and Vercel redeploys; until that file exists every tab shows what it showed before.

New
- Data room tab (after Drive sync): the figures by company and year (one value per figure, from the best source, with the paper and page on hover), the written details of the papers under the DRHP chapter they belong to (with a search box), and the registers (loans, guarantees, charges, approvals, properties, insurance, contracts, people).
- Documents and data: a line "Found in the data room" under each checklist item that has a matching paper (file name, kind of paper or folder; a hint, not a check of the content) and one button that ticks the items that were found. The rules are one line per item in `js/data/docs-rules.js`.
- Internal tab, last in the list and small: what the daily read flagged, the legal and tax entries, notes about disputes and tax, and the open items. Nothing from it appears in any other tab.
- `live/data.js` (written by the daily job), `js/views/live.js` and `css/live.css`.

Changed
- Drive sync, Checklist status (data-room cell), Documents and data (group labels) and the week card on Start here use the daily file counts, with the number of files read, instead of the snapshot of 23 Oct 2026. A full re-scan done in the browser after the daily file wins until the next daily file is newer. Without the daily file the snapshot is used as before.
- Figures: a figure on the Figures tab is replaced only when the data room holds the same company, period and basis from audited accounts or a higher source, and the page figure is not already from Zoho Books or the audited accounts (today only profit after tax FY26 consolidated is mapped; add keys to `LV_FIG_MAP` in `js/views/live.js`).
- Start here: "What is new" lists the Data room tab.

Not changed on purpose
- The IPO steps, the week plan and the chapter statuses stay manual: they are decisions, not data.

## Version 16 (23 October 2026)

New
- Figures file `js/data/figures.js`: 46 numbers that appear on more than one tab are kept once (revenue, profit, net worth, borrowings, order book, shares and holdings, projects and loans, contingent liabilities). Change a number there and every tab follows, in about 240 places. Six figures are worked out from others (billed to date, opening FY27 order book, still to bill, promoters' shares and holding, factory cost).
- Figures tab: each figure with its value, date, source and the tabs that use it, with a search box.
- `js/views/figures.js`: the engine (`fx`, `FIGN`) and a hook (`FIG_LIVE`, `figApply`) so a live feed can override figures later without touching the tabs.

Changed
- The order-book defaults and the price table on the DRHP data tab now read their numbers from the figures file.
- Business facts, litigation register: the Mayur Dyechem row shows the Rs 10.13 Cr claim not acknowledged as debt, with the status marked to settle. The Lohia row names the Delhi High Court petitions (awards of 24 Aug 2025 challenged by the Lohia entities).
- Start here: "What is new" lists the Figures tab.

## Version 15 (23 October 2026)

Structure
- The data and the new tabs now live in their own files under `js/data/` and `js/views/`, and the new styles under `css/`. `js/app.js` keeps the core and the original tabs. `index.html` loads the files in order.

New tabs
- DRHP data: the Final DRHP laid out in 16 sections (offer, price and ownership after the issue, objects, capital, people, financials, business, storage, borrowings, related parties, litigation and contingent liabilities, eligibility, risk factors, open items), a short read of what the numbers say, and 14 facts newer than the DRHP.
- This week: the plan for 23 to 30 Oct 2026 with steps for each task.
- Checklist status: where each of the 34 DRHP chapters stands.
- Drive sync: links the page to the Project Inferno data room and shows empty folders (live check only inside Claude).

Changed
- Start here: week card and a "What is new" list. Roadmap: note on the two timelines. Documents and data: Drive file counts per group.
- Figures corrected to Zoho Books of 21 to 23 Oct 2026: IOB cash credit 41.76, Kotak overdraft 7.76, car loans 1.45, total borrowings 56.99, customer advances 100.55 (all Rs Cr).
- Contingent liabilities (Rs 54.34 Cr), the Mayur Dyechem claim (Rs 10.13 Cr) and income tax AY 2022-23 (nil at 31 Mar 2026) follow the audited Note 28(i). The Mayur status and the AY 2022-23 appeal order are flagged for confirmation.

## Version 14 (21 October 2026)
- Earlier version. See the Git history.
