# Changelog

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
