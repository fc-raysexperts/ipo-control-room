/* ---------- DRHP data tab ----------
   Figures are from the Final DRHP (Section numbers in each source line) unless a line says "books".
   "Books" = Zoho Books ledger of Rays Power Experts Limited (standalone), pulled 23 Oct 2026.
   Lines marked "Worked out here" are arithmetic on those figures, not source facts. */
var DD = { shares: FIGN("shares_pre"), dil: FIGN("shares_dil"), prom: FIGN("prom_shares"), issue: 400, eps: FIGN("eps_fy26") };

function ddStats(items, cols){
  var h = '<div class="stats" style="grid-template-columns:repeat(' + (cols || 4) + ',1fr)">';
  items.forEach(function(x){ h += '<div><strong>' + x[0] + '</strong><span>' + x[1] + '</span></div>'; });
  return h + '</div>';
}
function ddTbl(head, rows, note){
  var h = '<div class="box tw"><table><tr>';
  head.forEach(function(x){ h += '<th>' + x + '</th>'; });
  h += '</tr>';
  rows.forEach(function(r){ h += '<tr>'; r.forEach(function(c){ h += '<td>' + c + '</td>'; }); h += '</tr>'; });
  h += '</table></div>';
  if (note) h += '<p class="ddn">' + note + '</p>';
  return h;
}
var DD_TITLES = {};   /* section id -> its heading, used to give each cell of Select Sections its short text */
function ddSec(id, title, lede, body){
  DD_TITLES[id] = title;
  return '<div class="sec" id="dd-' + id + '"><h2>' + title + '</h2>' + (lede ? '<p class="lede">' + lede + '</p>' : '') + body + '</div>';
}
function ddBars(rows, max){
  var h = '<div class="box">';
  rows.forEach(function(r){
    var w = Math.max(2, Math.round(r[1] / max * 100));
    h += '<div class="ddb"><span class="l">' + r[0] + '</span><span class="bar"><b style="width:' + w + '%"></b></span><span class="v">' + (r[2] || fmt(r[1], 1)) + '</span></div>';
  });
  return h + '</div>';
}
/* Documents each single-column point refers to (Google Drive). Data is in js/data/drhp-docs.js, keyed by the point heading.
   A point with no entry shows nothing. Tables with several columns never show document lines. */
function ddDocs(key){
  var r = window.DD_DOCS && DD_DOCS.refs ? DD_DOCS.refs[key] : null;
  if (!r || !r.length) return '';
  var links = r.map(function(k){
    var f = DD_DOCS.files[k];
    if (!f) return '';
    return '<a href="https://drive.google.com/file/d/' + f[1] + '/view" target="_blank" rel="noopener">' + f[0] + '</a>' + (f[2] ? ' <small>' + f[2] + '</small>' : '');
  }).filter(Boolean);
  if (!links.length) return '';
  return '<span class="ddref"><b>Documents referred to:</b> ' + links.join('<span class="ddsep"> · </span>') + '</span>';
}
function ddPt(title, small){ return '<div class="chk"><label><b>' + title + '</b><small>' + small + '</small>' + ddDocs(title) + '</label></div>'; }
function ddH(t){ return '<h3 class="ddh">' + t + '</h3>'; }

function ddPriceRows(){
  var prices = [[1021, 'last placement, Oct 2025'], [1780, '20 times FY26 EPS'], [2000, ''], [2500, ''], [3000, ''], [4000, '']];
  return prices.map(function(p){
    var P = p[0], nw = DD.issue * 1e7 / P, post = DD.shares + nw, mc = post * P / 1e7;
    var pub = nw / post * 100, pr = DD.prom / post * 100, pre = DD.shares * P / 1e7;
    var rule = mc <= 1600 ? (pub >= 25 ? '25% of capital: met' : '25% of capital: short') : (mc <= 4000 ? '₹400 Cr: met by the issue' : '10% of capital');
    return ['₹' + fmt(P, 0) + (p[1] ? '<br><small>' + p[1] + '</small>' : ''), fmt(nw / 1e5, 2), fmt(post / 1e5, 2), fmt(mc, 0), fmt(pub, 1) + '%', fmt(pr, 1) + '%', fmt(pre, 1), fmt(P / DD.eps, 1) + 'x', rule];
  });
}

var DD_CHIPS = [['now', 'What the numbers say'], ['offer', 'The offer'], ['price', 'Price and ownership'], ['objects', 'Objects'], ['capital', 'Capital and holders'],
  ['people', 'Board and advisers'], ['fin', 'Financials'], ['biz', 'Business'], ['bess', 'Storage and subsidiaries'], ['debt', 'Borrowings'],
  ['rpt', 'Related parties'], ['legal', 'Litigation and tax'], ['elig', 'Eligibility and approvals'], ['risk', 'Risk factors'], ['open', 'Open items']];

if (window.DD_NEW && DD_NEW.length) { DD_CHIPS.splice(1, 0, ['new', 'Newer than the DRHP']); }
function ddNewer(){
  if (!window.DD_NEW || !DD_NEW.length) return '';
  var body = '<div class="box ddlist">' + DD_NEW.map(function(x){
    return '<div class="ddi"><b>' + x[0] + '</b><p>' + x[1] + '</p><small>' + x[2] + '</small>' + ddDocs(x[0]) + '</div>';
  }).join('') + '</div>';
  return ddSec('new', 'Newer than the Final DRHP', 'Facts from your recent chats, notes and the lender papers that the DRHP text of 21 October 2026 does not carry. Each is a point to carry into the next draft or to settle first. Plans and working figures are marked as such.', body);
}

