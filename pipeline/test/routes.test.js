import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { route } from '../lib/routes.js';
import { classify } from '../lib/convert.js';
import { RECIPES } from '../lib/recipes.js';

const rows = JSON.parse(fs.readFileSync(new URL('./fixtures/data-room-files.json', import.meta.url), 'utf8'));

test('every one of the 1,820 real data-room files gets a recipe that exists, none fall into "general"', () => {
  assert.equal(rows.length, 1820);
  const per = {};
  for (const [p, n] of rows) {
    const r = route(p, n);
    assert.ok(RECIPES[r.recipe], `no recipe ${r.recipe}`);
    per[r.recipe] = (per[r.recipe] || 0) + 1;
  }
  assert.equal(per.general || 0, 0);
  assert.ok(per.litigation > 500 && per.bank_statement > 200 && per.financials > 50, JSON.stringify(per));
});

test('specific folders map to the expected recipes', () => {
  const r = (p, n) => route(p, n).recipe;
  assert.equal(r('Financial Indebtedness/Sanction letters', 'IOB sanction.pdf'), 'debt');
  assert.equal(r('Financial Indebtedness/Bank account statements', 'x.pdf'), 'bank_statement');
  assert.equal(r('Financial Information/Annual report and Audited Report for last 3 years', 'FS.pdf'), 'financials');
  assert.equal(r('Capital Structure/Share holding pattern', 'SHP.pdf'), 'corporate');
  assert.equal(r('Our Business/Property Documents/Vacant land/Denchu', 'khasra.pdf'), 'property');
  assert.equal(r('Our Business/Insurance', 'policy.pdf'), 'insurance');
  assert.equal(r('Government and Other Approvals/2. Tax Approvals in relation to our Company', 'GST.pdf'), 'approvals');
  assert.equal(r('Outstanding Litigations and Material Developments/Litigations involving Company/Tax litigations/Income Tax Notices/2. Ay 2017-18 notices and appeal/Orders', 'NOTICE_OF_DEMAND.pdf'), 'litigation');
  assert.equal(r('Outstanding Litigations and Material Developments/Litigations involving Company/Tax litigations/Income Tax Notices/summon/Bank Statement/Axis/17-18', 'MAR_18.pdf'), 'bank_statement');
  assert.equal(r('Outstanding Litigations and Material Developments/Litigations involving Company/X/ledgers', 'vyomnath power fy 2017 18 ledger.pdf'), 'accounts_support');
});

test('financial and debt papers are processed before bulky supporting papers', () => {
  const p = (path, n) => route(path, n).priority;
  assert.ok(p('Financial Information/ITR Rays', 'a.pdf') < p('Outstanding Litigations and Material Developments/Litigations involving Company/A', 'notice.pdf'));
  assert.ok(p('Outstanding Litigations and Material Developments/Litigations involving Company/A', 'notice.pdf') < p('Outstanding Litigations and Material Developments/Litigations involving Company/A/Bank Statement', 'JAN_19.pdf'));
});

test('file kinds: what is read as is, converted, opened or left out', () => {
  assert.equal(classify('a.pdf', 'application/pdf'), 'pdf');
  assert.equal(classify('a.JPG', 'image/jpeg'), 'image');
  assert.equal(classify('a.heif', 'image/heif'), 'image');
  assert.equal(classify('a.gif', 'image/gif'), 'unsupported');
  assert.equal(classify('a.xls', 'application/vnd.ms-excel'), 'excel');
  assert.equal(classify('a.xlsx', ''), 'excel');
  assert.equal(classify('a.docx', ''), 'docx');
  assert.equal(classify('a.doc', 'application/msword'), 'doc');
  assert.equal(classify('a.pptx', ''), 'pptx');
  assert.equal(classify('a.ppt', ''), 'unsupported');
  assert.equal(classify('a.rtf', 'text/rtf'), 'rtf');
  assert.equal(classify('a.zip', 'application/zip'), 'zip');
  assert.equal(classify('a.rar', 'application/x-rar'), 'rar');
  assert.equal(classify('a.mp4', 'video/mp4'), 'media');
  assert.equal(classify('a.7z', ''), 'unsupported');
  const counts = {};
  for (const [, n, m] of rows) { const k = classify(n, m); counts[k] = (counts[k] || 0) + 1; }
  assert.ok(counts.pdf >= 1450 && counts.excel === 195 && counts.docx === 47 && counts.zip >= 14, JSON.stringify(counts));
});
