/* FIGURES: the numbers that appear on more than one tab, kept in ONE place (added in v16).

   To change a number: edit its v value below, save, reload the page. Every tab that shows it follows,
   and the Figures tab shows where it is used. Do not change the key (the word before the colon).

   v      the value as a plain number, no commas        d      decimals shown (2 gives 448.00)
   label  what the number is                            unit   shown after or before the number
   asof   the date it is true for                       src    where it comes from (Zoho Books first)
   g      the group it is listed under on the Figures tab
   f      only for a worked-out figure: how it is calculated from other figures (edit the figures it uses, not this)

   In the text of a tab a figure is written as two curly brackets around the key. The page swaps in the value.
   Numbers that mean different things in different places (for example the 400 Cr issue size, which is also the
   SEBI minimum offer) are left as plain text on purpose. See README, section "Figures". */
var FIG_GROUPS = [
 ['fy27', 'FY27 so far (Zoho Books, standalone, unaudited)'],
 ['fy26', 'FY26 (Zoho Books, standalone)'],
 ['fy26c', 'FY26 consolidated (audited accounts, report of 8 Sep 2026)'],
 ['bs', 'Balance sheet on 21 Oct 2026 (Zoho Books)'],
 ['ob', 'Order book (MIS dashboard, 21 Oct 2026)'],
 ['cap', 'Shares, promoters and the last private round (Final DRHP)'],
 ['proj', 'Projects, loans and land'],
 ['cl', 'Contingent liabilities (audited accounts, Note 28(i), 31 Mar 2026)']
];
var FIGS = {

 /* ---- FY27 so far (Zoho Books, standalone, unaudited) ---- */
 rev_fy27_21oct: {v:448.00, d:2, label:'Revenue from operations, 1 Apr to 21 Oct 2026', unit:'₹ Cr', asof:'21 Oct 2026', src:'Zoho Books', g:'fy27', note:'The staircase on Plan and targets (percent done, still to book, needed a month) is worked out by hand. Check it after a change.'},
 rev_fy27_23oct: {v:448.11, d:2, label:'Revenue from operations, 1 Apr to 23 Oct 2026', unit:'₹ Cr', asof:'23 Oct 2026', src:'Zoho Books', g:'fy27'},
 rev_h1_fy27: {v:388.36, d:2, label:'Revenue, April to September 2026', unit:'₹ Cr', asof:'30 Sep 2026', src:'Zoho Books', g:'fy27'},
 profit_fy27: {v:112.04, d:2, label:'Profit as booked, 1 Apr to 21 Oct 2026 (before depreciation and income tax)', unit:'₹ Cr', asof:'21 Oct 2026', src:'Zoho Books', g:'fy27'},

 /* ---- FY26 (Zoho Books standalone, DRHP where marked) ---- */
 rev_fy26: {v:403.54, d:2, label:'Revenue from operations, FY26', unit:'₹ Cr', asof:'Year to 31 Mar 2026', src:'Zoho Books', g:'fy26'},
 ebitda_fy26: {v:74.40, d:2, label:'EBITDA excluding other income, FY26', unit:'₹ Cr', asof:'Year to 31 Mar 2026', src:'Zoho Books, worked out', g:'fy26'},
 dep_fy26: {v:9.17, d:2, label:'Depreciation and amortisation, FY26', unit:'₹ Cr', asof:'Year to 31 Mar 2026', src:'Zoho Books (year-end entry)', g:'fy26'},
 pbt_fy26: {v:64.70, d:2, label:'Profit before tax, FY26', unit:'₹ Cr', asof:'Year to 31 Mar 2026', src:'Zoho Books', g:'fy26'},
 pat_fy26: {v:47.58, d:2, label:'Profit after tax, FY26', unit:'₹ Cr', asof:'Year to 31 Mar 2026', src:'Zoho Books', g:'fy26'},
 rev_fy26_cons: {v:400.11, d:2, label:'Revenue from operations, FY26, consolidated', unit:'₹ Cr', asof:'Year to 31 Mar 2026', src:'Audited FY26 consolidated accounts', g:'fy26c'},
 pbt_fy26_cons: {v:63.21, d:2, label:'Profit before tax, FY26, consolidated', unit:'₹ Cr', asof:'Year to 31 Mar 2026', src:'Audited FY26 consolidated accounts', g:'fy26c'},
 pat_fy26_cons: {v:46.49, d:2, label:'Profit after tax, FY26, consolidated', unit:'₹ Cr', asof:'Year to 31 Mar 2026', src:'Audited FY26 consolidated accounts', g:'fy26c'},
 eps_fy26: {v:89.10, d:2, label:'Basic and diluted earnings per share, FY26', unit:'₹', asof:'Year to 31 Mar 2026', src:'Audited FY26 consolidated accounts', g:'fy26c'},
 ta_mar26_cons: {v:237.25, d:2, label:'Total assets, consolidated', unit:'₹ Cr', asof:'31 Mar 2026', src:'Audited FY26 consolidated accounts', g:'fy26c'},
 nw_mar26_cons: {v:149.66, d:2, label:'Equity (net worth), consolidated', unit:'₹ Cr', asof:'31 Mar 2026', src:'Audited FY26 consolidated accounts', g:'fy26c'},
 cash_mar26_cons: {v:1.62, d:2, label:'Cash and cash equivalents, consolidated', unit:'₹ Cr', asof:'31 Mar 2026', src:'Audited FY26 consolidated accounts', g:'fy26c'},
 cfo_fy26_cons: {v:28.99, d:2, label:'Cash from operating activities, FY26, consolidated', unit:'₹ Cr', asof:'Year to 31 Mar 2026', src:'Audited FY26 consolidated accounts', g:'fy26c'},
 nw_mar26: {v:150.75, d:2, label:'Net worth', unit:'₹ Cr', asof:'31 Mar 2026', src:'Zoho Books', g:'fy26'},
 recv_mar26: {v:81.43, d:2, label:'Trade receivables, net of unapplied credits', unit:'₹ Cr', asof:'31 Mar 2026', src:'Zoho Books', g:'fy26'},
 advsup_mar26: {v:39.26, d:2, label:'Advances to suppliers', unit:'₹ Cr', asof:'31 Mar 2026', src:'Zoho Books', g:'fy26'},
 custadv_mar26: {v:57.78, d:2, label:'Customer advances held', unit:'₹ Cr', asof:'31 Mar 2026', src:'Zoho Books', g:'fy26'},

 /* ---- Balance sheet on 21 Oct 2026 (Zoho Books) ---- */
 borrow_21oct: {v:56.99, d:2, label:'Total borrowings', unit:'₹ Cr', asof:'21 Oct 2026', src:'Zoho Books', g:'bs'},
 iobcc_21oct: {v:41.76, d:2, label:'IOB cash credit drawn', unit:'₹ Cr', asof:'21 Oct 2026', src:'Zoho Books', g:'bs'},
 kotakod_21oct: {v:7.76, d:2, label:'Kotak Mahindra Bank overdraft', unit:'₹ Cr', asof:'21 Oct 2026', src:'Zoho Books', g:'bs'},
 custadv_21oct: {v:100.55, d:2, label:'Customer advances held', unit:'₹ Cr', asof:'21 to 23 Oct 2026', src:'Zoho Books', g:'bs'},
 advsup_21oct: {v:142.19, d:2, label:'Advances to suppliers', unit:'₹ Cr', asof:'21 Oct 2026', src:'Zoho Books', g:'bs'},

 /* ---- Order book (MIS dashboard, 21 Oct 2026) ---- */
 ob_price: {v:1126.10, d:2, label:'Total project price, 38 projects', unit:'₹ Cr', asof:'21 Oct 2026', src:'MIS dashboard', g:'ob'},
 ob_billed_fy26: {v:207.61, d:2, label:'Billed in FY26', unit:'₹ Cr', asof:'21 Oct 2026', src:'MIS dashboard', g:'ob'},
 ob_billed_fy27: {v:383.91, d:2, label:'Billed in FY27 so far', unit:'₹ Cr', asof:'21 Oct 2026', src:'MIS dashboard', g:'ob'},
 ob_billed: {f:function(g){ return g('ob_billed_fy26') + g('ob_billed_fy27'); }, how:'billed in FY26 + billed in FY27', d:2, label:'Billed to date', unit:'₹ Cr', asof:'21 Oct 2026', src:'Worked out', g:'ob'},
 ob_open_fy27: {f:function(g){ return g('ob_price') - g('ob_billed_fy26'); }, how:'total price - billed in FY26', d:2, label:'Opening FY27 order book (price less FY26 billing)', unit:'₹ Cr', asof:'21 Oct 2026', src:'Worked out', g:'ob'},
 ob_to_bill: {f:function(g){ return g('ob_price') - g('ob_billed'); }, how:'total price - billed to date', d:2, label:'Still to bill', unit:'₹ Cr', asof:'21 Oct 2026', src:'Worked out', g:'ob', note:'Percentages and gaps quoted next to this number in the text are worked out by hand.'},
 ob_dc_mwp: {v:394.45, d:2, label:'Solar in the order book', unit:'MWp', asof:'21 Oct 2026', src:'MIS dashboard', g:'ob'},
 ob_bess_mwh: {v:302.23, d:2, label:'Storage in the order book', unit:'MWh', asof:'21 Oct 2026', src:'MIS dashboard', g:'ob'},

 /* ---- Shares, promoters and the last private round (Final DRHP) ---- */
 shares_pre: {v:5385500, d:0, label:'Equity shares before the issue', unit:'shares', asof:'31 Mar 2026', src:'Final DRHP', g:'cap'},
 shares_dil: {v:5493210, d:0, label:'Fully diluted shares, including the ESOP pool', unit:'shares', asof:'31 Mar 2026', src:'Final DRHP', g:'cap'},
 rahul_shares: {v:3640950, d:0, label:'Rahul Gupta, shares held', unit:'shares', asof:'31 Mar 2026', src:'Final DRHP', g:'cap'},
 nidhi_shares: {v:544050, d:0, label:'Nidhi Gupta, shares held', unit:'shares', asof:'31 Mar 2026', src:'Final DRHP', g:'cap'},
 prom_shares: {f:function(g){ return g('rahul_shares') + g('nidhi_shares'); }, how:'Rahul Gupta + Nidhi Gupta', d:0, label:'Promoters together, shares held', unit:'shares', asof:'31 Mar 2026', src:'Worked out', g:'cap'},
 rahul_pct: {v:67.61, d:2, label:'Rahul Gupta, holding', unit:'%', asof:'31 Mar 2026', src:'Final DRHP', g:'cap'},
 nidhi_pct: {v:10.10, d:2, label:'Nidhi Gupta, holding', unit:'%', asof:'31 Mar 2026', src:'Final DRHP', g:'cap'},
 prom_pct: {f:function(g){ return g('rahul_pct') + g('nidhi_pct'); }, how:'Rahul Gupta + Nidhi Gupta', d:2, label:'Promoters together, holding', unit:'%', asof:'31 Mar 2026', src:'Worked out', g:'cap', note:'Sentences that quote a post-issue holding (for example 45.0%) are worked out by hand.'},
 price_oct25: {v:1021, d:0, label:'Price per share of the last private placement', unit:'₹', asof:'30 Oct 2025', src:'Audited note and Final DRHP', g:'cap'},

 /* ---- Projects, loans and land ---- */
 plant_loan: {v:60.36, d:2, label:'Factory (container plant): bank term loan', unit:'₹ Cr', asof:'Oct 2026', src:'Techno-economic model and credit deck', g:'proj'},
 plant_equity: {v:25.87, d:2, label:'Factory (container plant): promoter equity', unit:'₹ Cr', asof:'Oct 2026', src:'Techno-economic model and credit deck', g:'proj'},
 plant_cost: {f:function(g){ return g('plant_loan') + g('plant_equity'); }, how:'term loan + promoter equity', d:2, label:'Factory (container plant): project cost', unit:'₹ Cr', asof:'Oct 2026', src:'Worked out', g:'proj', note:'The 70% and 30% shares and the 1.7 times comparison with the Rs 150 Cr allocation are worked out by hand.'},
 pfc_total: {v:237.24, d:2, label:'PFC term loans sanctioned for the two storage projects', unit:'₹ Cr', asof:'9 Jul 2026', src:'Sanction letters', g:'proj'},
 vgf: {v:67.50, d:2, label:'Viability gap funding, not yet received', unit:'₹ Cr', asof:'Oct 2026', src:'Final DRHP and banker deck', g:'proj'},
 land_mwp: {v:1581, d:0, label:'Land bank, 16 parks', unit:'MWp', asof:'Oct 2026', src:'Final DRHP', g:'proj'},

 /* ---- Contingent liabilities (audited accounts, Note 28(i), 31 Mar 2026) ---- */
 cl_total: {v:54.34, d:2, label:'Contingent liabilities, total', unit:'₹ Cr', asof:'31 Mar 2026', src:'Audited FY26, Note 28(i)', g:'cl'},
 cl_bg: {v:33.90, d:2, label:'Of which bank guarantees', unit:'₹ Cr', asof:'31 Mar 2026', src:'Audited FY26, Note 28(i)', g:'cl'},
 cl_servtax: {v:9.72, d:2, label:'Service tax matter (CESTAT)', unit:'₹ Cr', asof:'31 Mar 2026', src:'Audited FY26, Note 28(i)', g:'cl'},

};
