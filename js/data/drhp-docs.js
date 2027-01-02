/* ---------- Documents each DRHP data point refers to (Google Drive) ----------
   Used by the DRHP data tab. Only points laid out one under the other (one column) show document lines.
   Tables with several columns never do.

   files: key -> [name as in Drive, Drive file ID, where it sits]
   refs:  point heading (exactly as written in js/views/drhp-data.js or js/data/drhp-newer.js) -> list of file keys

   To add a document: add it to "files" (the ID is the part of the Drive link between /d/ and /view),
   then add its key under the point. A point with no entry shows no document line.
   A point that rests only on the books of account, a chat or an email is left out on purpose.
   Do not type a bare apostrophe inside the single-quoted text. */
window.DD_DOCS = {
  files: {
    drhp:     ['RPEL_DRHP_Final.pdf', '1mblqQYgZWSZshAb0Z7zANlg2BtIeJfOC', 'RPEL DRHP - Final'],
    fs26c:    ['Audited Financial Statements 2025-26 - Consolidated (Rs Lakhs).pdf', '1gh-4dcQ7D4bgfAaJvHSb_AjsF05a6b-4', 'Financial Information'],
    fs26s:    ['Audited Financial Statements 2025-26 - Standalone (Rs Lakhs).pdf', '10xuBwkKs9fIZNgGS4D-o0wbmTgXqvC52', 'Financial Information'],
    fs25:     ['Rays Power_Audited FS_F.Y.24-25_ Final_ Lakhs.pdf', '19EgJq9LOtqGgUNi2xZyR6w0rPT0mXwkX', 'Financial Information'],
    restated: ['RPEL_Restated_IndAS_Financial_Information.xlsx', '1GT9Nfy7dKZplRQTCERX9gsJj3O2aXhXK', 'RPEL Restated Financial Information'],
    indpdf:   ['RPEL_Industry_Report_Draft_v0.1.pdf', '1fl1L1gOJxzzn__MBeBAhZkMitxpKMn5A', 'RPEL Industry Report (Draft)'],
    inddoc:   ['RPEL_Industry_Report_Draft_v0.1.docx', '16NCiSAAQe9AEnlKp8p4BJ9-SN1liYRGs', 'RPEL Industry Report (Draft)'],
    dd1:      ['RPEL_DD_1_Financial_Draft_v0.1.docx', '1qR_-OvegKSD-T9lSp50VXVZ2pWDRjk_j', 'RPEL Due Diligence Drafts'],
    dd2:      ['RPEL_DD_2_Legal_Draft_v0.1.docx', '1m-_EVhWPxFHSlPpDiWLPtV7bw8NDpHns', 'RPEL Due Diligence Drafts'],
    dd3:      ['RPEL_DD_3_Tax_Draft_v0.1.docx', '1YnNDf2Yu9Ez9SwlRmvKc6gkZfOinGe-X', 'RPEL Due Diligence Drafts'],
    dd4:      ['RPEL_DD_4_Commercial_Draft_v0.1.docx', '1psWpfiMN3Oj6UZ1-hDvwepA-5U01fif2', 'RPEL Due Diligence Drafts'],
    dd5:      ['RPEL_DD_5_Technical_Draft_v0.1.docx', '10k_spVA1aRjCEp5dJXwDMXSSCDauuYef', 'RPEL Due Diligence Drafts'],
    ddtrack:  ['RPEL_IPO_Consultants_and_DD_Tracker_v0.1.xlsx', '1xrIXOnhdxlGbiY6fkmHo0bbJY5RydjES', 'RPEL Due Diligence Drafts'],
    dridx:    ['RPEL_Data_Room_Index_and_Registers_v0.1.xlsx', '18aQEHXT9f4YcUFZJy4W-gUd6g3TUykQP', 'RPEL IPO Data Room'],
    iobcc:    ['F568A Sanction Letter Rays Power Experts Ltd_0001.pdf', '1kkBc9VLvjOgKa1im-40ngS1tAXNfqF9X', 'Financial Indebtedness'],
    iobtl:    ['IOB Sanction Letter 27.05.2026 (full scan).pdf', '14YASqerZWJvTPyWKbUD-YiP_Q3Dsousz', 'Financial Indebtedness'],
    iobadv:   ['IOB Credit Sanction Advice 27.05.2026.pdf', '1LKE4B8a2JUF5JkKB2AN7XuR9TdsVgkpk', 'Financial Indebtedness'],
    icicood:  ['ICICI OD Sanction letter.pdf', '1fSVBCOtwKhy8GYwtOQ2zxTRisZzP-S-D', 'Financial Indebtedness'],
    mayur:    ['1. Mayur Arbitration Proceeding 02-03-2024.pdf', '1DwurchYDWj1557E8BK278uRaZDN0aQC8', 'Outstanding Litigations and Material Developments'],
    lockin:   ['DRAFT FOR REVIEW - Promoters contribution and lock-in working.docx', '1ilNUZ1YjTMXHwlA2rSn5aH1LzaE8r_S4', 'Capital Structure'],
    bespah:   ['01 BESPA - Heerapura 75 MW 150 MWh - RVUNL (signed).pdf', '1UOlL0OCq1NkMv1LJk8cvQXRXxwN-1L4X', ''],
    bespas:   ['02 BESPA - Surpura 50 MW 100 MWh - NVVN (signed).pdf', '1_n02ZEXrfynNRJNyifF4SrU3JiZ9wqAP', ''],
    parkcap:  ['Park Wise Capacities.xlsx', '1RpY_8GJXXKBECfjcZ4iDf781O-s3lZNr', '']
  },
  refs: {
    /* What the numbers say */
    'The issue price decides who owns the company afterwards.': ['drhp', 'lockin'],
    'Object 1 is larger than the project it funds.': ['drhp'],
    'Contingent liabilities are now mostly bank guarantees.': ['fs26c', 'fs26s', 'fs25'],
    'Profit is not yet turning into cash.': ['fs26c', 'fs25'],
    'Storage equity falls due before listing.': ['bespas', 'bespah', 'drhp'],
    'The Board is the gap a reviewer will see first.': ['drhp'],
    /* Capital and holders */
    'Lock-in.': ['drhp', 'lockin'],
    'Employee options.': ['drhp'],
    'Dividends.': ['drhp'],
    'Company details.': ['drhp'],
    /* Business */
    'Industry backdrop.': ['indpdf', 'drhp'],
    'Strategy as stated.': ['drhp'],
    /* Newer than the DRHP */
    'Audited FY26 accounts signed and in hand': ['fs26c', 'fs26s'],
    'Restated financial information, management draft ready': ['restated'],
    'Industry report, draft v0.1': ['indpdf', 'inddoc'],
    'Due diligence drafts for the five advisers': ['dd1', 'dd2', 'dd3', 'dd4', 'dd5', 'ddtrack'],
    'Data room folder tree and registers': ['dridx'],
    'Bank dates in the next six weeks': ['iobcc', 'iobtl', 'iobadv'],
    'Interest rates and charges': ['iobcc', 'iobtl', 'iobadv'],
    'ICICI overdraft against fixed deposits': ['icicood'],
    'Income tax, assessment year 2022-23': ['fs26c', 'fs26s'],
    'Mayur Dyechem, status to settle': ['fs26c', 'fs26s', 'mayur'],
    'Solar park portfolio, register of 22 Oct': ['parkcap']
  }
};