function vDrhpData(){
  var h = '<h2>DRHP Data</h2>' +
    '<p class="lede">Everything in the Final DRHP (73 pages, <u>not restated</u>) laid out in the order of its chapters. Where the books of account hold a figure, the books figure is shown with its date. Otherwise the audited accounts come first and then the DRHP. Each past figure appears once. Plans, targets and illustrations are marked as such, and lines headed <b>Worked out here</b> are my arithmetic, not source facts.</p>';

  var stats = ddStats([
    ['₹400 Cr', 'Fresh issue, draft assumption (up to ₹4,000 million). No offer for sale'],
    ['{{shares_pre}}', 'shares before the issue. {{shares_dil}} fully diluted'],
    ['{{prom_pct}}%', 'Promoters: Rahul Gupta {{rahul_pct}}%, Nidhi Gupta {{nidhi_pct}}%'],
    ['₹{{rev_fy26}} Cr', 'FY26 revenue, standalone books (₹400.11 Cr consolidated)'],
    ['₹{{pat_fy26}} Cr', 'FY26 profit after tax, standalone books (₹{{pat_fy26_cons}} Cr consolidated)'],
    ['₹{{ob_price}} Cr', 'order book, 38 projects, 21 Oct 2026. ₹{{ob_to_bill}} Cr still to bill'],
    ['₹{{rev_fy27_23oct}} Cr', 'FY27 revenue, books, 1 Apr to 23 Oct 2026'],
    ['₹{{borrow_21oct}} Cr', 'borrowings, books, 23 Oct 2026. Fixed deposits ₹39.41 Cr']
  ], 4);

  var secs = {};

  /* ---- analysis ---- */
  secs['now'] = ddSec('now', 'What the numbers say', 'Read these first. Each point is worked out from the figures lower on this tab.',
    '<div class="box">' +
    ddPt('The issue price decides who owns the company afterwards.', 'The ₹400 Cr is a fixed amount, so a higher price means fewer new shares. At ₹{{price_oct25}} (the October 2025 placement price) the issue is 39.18 lakh shares, <b>42.1%</b> of the company, and the Promoters fall from {{prom_pct}}% to <b>45.0%</b>. At ₹2,500 it is 16.00 lakh shares, 22.9%, and the Promoters keep <b>59.9%</b>. Every price in the table stays above the 20% minimum Promoter contribution, so the real choice is how much control to give up.') +
    ddPt('Object 1 is larger than the project it funds.', '₹150 Cr from the issue goes to RPE Technologies, but the whole container plant costs ₹{{plant_cost}} Cr, of which the promoter equity need is only ₹{{plant_equity}} Cr and ₹{{plant_loan}} Cr is bank term loan. The ₹150 Cr is <b>1.7 times the project cost</b> and 5.8 times its equity need. The ₹50 Cr bank facility is a draft at 11.5% and not sanctioned, and no bank has appraised the object. Expect SEBI to ask what the extra money buys, so either the plant scope or the amount has to change.') +
    ddPt('Contingent liabilities are now mostly bank guarantees.', 'They are ₹{{cl_total}} Cr at 31 March 2026 (₹97.55 Cr a year earlier), 36% of the March 2026 net worth of ₹{{nw_mar26}} Cr. Bank guarantees are ₹{{cl_bg}} Cr of that, 62%. Everything else is ₹20.44 Cr against ₹86.91 Cr, because the Mayur Dyechem claim fell from ₹23.95 Cr to ₹10.13 Cr, the service tax matter from ₹42.11 Cr to ₹{{cl_servtax}} Cr and the AY 2022-23 income tax demand from ₹20.48 Cr to nil. The auditors have asked about each fall, so the orders behind them need to be in the data room.') +
    ddPt('Profit is not yet turning into cash.', 'Operating cash flow was ₹29.0 Cr in FY26 against profit after tax of ₹{{pat_fy26_cons}} Cr (62%), and ₹8.82 Cr against ₹25.88 Cr in FY25 (34%). Customer advances of ₹{{custadv_21oct}} Cr on 23 October are funding the work, while ₹{{advsup_21oct}} Cr had been advanced to suppliers on 21 October. Invoices more than 180 days old were ₹16.37 Cr at 30 September, 26% of invoices outstanding.') +
    ddPt('Concentration is the first investor question.', 'Wonder Cement was 36.4% of FY26 revenue and is 40.2% of the order book. The top five customers were 69.4% of revenue and the top ten 83.1%. Waaree supplied 39.4% of purchases and the top five suppliers 54.5%. Soltown Infra, a Promoter-linked customer, was 4.0% of revenue.') +
    ddPt('Storage equity falls due before listing.', 'The two battery projects need <b>₹79.07 Cr</b> of equity from the Company (₹48.01 Cr and ₹31.06 Cr) and Surpura must be commissioned by 1 March 2027. The DRHP says the issue will not close before then, so the money has to come from internal accruals and lenders. The ₹{{vgf}} Cr viability gap grant has not been received and the PFC loan agreements are still drafts.') +
    ddPt('FY27 is already bigger than FY26, but its profit is before year-end entries.', 'Revenue to 23 October is ₹{{rev_fy27_23oct}} Cr against ₹{{rev_fy26}} Cr for the whole of FY26. The ₹111.94 Cr profit in the books carries <u>no depreciation and no income tax</u> yet. FY26 booked ₹{{dep_fy26}} Cr of depreciation and ₹17.11 Cr of tax (26.5% of profit before tax) in the March quarter, so the year-end profit will be lower than the figure now showing.') +
    ddPt('The Board is the gap a reviewer will see first.', 'Four Directors, two of them independent. The Nomination and Remuneration Committee needs at least three non-executive Directors, so one more is needed, and the key managerial personnel list shows no Chief Financial Officer. The policies the Listing Regulations require are still to be adopted before the Red Herring Prospectus.') +
    '</div>');

  secs['new'] = ddNewer();

  /* ---- the offer ---- */
  secs['offer'] = ddSec('offer', 'The offer', 'Section IV and Section VIII of the DRHP.',
    ddTbl(['Item', 'Detail'], [
      ['Type and size', 'Fresh Issue by the Company of equity shares of face value ₹10, aggregating up to ₹4,000 million (₹400 Cr). This is a draft assumption.'],
      ['Method', 'Book building under Regulation 6(1) of the SEBI ICDR Regulations. There is no minimum QIB allocation.'],
      ['Allocation of the Net Offer', 'QIBs not more than 50% (up to 60% of it to Anchor Investors at a minimum bid of ₹100 million each, 5% of the rest for mutual funds). NIIs not less than 15% (one-third for bids above ₹2 lakh and up to ₹10 lakh, two-thirds above ₹10 lakh). RIIs not less than 35% (bids up to ₹2 lakh).'],
      ['Price band', 'Cap Price not above 120% of Floor Price, announced at least two working days before opening. Issue open 3 to 10 working days.'],
      ['Minimum bid', 'A lot worth ₹14,000 to ₹15,000, and multiples after that. Demat only.'],
      ['Minimum subscription', '90% of the Fresh Issue, failing which the application money is refunded.'],
      ['Pre-issue placement', 'Up to 20% of the Fresh Issue, and the Fresh Issue is reduced by the amount placed.'],
      ['Shares before the issue', '{{shares_pre}} (nominal value ₹5,38,55,000). Fully diluted {{shares_dil}}, which includes an option pool of about 1,07,710 shares (1.96%).'],
      ['Listing', 'BSE and NSE, trading to start by the third working day after the issue closes (T+3).'],
      ['Other', 'No green shoe. No grading. Expected to be underwritten by the BRLM and the Syndicate. The objects have not been appraised by a bank or financial institution. A SEBI-registered monitoring agency is needed because the Fresh Issue is above ₹100 Cr. No exemption sought from SEBI.']
    ]));

  /* ---- price and ownership ---- */
  secs['price'] = ddSec('price', 'Price and ownership after the issue', 'Worked out here. A fixed ₹400 Cr fresh issue on {{shares_pre}} shares, with the Promoters at {{prom_shares}} shares. These are illustrations, not a valuation. The DRHP shows the same six prices across two tables.',
    ddTbl(['Price per share', 'New shares (lakh)', 'Shares after (lakh)', 'Value after, ₹ Cr', 'Public holds', 'Promoters hold', 'Value before, ₹ Cr', 'Price over FY26 EPS ₹{{eps_fy26}}', 'Minimum public offer'], ddPriceRows(),
      'Rule 19(2)(b) of the SCRR as amended in March 2026: value after the issue up to ₹1,600 Cr needs 25% of capital offered to the public, ₹1,600 Cr to ₹4,000 Cr needs at least ₹400 Cr, and above ₹4,000 Cr up to ₹50,000 Cr needs 10%. The Fresh Issue alone meets it at every price shown. The October 2025 price of ₹{{price_oct25}} gives a value before the issue of ₹549.86 Cr, 11.5 times FY26 EPS.'));

  /* ---- objects ---- */
  secs['objects'] = ddSec('objects', 'Objects of the issue', 'Section IV. Amounts are gross, before issue expenses. General corporate purposes are 12.5% of the issue against a 25% cap.',
    ddTbl(['Object', '₹ Cr', 'Share', 'What the DRHP gives', 'Readiness'], [
      ['1. Investment in RPE Technologies for a battery container plant of about 3 GWh a year', '150', '37.5%', 'Project cost ₹{{plant_cost}} Cr: bank term loan ₹{{plant_loan}} Cr and promoter equity ₹{{plant_equity}} Cr. Built-up area 5,280 sq m. DSCR 3.24 average and 2.79 minimum. Project IRR 32.84%, payback 4 years, fixed asset cover 1.33. The Company has lent ₹10.60 Cr so far and holds equity of ₹0.01 Cr. First demand: about 120 MWh for Surpura, 170 MWh for Heerapura and 150 to 200 MWh in the order book.', '<span class="pill bad">Loan not sanctioned</span> Draft ₹50 Cr facility at 11.5%'],
      ['2. Infrastructure at the Company’s solar parks', '110', '27.5%', 'Internal roads, sub-station bays, transmission lines, land development and fencing for parks in development. Land must be owned or leased long term before funds are used in a park.', '<span class="pill warn">No cost split</span> The DRHP gives no park-wise amounts'],
      ['3. Working capital', '90', '22.5%', 'At 31 March 2026: trade receivables ₹{{recv_mar26}} Cr, advances to suppliers ₹{{advsup_mar26}} Cr, less customer advances ₹{{custadv_mar26}} Cr.', '<span class="pill info">Needs a gap calculation</span> Tie it to the bank appraisal'],
      ['4. General corporate purposes', '50', '12.5%', 'Up to ₹500 million for strategic initiatives, capital expenditure, exigencies, brand building and operating expenses.', '<span class="pill ok">Within the 25% cap</span>'],
      ['<b>Total</b>', '<b>400</b>', '<b>100%</b>', '', '']
    ], 'Pending use, funds go to scheduled commercial banks. A monitoring agency reports each quarter. A change of object needs a special resolution and an exit offer. No bridge loan is repaid from the proceeds and none of the objects repays debt.') +
    ddH('Order book by park, 21 October 2026 (₹ Cr)') +
    ddBars([['Dechu', 296.3], ['SS Nagar', 257.9], ['Lunkaransar', 129.4], ['Pugal', 104.3], ['Kolayat', 92.0], ['Jasrasar', 81.4], ['Heerapura', 58.0], ['Surpura', 43.0], ['Bhamatsar', 40.6], ['Panchu', 21.0], ['Gajner', 2.3]], 296.3) +
    '<p class="ddn">These park values are rounded and add up to ₹1,126.2 Cr. Heerapura and Surpura are also the sites of the two storage projects. Dechu and SS Nagar together are 49% of the order book.</p>');

  /* ---- capital and holders ---- */
  secs['capital'] = ddSec('capital', 'Capital structure and shareholders', 'Section IV. Securities premium was ₹46.41 Cr in the books at 31 March 2026 and paid-in capital ₹51.79 Cr.',
    ddH('How the share capital grew') +
    ddTbl(['Date', 'What happened', 'Shares', 'Price, ₹', 'Total shares after'], [
      ['4 Mar 2011', 'Subscribers to the Memorandum: Rahul Gupta 7,000 and Nidhi Gupta 3,000', '10,000', '10', '10,000'],
      ['30 Sep 2014', 'Bonus issue of 449 shares for each share held', '44,90,000', 'Nil', '45,00,000'],
      ['2024', 'Promoters transfer 3,15,000 shares in three transfers (7.00% of the shares then in issue) to non-promoter investors, including Valueworth Advisors LLP', '3,15,000', '88.89, 89.90 and 111.11', 'No change'],
      ['11 Jul 2024', 'Private placement, ₹20.28 Cr', '5,96,500', '340', '50,96,500'],
      ['30 Oct 2025', 'Private placement, ₹29.51 Cr, to a Promoter Group member and a non-promoter investor', '2,89,000', '{{price_oct25}}', '{{shares_pre}}']
    ], 'July 2024 allottees: Moheet Vinod Kumar Agrawal 59,000; Nexta Enterprises LLP 59,000; Vineet Arora 29,500; Lalit Dua 74,000; Vikasa India EIF I Fund 74,000; Shreesumna Trade LLP 1,48,000; Ajay T. Jaisinghani 59,000; Reina R. Jaisinghani 89,000; Arunabh Mohanty 5,000.') +
    ddH('Who holds the shares today') +
    ddTbl(['Holder', 'Shares', 'Share of capital'], [
      ['Rahul Gupta (Promoter, Managing Director)', '{{rahul_shares}}', '{{rahul_pct}}%'],
      ['Nidhi Gupta (Promoter, Whole-time Director)', '{{nidhi_shares}}', '{{nidhi_pct}}%'],
      ['<b>Promoters together</b>', '<b>{{prom_shares}}</b>', '<b>{{prom_pct}}%</b>'],
      ['Non-promoter holders: Valueworth Advisors LLP, Shreesumna Trade LLP, Suryaprakash Gupta, Reina Jaisinghani, Vikasa India EIF I Fund, Ajay Jaisinghani, Moheet (Mohit) Agrawal, Nexta Enterprises LLP, Barclays Wealth Trustees and others', '12,00,500', '22.29%'],
      ['<b>Total</b>', '<b>{{shares_pre}}</b>', '<b>100.00%</b>']
    ]) +
    '<div class="box" style="margin-top:14px">' +
    ddPt('Lock-in.', 'Promoters must hold at least 20% of the post-issue capital as minimum contribution, locked in for 18 months from allotment. Their excess shares and all other pre-issue shares are locked in for six months. Shares allotted in the last year below the issue price, and bonus shares from revaluation reserves, do not count towards the contribution. Promoter personal guarantees to lenders are not a pledge of shares.') +
    ddPt('Employee options.', 'About 1,07,710 shares (1.96%) are reserved for the employee stock option plan. There are no other convertible instruments at the Company level. The optionally convertible debentures sit in subsidiaries.') +
    ddPt('Dividends.', 'None declared in FY24, FY25, FY26 or the six months to 30 September 2026, and no formal dividend policy has been adopted. Lender covenants may limit dividends.') +
    ddPt('Company details.', 'Incorporated 8 March 2011 at Jaipur as Rays Power Experts Private Limited, converted to a public company on 4 December 2024. CIN U40106RJ2011PLC034452. Registered office: 4th Floor, Sheel Mohar Plaza, Yudhister Marg, C Scheme, Jaipur 302001. Registrar of Companies, Jaipur. Website www.raysexperts.com. A plot at C-11, Metro Enclave, Jaipur is agreed to be bought for ₹13.54 Cr (token ₹51 lakh paid) as the new corporate office and to be offered as collateral to IOB.') +
    '</div>');

  /* ---- people ---- */
  secs['people'] = ddSec('people', 'Board, management and advisers', 'Section IV and Section V. Ages are as on the date of the DRHP and joining dates are from payroll records.',
    ddH('Board of Directors') +
    ddTbl(['Name', 'Role', 'DIN', 'Age', 'On the Board since', 'Shares'], [
      ['Rahul Gupta', 'Managing Director, Promoter', '02585172', '40', 'Director 8 Mar 2011, Managing Director 8 May 2025', '{{rahul_shares}} ({{rahul_pct}}%)'],
      ['Nidhi Gupta', 'Whole-time Director, Promoter', '03354277', '35', 'Director 8 Mar 2011, Whole-time Director 8 May 2025', '{{nidhi_shares}} ({{nidhi_pct}}%)'],
      ['Jai Shanker Prasad Bansal', 'Independent Director', '00022071', '67', '8 May 2025', 'None'],
      ['Satya Narayan Vijayvergiya', 'Independent Director', '03185976', '72', '30 Sep 2024', 'None']
    ]) +
    '<details><summary>Director profiles</summary><ul>' +
    '<li><b>Rahul Gupta.</b> B.Tech from an IIT, over 14 years in renewable energy. Co-founded Arin Power, Arka Power and Go-Blu EV and is a director of each.</li>' +
    '<li><b>Nidhi Gupta.</b> B.Tech in Computer Science, Rajasthan Technical University (2012), over 13 years in renewable energy. Director of Mighty Avengers Solar Private Limited.</li>' +
    '<li><b>Jai Shanker Prasad Bansal.</b> M.Com, Fellow of the ICAI and Associate of the ICSI, over 39 years in oil and gas, cement and machinery. Reliance Industries 1998 to 2019 (Senior Executive Vice President, Commercial), then CEO of the Samta Group (Africa) mining division 2019 to 2021.</li>' +
    '<li><b>Satya Narayan Vijayvergiya.</b> B.E. Electronics and Communication (1975), M.Tech in Nuclear Instrumentation from the BARC Training School, over 40 years in technology and strategy. BARC 1975 to 1985, General Manager of Rajasthan Electronics &amp; Instruments 1985 to 2006, Chief Technology Mentor and Director at Genus Power Infrastructures from 2006.</li>' +
    '</ul></details>' +
    ddH('Key managerial personnel and senior management') +
    ddTbl(['Name', 'Designation', 'Age', 'Joined'], [
      ['Rahul Gupta', 'Managing Director', '40', '1 Apr 2011'],
      ['Nidhi Gupta', 'Whole-time Director', '35', '1 Apr 2011'],
      ['Babu Lal Sharma', 'Company Secretary and Compliance Officer (A52487)', '35', '16 Jan 2025'],
      ['Dinesh Gupta', 'Head of Liaisoning', '55', '6 Feb 2012'],
      ['Seema Sharma', 'Head of Human Resources', '45', '23 May 2016'],
      ['Rajesh Tomar', 'General Manager, Sales', '61', '10 Jun 2024'],
      ['Deepak Dimri', 'Head of Sales', '49', '1 Aug 2024'],
      ['Sachin Bhatia', 'Head of Marketing', '49', '1 Feb 2025']
    ], 'Payroll covered 168 employees in May 2026. None of the senior team is known to be related to a Director. The Board has an Audit, a Nomination and Remuneration, a Stakeholders Relationship and a Corporate Social Responsibility Committee.') +
    ddH('Auditors, bankers and other advisers') +
    ddTbl(['Role', 'Who'], [
      ['Statutory auditor', 'R. Mohnot &amp; Co. LLP, Chartered Accountants, FRN 001654C/C400008, partner Vijay Kumar Bijaka. Appointed 30 Sep 2025 for five years. Peer-reviewed.'],
      ['Auditor for FY24', 'Ram Naresh &amp; Co., FRN 014379C. Report signed 15 Sep 2024 and records that the accounting software did not run its audit trail (edit log) through the year. FY25 and FY26 reports are unmodified.'],
      ['Cost auditor and internal auditor', 'K G Goyal &amp; Co (cost). Prasanna A Tilak (internal).'],
      ['Bankers', 'Indian Overseas Bank, Kotak Mahindra Bank, ICICI Bank (overdraft account, and account bank for the battery projects), State Bank of India (current account).'],
      ['Credit rating', 'CRISIL BBB/Stable, upgraded from BBB-.'],
      ['Monitoring agency', 'To be appointed.'],
      ['Not yet named in the DRHP', 'BRLM, Syndicate, legal counsel to the issue, Registrar to the issue and the industry report agency.']
    ]));

  /* ---- financials ---- */
  secs['fin'] = ddSec('fin', 'Financials', 'Section IV and Section VI. FY24 and FY25 are audited standalone accounts. FY26 is shown twice because FY26 is the first consolidated year: the books are standalone and unaudited, the annual report is consolidated. None of it is restated. The FY26 line-by-line detail, customers and suppliers are on the FY26 Review tab.',
    ddTbl(['₹ Cr', 'FY24', 'FY25', 'FY26 books, standalone', 'FY26 annual report, consolidated'], [
      ['Revenue from operations', '44.33', '133.51', '{{rev_fy26}}', '400.11'],
      ['EBITDA, excluding other income', '4.89', '37.83', '{{ebitda_fy26}}', ''],
      ['EBITDA margin', '11.0%', '28.3%', '18.4%', ''],
      ['Depreciation', '1.24', '2.06', '{{dep_fy26}}', ''],
      ['Finance cost', '0.27', '0.64', '2.16', ''],
      ['Other income', '0.51', '1.04', '1.63', ''],
      ['Profit before tax', '3.89', '36.17', '{{pbt_fy26}}', '63.21'],
      ['Tax', '1.11', '10.29', '17.11', ''],
      ['<b>Profit after tax</b>', '<b>2.78</b>', '<b>25.88</b>', '<b>{{pat_fy26}}</b>', '<b>{{pat_fy26_cons}}</b>'],
      ['Profit after tax margin', '6.3%', '19.4%', '11.8%', '11.6%'],
      ['Basic earnings per share, ₹', '6.18', '52.48', '', '{{eps_fy26}}']
    ], 'FY24 figures are the comparatives in the FY25 audited accounts, which regrouped some items. As first reported, FY24 revenue was ₹43.61 Cr, other income ₹1.23 Cr, operating cash flow ₹7.11 Cr and total assets ₹50.70 Cr. FY26 earnings per share is consolidated profit after tax over 52.17 lakh weighted shares. Revenue grew about 1.3 times in FY24, 3.0 times in FY25 and 3.0 times in FY26. The FY26 margin fell because EPC supply was 88.9% of revenue.') +
    ddH('Balance sheet and ratios') +
    ddTbl(['', '31 Mar 2024', '31 Mar 2025', '31 Mar 2026', '30 Sep 2026'], [
      ['Net worth, ₹ Cr', '30.00', '75.05', '{{nw_mar26}}', '237.58'],
      ['Total borrowings, ₹ Cr', '4.58', '6.51', '30.20', '57.86'],
      ['Debt to equity', '0.15x', '0.09x', '0.20x', '0.24x'],
      ['Total assets, ₹ Cr', '50.44', '97.83', '253.06', '480.87'],
      ['Trade receivables, ₹ Cr', '23.57', '40.98', '{{recv_mar26}}', ''],
      ['Net asset value per share, ₹', '66.67', '147.25', '279.93', ''],
      ['Return on net worth', '9.3%', '34.5%', '31.6%', ''],
      ['EBITDA over finance cost', '18.1x', '59.1x', '34.4x', ''],
      ['Net cash from operations, ₹ Cr', '6.83', '8.82', '29.0 (consolidated)', ''],
      ['Net cash used in investing, ₹ Cr', '(3.57)', '(29.80)', '', ''],
      ['Net cash from (used in) financing, ₹ Cr', '(4.04)', '20.46', '', '']
    ], 'The 30 September 2026 net worth carries profit for the half-year before depreciation and income tax, which the Company books at year end. Capitalisation at 30 September 2026: borrowings ₹57.86 Cr, equity share capital ₹5.39 Cr, other equity ₹232.19 Cr, total equity ₹237.58 Cr, total capitalisation ₹295.44 Cr.') +
    ddH('FY27 so far') +
    '<div class="box"><p>Books, standalone and unaudited: revenue <b>₹{{rev_fy27_23oct}} Cr</b> from 1 April to 23 October 2026, gross profit ₹131.12 Cr (29.3%) and profit as booked ₹111.94 Cr, <u>before depreciation and income tax</u>. For the half-year to 30 September the DRHP gives revenue ₹{{rev_h1_fy27}} Cr (5.3 times the ₹73.38 Cr of H1 FY26) and EBITDA ₹88.98 Cr (22.9%). Revenue by quarter is on the FY26 Review tab.</p></div>');

  /* ---- business ---- */
  secs['biz'] = ddSec('biz', 'Business', 'Section V. Figures as at 21 October 2026 unless stated.',
    ddStats([['1,412 MWp', 'executed in total, for over 400 customers'], ['{{land_mwp}} MWp', 'land bank, 16 parks'], ['630 MWp', '7 operating parks, 19 projects, 1,223.8 acres'], ['951 MWp', '9 parks in development']], 4) +
    ddStats([['141 plants', '283.33 MW AC under O&amp;M, five parks'], ['{{ob_dc_mwp}} MWp', 'solar in the order book'], ['{{ob_bess_mwh}} MWh', 'storage in the order book'], ['125 MW / 250 MWh', 'two storage contracts, about ₹33 Cr a year']], 4) +
    ddH('Order book') +
    ddTbl(['Item', 'Value'], [
      ['Projects and total price', '38 projects, ₹{{ob_price}} Cr'],
      ['Billed to date', '₹{{ob_billed}} Cr (52.5%)'],
      ['Still to bill', '₹{{ob_to_bill}} Cr'],
      ['Opening FY27 order book', '₹{{ob_open_fy27}} Cr'],
      ['Customer advances held', '₹{{custadv_21oct}} Cr (books, 23 Oct)'],
      ['Largest customer', 'Wonder Cement, 40.2% of order price'],
      ['Top five by order price', 'Wonder Cement, JSW Green Energy, Uttam Strips, RVUNL and BKT, 67.0%']
    ]) +
    ddH('Revenue by type, FY26 (books)') +
    ddBars([['EPC supply of goods', 358.76, '358.76 · 88.9%'], ['EPC services', 22.33, '22.33 · 5.5%'], ['Park development', 14.44, '14.44 · 3.6%'], ['Operation and maintenance', 3.81, '3.81 · 0.9%'], ['Grid connectivity', 2.02, '2.02 · 0.5%'], ['Plot lease', 1.01, '1.01 · 0.3%'], ['Generation, rooftop and other', 1.17, '1.17 · 0.3%']], 358.76) +
    '<p class="ddn">EPC supply and services together are 94.4% of revenue. With park development and rooftop the EPC-linked total is 98.1%.</p>' +
    ddH('Receivables') +
    ddTbl(['₹ Cr', '31 Mar 2026', '30 Sep 2026'], [
      ['Invoices up to 180 days old', '28.76', '46.09'],
      ['Invoices more than 180 days old', '17.14 (37%)', '16.37 (26%)'],
      ['Total invoices outstanding', '45.89', '62.46'],
      ['Other receivable balances, net', '35.54', '19.94']
    ], 'Ageing is from the receivables ageing report, counted from the invoice date. Receivables of ₹{{recv_mar26}} Cr at 31 March 2026 are about 74 days of FY26 revenue. Brokerage and commission were ₹4.07 Cr in FY26 and balances written off ₹2.90 Cr.') +
    '<div class="box" style="margin-top:14px">' +
    ddPt('Industry backdrop.', 'India had about 533 GW of installed power capacity in March 2026, of which solar was about 150 GW. Peak demand of 245 GW is expected to reach 335 to 345 GW by FY31, and the national target is 500 GW of non-fossil capacity by 2030 (CRISIL, as quoted in other issuers’ offer documents).') +
    ddPt('Strategy as stated.', 'Complete the nine parks in development, commission Heerapura and Surpura and bid for more storage, build the 3 GWh container plant, grow O&amp;M beyond 141 plants, widen the customer and supplier base, tighten working capital, and move to Ind AS with a stronger Board before listing. These are plans and may change.') +
    '</div>');

  /* ---- storage + subsidiaries ---- */
  secs['bess'] = ddSec('bess', 'Storage projects and subsidiaries', 'Section V and Section VI. The total cost of the two storage projects is ₹316.31 Cr: PFC debt ₹{{pfc_total}} Cr (75%) and Company equity ₹79.07 Cr.',
    ddTbl(['', 'Heerapura', 'Surpura'], [
      ['Project company', 'RPE Energy Reserve Private Limited', 'Rays O&amp;M Experts Private Limited'],
      ['Location and capacity', 'Heerapura, Jaipur. 75 MW / 150 MWh', 'Surpura, Jodhpur. 50 MW / 100 MWh'],
      ['Offtaker', 'RVUNL', 'NTPC Vidyut Vyapar Nigam'],
      ['Fixed tariff, per MW per month', '₹2.21 lakh', '₹2.18 lakh'],
      ['Annuity, derived', 'About ₹19.9 Cr a year', 'About ₹13.1 Cr a year'],
      ['PFC loan, sanction of 9 Jul 2026', '₹143.74 Cr', '₹93.50 Cr'],
      ['Company equity', '₹48.01 Cr', '₹31.06 Cr'],
      ['Customs benefit under MOOWR, planned', '₹36.90 Cr', '₹28.27 Cr'],
      ['Battery supply', 'CATL letter of intent, 30 containers', 'CATL letter of intent, 20 containers'],
      ['Key dates', 'Owner’s engineer appointed 24 Sep 2026 (Shreyas Dongaokar)', 'Award 5 Jul 2025, agreement effective 29 Aug 2025, <b>commissioning due 1 Mar 2027</b>. Owner’s engineer appointed 24 Sep 2026 (Aryavrat Pandey)']
    ], 'PFC loans carry a six-month moratorium and 12-year repayment. Draft agreements, borrower and promoter undertakings were circulated on 19 October 2026 by Singhania &amp; Partners LLP, counsel to PFC, and are unsigned. Viability gap funding of ₹{{vgf}} Cr has not been received. CATL letter of intent of 12 May 2026: 50 containers of 5.664 MWh at USD 68.5 per kWh FOB, price under negotiation. Payment security is a 12-month letter of credit. Account bank is ICICI Bank.') +
    ddH('Subsidiaries and what the Company has put in (books, 21 Oct 2026)') +
    ddTbl(['Subsidiary', 'CIN', 'Equity, ₹ Cr', 'Debentures, ₹ Cr', 'Loan, ₹ Cr'], [
      ['Rays O&amp;M Experts Private Limited (Surpura project), incorporated 23 Jan 2025', 'U42201RJ2025PTC099566', '8.11', '7.79 (9.5% OCD, allotted 5 Sep 2026)', '15.27'],
      ['RPE Energy Reserve Private Limited (Heerapura project)', 'U27200RJ2025PTC100331', '12.47 (issued on conversion of a loan)', 'Up to 11.98', '23.49'],
      ['RPE Technologies Private Limited, formerly RPE Energy Reserve 2 (container plant)', 'U27200RJ2025PTC104445', '0.01', '', '10.60'],
      ['<b>Total in the three project companies</b>', '', '<b>20.59</b>', '<b>19.77</b>', '<b>49.36</b>']
    ], 'Also subsidiaries: Rays Rooftop SPV Private Limited (U35105RJ2025PTC099585, paid-in capital ₹0.01 Cr), Rays Experts Foundation (U88900RJ2025NPL106214, non-profit, investment ₹0.05 Cr) and Arin Power Ltd, United Kingdom (company no. 14343932, 68% held, advances by the Company to be refunded). The other shares in Rays O&amp;M Experts and RPE Energy Reserve are one nominee share each, held for the Company by Nidhi Gupta. Rahul Gupta and Nidhi Gupta are the directors of both. FY26 is the first consolidated year.'));

  /* ---- debt ---- */
  secs['debt'] = ddSec('debt', 'Borrowings and lenders', 'Section VI. Outstanding balances are from the books on 23 October 2026. The sanction terms are from the DRHP.',
    ddTbl(['Lender and facility', 'Limit', 'Outstanding, ₹ Cr', 'Security and terms'], [
      ['Indian Overseas Bank, cash credit and non-fund (sanctioned 1 Dec 2025)', '₹50 Cr cash credit, ₹25 Cr non-fund', '{{iobcc_21oct}} (84% of the cash credit)', 'FDs of ₹23 Cr, Promoter personal guarantees. Enhancement to ₹150 Cr requested and needs ₹18.75 Cr more collateral'],
      ['Indian Overseas Bank, term loan (ECLGS 5.0)', '₹6.02 Cr', '6.02', 'Monthly instalment ₹12.54 lakh'],
      ['Kotak Mahindra Bank, fund-based and non-fund', '₹27 Cr (₹15 Cr fund-based, ₹12 Cr non-fund)', '{{kotakod_21oct}} (52% of the fund-based limit)', 'FD liens of ₹3.50 Cr and ₹1.00 Cr, Promoter guarantees. First pari passu charge due within 90 days, ROC filing within 30 days'],
      ['ICICI Bank, vehicle loans (four)', '', '1.45', 'Hypothecation of vehicles'],
      ['ICICI, HDFC, Axis and SBI, bank guarantee lines', '', '9.24 of guarantees used (non-fund)', ''],
      ['<b>Total borrowings</b>', '<b>Bank limits ₹102 Cr</b>', '<b>{{borrow_21oct}}</b>', 'Fixed deposits ₹39.41 Cr']
    ], 'Debt to equity was 0.20x at 31 March 2026 on net worth of ₹{{nw_mar26}} Cr. The PFC loans of ₹{{pfc_total}} Cr are sanctioned but not drawn. The earlier SBI one-time settlement (2020, ₹7.09 Cr paid, no-dues letter April 2022) is the only default or settlement on record.') +
    '<div class="box" style="margin-top:14px">' +
    ddPt('Covenants to expect.', 'Prior lender consent for an IPO, a change of shareholding or control, any change in capital structure and issue of shares to new holders. Limits on dividends, further borrowing, charges and loans to subsidiaries. Financial covenants on debt service, current ratio and leverage. Events of default, cross-default and recall rights. Personal guarantees and any lien on Promoter shares. Lender consents are to be sought before filing.') +
    '</div>');

  /* ---- related parties ---- */
  secs['rpt'] = ddSec('rpt', 'Related parties and group companies', 'Section V and Section VI. Rays Power Infra Limited has a similar name and is <u>not related</u> to the Company.',
    ddTbl(['Party', 'Link', 'FY26 dealing with the Company'], [
      ['Soltown Infra Private Limited (U40106RJ2021PTC076784)', 'Rahul Gupta holds 65%', 'Customer. Sales ₹16.28 Cr, 4.0% of revenue'],
      ['Cyrun Infra Projects LLP (LLPIN AAO-1459)', 'Promoter-owned', 'Supplier. Purchases ₹8.07 Cr'],
      ['Mighty Avengers Solar Private Limited (U40106RJ2016PTC049282)', 'Promoter-owned. Nidhi Gupta is a director', 'None. Revenue ₹4.44 Cr, ₹2.31 Cr and ₹4.57 Cr in FY22 to FY24; profit after tax ₹0.07 Cr and ₹0.19 Cr in FY23 and FY24'],
      ['Kinera Mobility Private Limited (U77100RJ2024PTC095163)', 'Director in common. Linked to the Ramgarh connectivity', 'None'],
      ['Arka Energy AB, Sweden', 'Rahul Gupta is the beneficial owner', 'None'],
      ['Subsidiaries', 'Wholly owned, except Arin Power (68%)', 'Equity ₹20.59 Cr, debentures ₹19.77 Cr, loans ₹49.36 Cr outstanding. Eliminated on consolidation except Arin Power'],
      ['Promoters', 'Guarantees', 'Personal guarantees for IOB and Kotak facilities, no consideration paid']
    ], 'The Promoters have given no non-compete undertaking, and Soltown, Cyrun and Mighty Avengers work in connectivity, infrastructure or solar generation. Soltown’s connectivity dispute with the Central Transmission Utility was decided in its favour. The Company’s list of related parties for 2025-26 has 21 entries, including Promoter relatives Rajendra Prasad Gupta, Sharda Gupta and Neha Gupta, Rays Rooftop Private Limited, Arin Power Limited, Renaus Power PTY Limited, Kianera Creations, Hopper Energy, Agrasen Prime Overseas, GMG Technologies and SKY Consulting.'));

  /* ---- litigation ---- */
  secs['legal'] = ddSec('legal', 'Litigation, tax and contingent liabilities', 'Section VI and Section VII. The materiality threshold is <b>₹1.75 Cr</b>, the lowest of 2% of revenue (₹8.07 Cr), 2% of net worth (₹3.02 Cr) and 5% of three-year average profit before tax (₹1.75 Cr on ₹34.92 Cr). The same threshold applies to creditors.',
    ddTbl(['Matter', 'Forum', 'Amount', 'Position'], [
      ['Mayur Dyechem Intermediates, claim against the Company', 'Arbitration, seat Jaipur', '₹10.13 Cr as a claim not acknowledged as debt (₹23.95 Cr in FY25)', '<span class="pill warn">Status to settle</span> The Company letter of 18 Oct 2026 says the arbitration is pending. The DRHP text says an award under section 34 challenge (about ₹13.40 Cr with interest)'],
      ['Rajasthan State Mines and Minerals (RSMML) against the Company', 'Commercial Court, Udaipur', 'Suit ₹19.92 Cr. Company counter-claim ₹8.20 Cr', 'Pending'],
      ['Lohia group, three arbitrations', 'Delhi High Court, OMP (COMM) 550/2025 and 566/2025', 'To confirm', 'Awards of 24 Aug 2025 in the Company\'s favour, challenged by the Lohia entities. Pending'],
      ['Reliance Commercial Finance', 'NCLT', '', 'Pending'],
      ['KPMG, Project Gemini', 'Dispute over a 50% advance invoice', 'To confirm', 'Under discussion'],
      ['Arin Power Ltd (UK subsidiary)', 'Adjudication', 'About £89,000', 'Plus an indemnity dispute with the former chief executive, Stephen Kemp'],
      ['Service tax', 'CESTAT', '₹{{cl_servtax}} Cr (₹42.11 Cr in FY25)', 'Pending']
    ]) +
    ddH('Tax matters') +
    ddTbl(['Assessment year', 'Amount', 'Position'], [
      ['2017-18', '₹2.48 Cr', 'Tribunal remanded on 18 Mar 2025. Penalty appeal before the Commissioner (Appeals)'],
      ['2018-19', 'Nil at 31 Mar 2026 (₹0.10 Cr a year earlier)', 'Audited Note 28(i)'],
      ['2022-23', 'Nil at 31 Mar 2026 (₹20.48 Cr a year earlier)', 'Audited Note 28(i). The Commissioner (Appeals), NFAC, is reported to have allowed the appeal in full on 15 Jul 2026. <span class="pill warn">Order not yet in the data room</span>'],
      ['2021-22', '', 'Notice under section 148'],
      ['2020-21', '₹1.5 lakh', 'Penalty'],
      ['2024-25', '', 'Scrutiny assessment'],
      ['GST', '', 'Notice on input tax credit claimed wrongly in FY2022-23'],
      ['ESIC', '', 'Case pending']
    ]) +
    ddH('Contingent liabilities, 31 March 2026 (audited)') +
    ddTbl(['Item', '31 Mar 2026', '31 Mar 2025'], [
      ['Bank guarantees given by banks on behalf of the Company', '{{cl_bg}}', '10.64'],
      ['Claim not acknowledged as debt, Mayur Dyechem Intermediates', '10.13', '23.95'],
      ['Service tax, April 2014 to June 2017 (CESTAT)', '{{cl_servtax}}', '42.11'],
      ['GST demand orders, FY2017-18 to FY2019-20', '0.59', '0.27'],
      ['Income tax, AY 2022-23', 'Nil', '20.48'],
      ['Income tax, AY 2018-19', 'Nil', '0.10'],
      ['<b>Total, excluding bank guarantees</b>', '<b>20.44</b>', '<b>86.91</b>'],
      ['<b>Total</b>', '<b>{{cl_total}}</b>', '<b>97.55</b>']
    ], 'Capital commitments: Plot C-11, Metro Enclave (₹13.54 Cr, token ₹51 lakh paid) and the Heerapura and Surpura construction. No Promoter or Director is known to face a criminal case or regulator action. In August 2026 a rumour said the Company had been blacklisted; the DRHP records that it has never been blacklisted or debarred.'));

  /* ---- eligibility ---- */
  secs['elig'] = ddSec('elig', 'Eligibility and approvals', 'Section VII. The issue is made under Regulation 6(1), not restated.',
    ddTbl(['Requirement', 'Position'], [
      ['Net tangible assets of at least ₹3 Cr in each of the last three full years', 'Net worth was ₹30.00 Cr, ₹75.05 Cr and ₹{{nw_mar26}} Cr at 31 March 2024, 2025 and 2026. Fixed deposits were ₹35.53 Cr at 31 March 2026.'],
      ['Average operating profit of at least ₹15 Cr over three years, positive in each', 'EBITDA of ₹4.89 Cr, ₹37.83 Cr and ₹{{ebitda_fy26}} Cr. Three-year average about ₹39.0 Cr. The test is on restated consolidated figures, which are still to come.'],
      ['Firm financing for 75% of the means of finance', 'Storage loans are sanctioned. The container plant loan is not.'],
      ['Financial statements not older than six months at the RHP', 'The latest period is the six months to 30 September 2026.'],
      ['General corporate purposes', '₹50 Cr is 12.5% of ₹400 Cr, within the 25% cap.']
    ]) +
    ddH('Approvals for the issue') +
    ddTbl(['Approval', 'Status'], [
      ['Board resolution approving the Fresh Issue and the filing', 'To be passed'],
      ['Special resolution of shareholders under Section 62(1)(c) of the Companies Act', 'To be passed'],
      ['In-principle approval of BSE and NSE', 'Sought after the SEBI observations'],
      ['Consents of lenders to the issue and to the change in shareholding', 'To be obtained before filing']
    ], 'Business approvals still to come after the issue: the container plant (factory licence, pollution board consents, fire safety, building and electricity approvals), the storage grid connection and the MOOWR customs authorisation. Overseas direct investment filings are needed for Arin Power.'));

  /* ---- risk ---- */
  var rg = [['Business and operations', 1, 20], ['Financial condition', 21, 29], ['Legal, regulatory and compliance', 30, 34], ['Promoters, subsidiaries and the objects', 35, 38], ['The issue', 39, 42], ['Industry and India', 43, 52]];
  var rh = '<ol class="ddrisk" start="1">';
  DD_RISK.forEach(function(t){ rh += '<li>' + esc(t) + '</li>'; });
  rh += '</ol>';
  var rt = ddTbl(['Group', 'Risk factors', 'Count'], rg.map(function(g){ return [g[0], g[1] + ' to ' + g[2], String(g[2] - g[1] + 1)]; }));
  secs['risk'] = ddSec('risk', 'Risk factors', 'Section III. 52 risk factors in six groups.', rt + '<details><summary>All 52 headings</summary>' + rh + '</details>');

  /* ---- open items ---- */
  secs['open'] = ddSec('open', 'Open items', 'What the DRHP itself leaves open, or is not yet backed by a document.',
    ddTbl(['Item', 'Where it stands'], [
      ['Restated Ind AS consolidated financials', 'The DRHP numbers are not restated. FY24 and FY25 are Indian GAAP, and FY26 is the first consolidated year.'],
      ['Price band and issue price', 'Not fixed. Set with the BRLM from the book.'],
      ['Intermediaries', 'BRLM, Syndicate, legal counsel, Registrar and industry report agency are not named. A monitoring agency is to be appointed.'],
      ['Resolutions and consents', 'Board resolution and the Section 62(1)(c) special resolution to be passed. Lender consents to the issue to be obtained before filing.'],
      ['Object 1 financing', 'Plant loan of ₹50 Cr at 11.5% is a draft, not sanctioned, and the project is not appraised. The ₹150 Cr allocation is above the ₹{{plant_cost}} Cr project cost.'],
      ['Object 2 cost split', 'No park-wise amounts in the DRHP.'],
      ['PFC loans and grant', 'Agreements circulated in draft on 19 October 2026 and unsigned. Viability gap funding of ₹{{vgf}} Cr not received.'],
      ['Kotak pari passu charge', 'To be created within 90 days of sanction and filed with the ROC within 30 days.'],
      ['Board and policies', 'One more non-executive Director for the Nomination and Remuneration Committee. No Chief Financial Officer in the key managerial personnel list. Policies on related parties, material subsidiaries, whistle-blower, insider trading and a code of conduct before the RHP.'],
      ['Income tax AY 2022-23', 'Amount and status to confirm from the assessment and appeal orders.'],
      ['Litigation amounts', 'Lohia arbitrations and the KPMG invoice have no amount. RSMML provision to confirm.'],
      ['Securities premium', 'The two placements imply ₹48.90 Cr (₹19.68 Cr in 2024 and ₹29.22 Cr in 2025) against ₹46.41 Cr in the books. The difference of ₹2.49 Cr needs an explanation.'],
      ['Group company financials', 'Only Mighty Avengers Solar has figures (FY22 to FY24). Other group companies have none.'],
      ['Dividend policy', 'None adopted.']
    ]));

  /* Every section goes into the page. sections.js (Select Sections and Search this tab) shows one at a time; the first visit shows
     "What the numbers say". The short text of each cell comes from DD_CHIPS. */
  var lab = {};
  DD_CHIPS.forEach(function(c){ if (DD_TITLES[c[0]]) lab[secText(DD_TITLES[c[0]])] = c[1]; });
  SEC_TABS.drhpd = {labels: lab};
  h += stats;
  DD_CHIPS.forEach(function(c){ if (secs[c[0]]) h += secs[c[0]]; });

  h += '<div class="note"><b>Sources.</b> Final DRHP of 21 October 2026 (<code>RPEL_DRHP_Final.docx</code>, 73 pages, not restated) for everything except the lines marked books. Books are the Zoho Books ledger of Rays Power Experts Limited, standalone and unaudited, pulled on 23 October 2026. Worked-out lines are my arithmetic. The tabs <button class="lk" data-v="audit">FY26 Review</button>, <button class="lk" data-v="facts">Business Facts</button> and <button class="lk" data-v="order">Order Book</button> hold the books detail behind these figures.</div>';
  return h;
}
