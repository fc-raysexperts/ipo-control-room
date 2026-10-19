# RPEL IPO Control Room

Static dashboard (plain HTML, CSS and JavaScript). No build step, no dependencies.
Version 7, last content update 19 October 2026.

## Folder layout

```
index.html        page shell
css/styles.css    all styles (light and dark theme variables at the top)
js/app.js         all content and logic
vercel.json       Vercel settings (no-index headers)
package.json      only holds the dev shortcuts
```

Where to edit content in `js/app.js`:
- Data arrays near the top: `STEPS`, `TEAM`, `DOCS`, `PHASES`, `DRHP`, `GLOSS`.
- One function per tab: `vOverview`, `vRoadmap`, `vElig`, `vTeam`, `vDocs`, `vDrhp`, `vPeers`, `vOrder`, `vFacts`, `vAudit`, `vPlan`, `vPrep`, `vRules`, `vNotes`, `vGloss`, `vSrc`.
- Tab list: `VIEWS`. Tab to function map: `RENDER`.
- Inside single-quoted strings, do not type a bare apostrophe (write "shareholders fund", or escape it as `\'`). This broke the page twice during development.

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

- This page holds unpublished IPO plans, audited and provisional financials, and valuation views of a company that has not yet filed its DRHP. Do not leave it on an open public URL. Keep the Git repository private and switch on Vercel Deployment Protection (Project, Settings, Deployment Protection), or put it behind a password, and share only with the Board, bankers and counsel.
- `vercel.json` and a meta tag ask search engines not to index the site, but that is not access control.
- Tick-box progress is saved in each visitor's own browser (localStorage key `rpel-ipo-control-room-v1`). It is not shared between people or devices.
- The Google Fonts stylesheet loads from the internet. Offline, the page falls back to system fonts.
- Figures are as of the dates shown on each tab. The "Deck vs model" tab lists numbers that still disagree between the banker deck and the Group model.
