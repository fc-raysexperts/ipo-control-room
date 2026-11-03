# Changelog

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
