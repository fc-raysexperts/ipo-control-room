/* ---------- state ---------- */
var KEY = "rpel-ipo-control-room-v1";
var S = { docs:{}, team:{}, steps:{}, elig:{}, ob:null };
try { var raw = localStorage.getItem(KEY); if (raw) { var p = JSON.parse(raw); S.docs=p.docs||{}; S.team=p.team||{}; S.steps=p.steps||{}; S.elig=p.elig||{}; S.ob=p.ob||null; } } catch(e) {}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e) {} }

/* ---------- data ---------- */
var STEPS = [
 {id:"s1", t:"Align promoters and Board on the basics", d:"Mainboard or SME, rough issue size, fresh issue vs offer for sale (OFS), target listing window, budget. Write it on one page and get it signed off."},
 {id:"s2", t:"Run the eligibility check", d:"Use the Can we list? tab with restated numbers for the last 3 full years. Sit with your statutory auditor for this."},
 {id:"s3", t:"Form the internal IPO team", d:"Finance, legal, company secretary, operations (project data), HR, IT. One weekly war-room meeting with a fixed agenda and an action tracker."},
 {id:"s4", t:"Shortlist 5 to 6 merchant bankers and send an RFP", d:"Ask for fee, team, sector track record, investor reach and a view on valuation. Hold presentations in week 3 or 4."},
 {id:"s5", t:"Check auditor readiness", d:"Valid ICAI peer review certificate, Ind AS capability, and capacity to restate 3 years plus a stub period in about 10 weeks."},
 {id:"s6", t:"Open the data room", d:"Use the same 12 folders as the Documents tab. One owner per folder. Version names and dates on every file."},
 {id:"s7", t:"Start the litigation and contingent liability register", d:"Company, promoters, directors, subsidiaries and group companies. Include tax, GST, labour, arbitration and regulatory notices."},
 {id:"s8", t:"List related-party and group-company clean-up items", d:"Inter-company loans, guarantees, sales and purchases with group entities, common vendors. Decide what to unwind before filing."},
 {id:"s9", t:"Take the Board resolution to explore the IPO and set up an IPO committee", d:"The committee handles day-to-day approvals so the full Board is not needed for every signature."},
 {id:"s11", t:"Plan the Ind AS restatement of the FY26 audited accounts", d:"The audited FY26 statements are on Indian GAAP (Accounting Standards). The DRHP needs restated Ind AS financials, and EPC revenue recognition (milestone-based today) is the main change. Agree scope and dates with the auditor."},
 {id:"s10", t:"Approve an issue-expense budget", d:"Ask each advisor for a written quote. Track quoted vs actual from day one."},
 {id:"s12", t:"Reconcile the deck, the model and the audited accounts", d:"Growth staircase, order book, MW delivered and promoter holding show different numbers in different files (see the Deck vs model tab). Fix one version of each before it goes to a banker."}
];

var TEAM = [
 {id:"t1", crit:1, r:"Book Running Lead Manager (BRLM)", d:"A SEBI-registered merchant banker who runs the whole IPO: due diligence, DRHP drafting, valuation advice, pricing, marketing and allotment. Signs the due diligence certificate to SEBI, so they will question everything.", w:"Month 1", h:"Send an RFP to 5 or 6. Compare energy and EPC track record, institutional investor reach, the people who will actually work on your deal, and fees. Mainboard issues often have 1 to 3 BRLMs."},
 {id:"t2", crit:1, r:"Legal counsel to the Company", d:"Drafts and reviews the DRHP, runs legal due diligence, checks approvals and litigation, advises on restructuring and shareholder agreements.", w:"Month 1", h:"Pick a firm with recent mainboard IPO work. Ask who the day-to-day associate team will be."},
 {id:"t3", crit:1, r:"Legal counsel to the BRLM / underwriters", d:"The banker's own lawyers. Their opinion backs the BRLM's due diligence. Fees are usually paid by the company.", w:"With the BRLM", h:"The BRLM proposes this. Ask for a fee cap up front."},
 {id:"t4", crit:1, r:"Statutory auditor (with valid ICAI peer review certificate)", d:"R. Mohnot & Co. LLP is the current statutory auditor (appointed 30 Sep 2025 for 5 years). Audits accounts, issues the restated financial information report, signs comfort letters and the Statement of Special Tax Benefits.", w:"Confirm now", h:"Check that the peer review certificate is valid today. If not, you must change or add an eligible auditor before filing."},
 {id:"t5", crit:1, r:"Registrar to the Issue (RTA)", d:"Handles applications, allotment, refunds and the shareholder register after listing.", w:"Month 3 to 4", h:"SEBI-registered RTAs such as KFin, MUFG Intime and Bigshare. Compare listing-phase fees and service level."},
 {id:"t6", crit:1, r:"Escrow, Sponsor and Refund bankers", d:"Banks that collect application money, run UPI mandates and process refunds.", w:"Month 4 to 5", h:"BRLM usually recommends. Your existing lenders may want the role, but keep it on merit."},
 {id:"t7", crit:1, r:"Industry report provider", d:"An independent agency writes the Industry Overview chapter (solar EPC, O&M, BESS market size and outlook). It is the base of the valuation story.", w:"Month 1 to 2", h:"Agencies such as CRISIL, CARE Edge and Frost & Sullivan do this. The BRLM will have a view on whom investors trust."},
 {id:"t8", crit:1, r:"Independent Chartered Engineer", d:"Certifies installed capacities, completed projects, technical claims and capex estimates. Very important for an EPC and BESS business.", w:"Month 2 to 3", h:"Must be credible for utility-scale solar and storage. Check they have done IPO certificates before."},
 {id:"t9", crit:1, st0:"Appointed", r:"Company Secretary and Compliance Officer", d:"Mr. Babu Lal Sharma is the Company Secretary (appointed 16 Jan 2025). Owns board processes, stock exchange filings and investor complaints after listing.", w:"In place", h:"Confirm he is also designated Compliance Officer, and plan a small compliance team around him for the MCA, ROC and exchange workload."},
 {id:"t10", crit:1, r:"Independent directors and Board committees", d:"In place today: two independent directors (Mr. Satya N Vijay, Mr. J. S. P. Bansal) and the Audit, CSR, Stakeholders Relationship, and Nomination and Remuneration committees. Still to settle: the Risk committee if counsel says it applies, the IPO committee, and whether the Board meets the listing requirements on independent directors and a woman independent director (none is shown on deck slide 21).", w:"Month 2 to 5", h:"Have counsel test the current Board and committee composition against listing rules. Add people with real finance, legal or energy-sector standing. Background checks come first."},
 {id:"t11", crit:1, r:"Monitoring agency", d:"A SEBI-registered credit rating agency that tracks how issue proceeds are used. Needed when the fresh issue is above about ₹100 crore.", w:"Month 5 to 6", h:"BRLM will propose. Confirm the current threshold with counsel."},
 {id:"t12", crit:0, r:"Practising Company Secretary", d:"Secretarial audit and certificates on ROC filings, allotments and compliance history.", w:"Month 2", h:"Often already known to the group. Make sure they have handled the full share history."},
 {id:"t13", crit:0, r:"Independent CA for certificates", d:"Certifies KPIs, tax benefits, basis for issue price, end use of loans to be repaid and other numbers the banker asks for.", w:"Month 3", h:"Some auditors can do this. A second firm avoids overloading your auditor."},
 {id:"t14", crit:0, r:"Background verification and forensic due diligence agency", d:"Checks promoters, directors and key management for litigation, defaults and reputation issues. Investors and bankers increasingly expect this.", w:"Month 2", h:"Usually engaged through the BRLM or counsel."},
 {id:"t15", crit:0, r:"Financial printer and design agency", d:"Typesets the offer document, prepares the bid-cum-application form and ad creatives.", w:"Month 5", h:"BRLM recommends. Check confidentiality terms."},
 {id:"t16", crit:0, r:"Registered valuer", d:"Needed for pre-IPO allotments, ESOP pricing or share transfers that need a valuation.", w:"As needed", h:"Use a registered valuer, not a general CA opinion."},
 {id:"t17", crit:0, r:"Depositories (NSDL / CDSL)", d:"Tripartite agreements and ISIN allotment. All promoter shares must be dematerialised.", w:"Month 4 to 5", h:"Start dematerialisation of promoter shares early. It looks simple and takes weeks."},
 {id:"t18", crit:0, r:"Public offering insurance and D&O", d:"Cover for directors and the company against IPO-related claims.", w:"Month 6 to 7", h:"Ask the BRLM for market practice and quotes."},
 {id:"t19", crit:0, r:"PR and investor relations advisor", d:"Manages communication during the quiet period and after listing. Publicity before the issue is restricted, so brief them on the rules first.", w:"Month 6 onward", h:"Only appoint after counsel has given you the publicity guidelines."},
 {id:"t20", crit:0, st0:"Appointed", r:"Cost auditor and internal auditor", d:"Cost auditor: K G Goyal and Company. Internal auditor: Prasanna A Tilak. Both are listed on deck slide 21. Cost audit applies to RPEL under the Cost Records and Audit Rules.", w:"In place", h:"Keep their reports current. The DRHP covers cost records and internal financial controls."},
];
var STATUS = ["Not started","RFP sent","In talks","Appointed"];
function tstat(t){ return S.team[t.id]||t.st0||"Not started"; }

var DOCS = [
 {c:"1. Corporate and constitutional", i:[
  "Certificate of incorporation, plus any conversion or change-of-name certificates",
  "MOA and AOA, current and every past version",
  "Board and shareholder resolutions since incorporation (allotments, transfers, borrowing, charges)",
  "Statutory registers: members, directors, charges, allotments, transfers",
  "Full share capital history with PAS-3, SH-4, payment proof and valuation for each issue or transfer",
  "Shareholder and investor agreements, with a note on which clauses fall away on IPO",
  "Group structure chart: subsidiaries, joint ventures, associates and group companies",
  "MCA annual filings (AOC-4, MGT-7) for the last 5 years and proof there are no ROC defaults",
  "Secretarial audit reports and secretarial compliance certificate",
  "List of promoters and promoter group with relationship proof"]},
 {c:"2. Promoters, directors and key management", i:[
  "KYC for each: PAN, Aadhaar, passport, DIN, bank details, photo",
  "Declarations: not a wilful defaulter, not a fugitive economic offender, not debarred by SEBI, not a director of a debarred company",
  "Directors' interest and other-directorship disclosures",
  "Profiles with education, experience and 3-year remuneration history",
  "Credit and background checks on promoters",
  "Promoter contribution plan (minimum 20% of post-issue capital) and lock-in readiness",
  "Status of any pledge or encumbrance on promoter shares",
  "Proof that all promoter shares are dematerialised"]},
 {c:"3. Financials and accounting", i:[
  "Audited standalone and consolidated statements for the last 3 years plus the stub period",
  "Ind AS conversion working and transition date",
  "Restated consolidated financial information with each adjustment explained",
  "Auditor reports including CARO remarks, emphasis of matter and qualifications",
  "Reconciliation of audited vs restated profit for every year",
  "EPC revenue recognition policy (percentage of completion), contract assets and liabilities working",
  "Trade receivables ageing, retention money, unbilled revenue and provisioning policy",
  "Working capital analysis and bank guarantee / letter of credit utilisation",
  "KPI definitions and 3-year computation (order book, EBITDA margin, ROE, ROCE, net debt to EBITDA)",
  "Capitalisation statement, indebtedness statement and contingent liabilities note",
  "Internal financial controls reports and accounting software audit trail evidence",
  "One locked, dated accounting extract that all DRHP numbers tie back to"]},
 {c:"4. Debt and lenders", i:[
  "Sanction letters for every facility (cash credit, WCDL, BG, LC, term loans) with outstanding balances",
  "Lender consents or NOCs for the IPO, change in capital structure and any change-of-control clause",
  "Security and charge documents, CHG-1 filings and asset lists",
  "Covenant compliance certificates and DSCR history",
  "Guarantees given by promoters for the company and by the company for others",
  "Credit rating rationale reports"]},
 {c:"5. Business and operations (EPC, O&M, BESS)", i:[
  "Order book by customer, state and segment with copies of major LOAs and contracts, as of the stub date (peers show EPC and O&M order books separately, in MW DC)",
  "Liquidated damages and penalty exposure by contract",
  "Top 10 customers and vendors with 3-year revenue and purchase concentration",
  "Completed projects list with capacity, COD and client completion certificates",
  "O&M and AMC contracts and performance guarantee terms",
  "Supplier agreements for modules, inverters and BESS cells; ALMM and import compliance",
  "Manufacturing or assembly facility details, capacity and utilisation",
  "Tender qualification documents: net worth and experience certificates",
  "Employee data: headcount, attrition, key personnel agreements",
  "Health, safety and accident records",
  "Trademarks, domain names and licences",
  "Insurance policies: CAR, EAR, marine, fire, D&O",
  "Property documents: title deeds, leases and a list of all owned and leased premises"]},
 {c:"6. Regulatory approvals and licences", i:[
  "GST, PAN, TAN, PF, ESI and Shops & Establishment registrations",
  "Electrical contractor licences and state-wise permissions",
  "Contract labour and BOCW registrations",
  "Pollution control consents, fire NOC and factory licence for any manufacturing site",
  "Customs bonded warehouse (MOOWR) registration where applicable",
  "Empanelments with MNRE, state nodal agencies, discoms and central utilities",
  "Chart of every approval with expiry date and renewal owner"]},
 {c:"7. Tax and statutory", i:[
  "Income tax returns, assessment orders, demands and appeals for 3+ years",
  "GST returns, books vs GSTR-2B reconciliation, notices and show-cause notices",
  "TDS, TCS, PF and ESI payment proofs",
  "Transfer pricing documentation (Form 3CEB) for related-party deals",
  "Draft Statement of Special Tax Benefits from the auditor",
  "Cost records and cost audit position under the Cost Records and Audit Rules"]},
 {c:"8. Litigation and contingent liabilities", i:[
  "Litigation register: civil, criminal, tax, arbitration, regulatory. Cover company, promoters, directors, subsidiaries and group companies",
  "Board-approved materiality policy for litigation and for material creditors",
  "Notices from SEBI, ROC, ED, GST, income tax or other authorities",
  "List of outstanding dues to creditors, including MSME creditors, with material creditors flagged",
  "Legal opinion on the outcome of large cases where possible"]},
 {c:"9. Related parties and group companies", i:[
  "Related-party transaction register for 3 years and the stub, with arm's length support",
  "Inter-company loans and guarantees among group entities, with agreements, interest and repayment status",
  "Financials of group companies as required for disclosure",
  "Confirmation whether any promoter entity does similar business, and non-compete arrangements",
  "Plan to unwind or regularise avoidable related-party dealings"]},
 {c:"10. Objects of the issue", i:[
  "Quantified use of proceeds with cost estimates and quotations for each item",
  "Working capital requirement computation with assumptions",
  "For debt repayment: sanction letters and a CA certificate on how earlier loans were used",
  "Chartered Engineer report for capex items",
  "Firm arrangements for the balance funding of each object",
  "General corporate purposes kept within the permitted cap"]},
 {c:"11. Governance and policies", i:[
  "Board-approved policies: related-party, materiality, dividend, whistleblower, CSR, code of conduct, insider trading, risk management, nomination and remuneration",
  "Board and committee constitution that meets listing requirements",
  "ESOP scheme, if any, aligned with SEBI's employee benefit regulations",
  "Internal audit plan and vigil mechanism"]},
 {c:"12. Issue agreements and certificates", i:[
  "BRLM engagement letter",
  "Issue agreement, registrar agreement, escrow and sponsor bank agreement, syndicate agreement, underwriting agreement",
  "Monitoring agency agreement",
  "Tripartite agreements with NSDL and CDSL",
  "Due diligence certificates and legal opinions",
  "Comfort letters and auditor consents",
  "In-principle approval applications to NSE and BSE",
  "Draft abridged prospectus to be filed with the DRHP (required since March 2026)"]}
];

var PHASES = [
 {n:"Decide and mobilise", s:0, l:1, k:"d", t:["Promoter and Board alignment on structure, size and timing","Eligibility check with the auditor","Internal IPO team and weekly war-room","Board resolution to explore the IPO; IPO committee"]},
 {n:"Appoint the team", s:0, l:3, k:"", t:["RFP to merchant bankers, presentations, pick BRLM(s)","Appoint legal counsel, industry report agency, Chartered Engineer","Confirm auditor's peer review status","Add registrar and bankers later with the BRLM's guidance"]},
 {n:"Restate the financials (Ind AS)", s:1, l:3, k:"", t:["Restate 3 full years plus a stub period on a consistent basis","Revenue recognition and receivables clean-up","Decide the stub date so the numbers stay fresh for filing","Build KPI definitions and lock them"]},
 {n:"Due diligence", s:1, l:4, k:"", t:["Business, financial, legal, tax and technical due diligence by BRLM and counsel","Management sessions and site visits","Answer 200 to 400 diligence questions from the data room","Background checks on promoters and directors"]},
 {n:"Draft the DRHP", s:2, l:4, k:"", t:["Working group drafting sessions, chapter by chapter","Risk factors, business, objects of the issue, basis for price","Board reconstitution and committee set-up completed","Verification of every statement with a source document"]},
 {n:"Approvals and filing", s:4, l:2, k:"g", t:["Board and shareholder (special resolution) approvals","In-principle listing application to NSE and BSE","File DRHP with SEBI, pay fee, publish public announcement","Consider confidential pre-filing if commercially sensitive"]},
 {n:"SEBI observations", s:6, l:3, k:"g", t:["Reply to SEBI queries through the BRLM, usually in rounds","Public comments window on the DRHP","Update for events since filing","Receive SEBI observation letter"]},
 {n:"Update and finalise", s:7, l:2, k:"", t:["Audited full-year numbers update","Prepare RHP with price band placeholders","Tripartite and issue agreements signed","Final legal and financial comfort"]},
 {n:"Market and launch", s:10, l:2, k:"g", t:["Analyst presentation, investor roadshows, early feedback on price","File RHP with ROC, announce price band, anchor book","Issue open for at least 3 working days","Allotment, refunds and credit of shares"]},
 {n:"Listing", s:11, l:1, k:"d", t:["Shares list on NSE / BSE a few working days after issue close","Start of post-listing compliance calendar"]}
];
var MONTHS = ["Oct 26","Nov","Dec","Jan 27","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep"];

var DRHP = [
 {c:"Definitions and general", w:"What it holds: definitions, abbreviations, technical terms, how financial data is presented, forward-looking statement notice.", src:"Operations and legal", tip:"Define every solar and BESS term once and use it the same way across all chapters."},
 {c:"Summary of the offer document", w:"What it holds: business overview, strengths and strategy, promoters, objects, offer size, financial snapshot, litigation summary, contingent liabilities, related-party dealings.", src:"BRLM writes from the rest of the document", tip:"Written last. SEBI and investors read this first, so numbers here must match the body word for word."},
 {c:"Risk factors", w:"What it holds: internal and external risks in order of materiality, each quantified where possible.", src:"Legal, finance, operations", tip:"For a solar EPC, expect: customer and tender concentration, government dependence, receivables and retention, bank guarantee dependence, module price and import policy, working capital stress, promoter guarantees, related-party dealings, litigation."},
 {c:"Introduction", w:"What it holds: the offer, summary financials, general information (all advisors), capital structure, objects of the offer, basis for offer price, statement of special tax benefits.", src:"Finance, CS, auditor", tip:"Capital structure needs the complete history of every allotment and transfer. Missing paperwork here is the commonest delay. Recent solar filings put proceeds into working capital, debt repayment and owned generation capex, and disclose the order book as of a recent stub date. See the Peer DRHPs tab."},
 {c:"About the company: industry", w:"What it holds: commissioned industry report summary on markets, demand, competition and outlook.", src:"Industry report agency", tip:"Every claim in the business chapter such as 'leading' or 'largest' needs backing from this report."},
 {c:"About the company: business", w:"What it holds: strengths, strategy, segments, order book, customers, projects, manufacturing, HR, IP, insurance, properties.", src:"Operations, sales, HR", tip:"Use verifiable numbers. Every capacity or project count should tie to a certificate or contract."},
 {c:"About the company: history, management, promoters", w:"What it holds: history and milestones, subsidiaries, shareholder agreements, board and key management profiles, promoters and promoter group, group companies, related-party transactions, dividend policy.", src:"Company secretary, legal", tip:"Group company and related-party disclosures attract heavy SEBI scrutiny. Clean up before drafting."},
 {c:"Financial information", w:"What it holds: restated consolidated financial information, other financial data and KPIs, capitalisation, financial indebtedness, management's discussion and analysis.", src:"Finance controller and auditor", tip:"Your chapter. MD&A must explain every major movement with specific reasons, not general statements."},
 {c:"Legal and other information", w:"What it holds: outstanding litigation and material developments, government and other approvals, eligibility and regulatory disclosures.", src:"Legal counsel", tip:"Materiality thresholds must be defined in a Board-approved policy before you count cases."},
 {c:"Offer information", w:"What it holds: terms of the offer, offer structure, allocation categories, bidding procedure, foreign ownership limits.", src:"BRLM and legal counsel", tip:"Mostly standard. The BRLM's team will drive this."},
 {c:"Articles of Association and inspection documents", w:"What it holds: main provisions of the AoA that matter to investors, list of material contracts and documents for inspection, declaration signed by directors.", src:"Company secretary", tip:"AoA usually has to be amended before filing to remove IPO-incompatible rights and add listing clauses."}
];

var GLOSS = [
 ["DRHP","Draft Red Herring Prospectus. The first draft of the IPO offer document. It is filed with SEBI and also made public for comments. It does not carry the final price."],
 ["RHP","Red Herring Prospectus. The updated document after SEBI's observations, now with the price band. Filed with the ROC before the issue opens."],
 ["Prospectus","The final offer document, with the final price and allotment details. Filed with the ROC after the issue closes."],
 ["ICDR","SEBI (Issue of Capital and Disclosure Requirements) Regulations, 2018. The main rulebook for IPOs. It sets eligibility, lock-ins and disclosure requirements."],
 ["LODR","SEBI Listing Obligations and Disclosure Requirements. The compliance rules that apply after listing: results, board composition, event disclosures."],
 ["BRLM","Book Running Lead Manager. The merchant banker who runs the whole IPO and gives SEBI the due diligence certificate."],
 ["Fresh Issue","The company issues new shares. The money goes to the company (capex, debt repayment, working capital)."],
 ["OFS (Offer for Sale)","Existing shareholders sell their shares. The money goes to them, not to the company. Shares being sold must generally have been held for at least one year."],
 ["Objects of the Issue","What the money will be used for. You must give a quantified breakup with supporting quotations."],
 ["Restated Financials","Accounts for the last 3 years plus the stub period, re-prepared on one consistent accounting basis and accompanied by the auditor's report."],
 ["Stub period","The short period after the last full financial year, for example April to September. It keeps the numbers within the 6-month freshness limit."],
 ["Ind AS","Indian Accounting Standards. Restated financials for an IPO generally need to be Ind AS-compliant. Confirm with your auditor."],
 ["Book building","The price is discovered within a band based on investor demand."],
 ["Price band","The minimum and maximum price at which investors can bid. Announced at least 2 working days before the issue opens."],
 ["Anchor investor","Large institutional investors who apply one day before the public issue opens. They add credibility to the issue."],
 ["QIB / NII / RII","QIB: large institutions such as mutual funds and insurers. NII: non-institutional investors bidding above ₹2 lakh. RII: retail investors bidding up to ₹2 lakh."],
 ["Lock-in","A fixed period during which shares cannot be sold. Different rules apply to the promoters' minimum 20% and to other shares."],
 ["Minimum Promoter Contribution","At least 20% of post-issue capital that promoters must hold, locked in."],
 ["Green Shoe","An option to allot extra shares so the price can be stabilised after listing."],
 ["ASBA / UPI","The application amount is blocked in the investor's bank account and debited only if shares are allotted."],
 ["Basis of allotment","The formula used to distribute shares when the issue is oversubscribed."],
 ["Due diligence certificate","The BRLM's certificate to SEBI that the disclosures have been verified. This is why the bankers ask for proof of everything."],
 ["SEBI observation letter","SEBI's letter on the DRHP, which works like an approval. The issue must be launched within 12 months of it."],
 ["In-principle approval","The stock exchange's first approval for listing. You apply for it when filing the DRHP."],
 ["UDRHP-I","The public version of the DRHP under the confidential pre-filing route. You first file confidentially with SEBI and later release this for public comments."],
 ["Monitoring agency","A credit rating agency that checks that IPO proceeds are used for the stated objects."],
 ["KPI","Key Performance Indicators such as order book, EBITDA margin, ROE and ROCE. They must be defined and disclosed for 3 years."],
 ["Materiality policy","A Board policy that sets the size at which litigation or a creditor counts as material. The legal chapter of the DRHP is built on it."],
 ["Quiet period","The period around the IPO when publicity is restricted. Public statements about the business or growth can be risky."],
 ["Free float / MPS","Minimum public shareholding. After listing, at least 25% must be with the public, with some size-based relaxations."]
];

/* ---------- helpers ---------- */
function $(s){return document.querySelector(s);}
function $$(s){return Array.prototype.slice.call(document.querySelectorAll(s));}
function esc(t){return String(t).replace(/&/g,"&amp;").replace(/</g,"&lt;").replace(/>/g,"&gt;");}
function progress(){
  var dt=0, dd=0, ci, ii;
  for(ci=0;ci<DOCS.length;ci++){ for(ii=0;ii<DOCS[ci].i.length;ii++){ dt++; if(S.docs[ci+"-"+ii]) dd++; } }
  var w={"Appointed":1,"In talks":.5,"RFP sent":.25}, crit=TEAM.filter(function(t){return t.crit;}), ts=0, tc=0;
  crit.forEach(function(t){ var q=tstat(t); ts+=w[q]||0; if(q==="Appointed") tc++; });
  var sd=STEPS.filter(function(s){return S.steps[s.id];}).length;
  var pct=Math.round(((dd/dt)*.5+(ts/crit.length)*.3+(sd/STEPS.length)*.2)*100);
  return {pct:pct,dd:dd,dt:dt,tc:tc,tn:crit.length,sd:sd,sn:STEPS.length};
}

/* ---------- views ---------- */
var VIEWS = [
 ["overview","Start here"],["roadmap","Roadmap"],["elig","Can we list?"],["team","Who to appoint"],
 ["docs","Documents and data"],["drhp","DRHP chapters"],["peers","Peer DRHPs"],["order","Order book"],["facts","Business facts"],["audit","FY26 review"],["plan","Deck vs model"],["prep","Meeting prep"],["rules","Rules and costs"],["notes","Expert notes"],
 ["gloss","Glossary"],["src","Sources"]
];
var cur = "overview";

function vOverview(){
  var p=progress(), lit=Math.round(p.pct/100*60), cells="", i;
  for(i=0;i<60;i++) cells+='<i data-i="'+i+'" class="'+(i<lit?"on":"")+'"></i>';
  var next = STEPS.filter(function(s){return !S.steps[s.id];})[0];
  var h='<section class="hero"><div>'+
   '<h1>RPEL IPO control room</h1>'+
   '<p class="lede" style="margin-top:14px">Everything needed to lead the IPO, from the first Board conversation to listing day. Tick things off as you go. The panel on the right lights up as readiness grows, and this page remembers your progress in this browser. Last updated 19 October 2026.</p>'+
   '<div class="big">'+p.pct+'%</div><div class="bar" aria-hidden="true"><b style="width:'+p.pct+'%"></b></div>'+
   '<p style="color:var(--muted);margin-top:8px">'+(next?'Next action: '+esc(next.t):'All starter steps are done. Move to the Documents tab.')+'</p>'+
   '</div><div class="panel" aria-label="Readiness panel, '+p.pct+' percent lit">'+cells+'</div></section>'+
   '<div class="stats"><div><strong>'+p.dd+' / '+p.dt+'</strong><span>documents ready</span></div>'+
   '<div><strong>'+p.tc+' / '+p.tn+'</strong><span>must-have advisors appointed</span></div>'+
   '<div><strong>'+p.sd+' / '+p.sn+'</strong><span>starter steps done</span></div></div>'+
   '<div class="sec"><h2>How an IPO runs, in eight moves</h2><p class="lede">Total time from kick-off to listing is usually 10 to 12 months when the house is in order.</p>'+
   '<ol class="flow"><li><b>Decide</b>Structure, size, timing, budget.</li><li><b>Appoint</b>Banker, lawyers, auditor, agencies.</li><li><b>Restate</b>3 years plus stub, Ind AS.</li><li><b>Diligence</b>Business, legal, tax, financial.</li><li><b>Draft and file</b>DRHP to SEBI and exchanges.</li><li><b>SEBI observations</b>Queries, replies, approval letter.</li><li><b>Market</b>RHP, price band, anchors.</li><li><b>List</b>Issue opens 3+ days, then listing.</li></ol></div>'+
   '<div class="sec"><h2>Your first steps as IPO lead</h2><p class="lede">Do these in the first three to four weeks (twelve steps). Nothing else moves until they are done.</p><div class="box">';
  STEPS.forEach(function(s){
    h+='<div class="chk'+(S.steps[s.id]?" done":"")+'"><input type="checkbox" id="'+s.id+'" data-k="steps" data-id="'+s.id+'"'+(S.steps[s.id]?" checked":"")+'><label for="'+s.id+'">'+esc(s.t)+'<small>'+esc(s.d)+'</small></label></div>';
  });
  h+='</div></div><div class="sec"><h2>Your weekly rhythm</h2><div class="box"><p><b>Monday:</b> IPO war-room with all workstream owners. Review the action tracker, not the story.</p><p><b>Wednesday:</b> Drafting session with banker and counsel on the chapter of the week.</p><p style="margin:0"><b>Friday:</b> Data-room check. Which documents are still pending, who owns them, and by when.</p></div></div>';
  h+='<div class="sec"><h2>Latest updates, 19 October 2026</h2><div class="box">'+
   '<div class="chk"><label><b>New tab: Deck vs model.</b><small>The banker deck (v10) and the Group model (v5) disagree on revenue, margin and PAT from FY27. Order book, MW delivered and promoter holding also need one agreed figure.</small></label></div>'+
   '<div class="chk"><label><b>New tab: Meeting prep.</b><small>Numbers to know cold, valuation methods, expected investor and banker questions.</small></label></div>'+
   '<div class="chk"><label><b>Governance marked in place.</b><small>Four Board committees, two independent directors, Company Secretary, cost auditor and internal auditor. Readiness score rises accordingly.</small></label></div>'+
   '<div class="chk"><label><b>O&amp;M revenue now follows actual commissioning dates.</b><small>Group model v5 uses dates from the Ground Mounted tracker for 12 commissioned projects. FY27 O&amp;M is ₹4.0 Cr and FY28 is ₹9.2 Cr.</small></label></div>'+
   '<div class="chk"><label><b>Debt to equity corrected to 0.20x</b><small>on the audited basis. The earlier 0.14x could not be traced to the accounts and was removed from the deck cover.</small></label></div>'+
   '<div class="chk"><label><b>New tab: Business facts.</b><small>Parks, BESS projects, order book concentration, lenders, FY27 year to date, litigation register, use of proceeds draft and cap table, taken from the banker decks and notes built in this work.</small></label></div>'+
   '<div class="chk"><label><b>Peer DRHPs tab: same-name caution and banker track record.</b><small>Rays Power Infra Ltd is a different company. Added what to probe with each banker.</small></label></div>'+
   '<div class="chk"><label><b>Deck vs model: more mismatches.</b><small>Park revenue potential, FY27 target, order book count, DGGI amount.</small></label></div>'+
   '</div></div>';
  return h;
}

function vRoadmap(){
  var h='<h2>Roadmap</h2><p class="lede">A realistic 12-month plan from October 2026, assuming the September 2026 half-year is used as the stub period. Your banker will refine the dates.</p><div class="box gwrap"><div class="gantt"><div></div>';
  MONTHS.forEach(function(m){h+='<div class="m">'+m+'</div>';});
  PHASES.forEach(function(ph){
    h+='<div class="l">'+esc(ph.n)+'</div><div class="b '+ph.k+'" style="grid-column:'+(ph.s+2)+' / span '+ph.l+'"></div>';
    /* fill so grid rows stay aligned */
    h+='<div style="display:none"></div>';
  });
  h+='</div></div>';
  h+='<div class="note"><b>Timing rule that drives everything:</b> financial numbers in the offer document must not be older than 6 months when the issue opens. Plan the stub period and the full-year update around this. Otherwise you will need a fresh audit at the last minute.</div>';
  h+='<div class="sec"><h2>What happens in each phase</h2><div class="box">';
  PHASES.forEach(function(ph){
    h+='<details><summary>'+esc(ph.n)+' <span class="pill" style="margin-left:6px">'+MONTHS[ph.s]+(ph.l>1?" to "+MONTHS[ph.s+ph.l-1]:"")+'</span></summary><ul>';
    ph.t.forEach(function(t){h+='<li>'+esc(t)+'</li>';});
    h+='</ul></details>';
  });
  h+='</div></div>';
  return h;
}

var EL = [["op","Operating profit (₹ crore)"],["nw","Net worth (₹ crore)"],["nta","Net tangible assets (₹ crore)"],["mon","Monetary assets (₹ crore)"]];
var YEARS=["FY24","FY25","FY26"];
function vElig(){
  var h='<h2>Can we list on the mainboard?</h2><p class="lede">Enter restated consolidated numbers for the last three full financial years. This tests the standard profitability route under Regulation 6(1) of ICDR. Numbers stay in your browser.</p><div class="box"><div class="grid3"><div></div>';
  YEARS.forEach(function(y){h+='<div class="h">'+y+'</div>';});
  EL.forEach(function(f){
    h+='<div class="h">'+f[1]+'</div>';
    YEARS.forEach(function(y,yi){ var v=S.elig[f[0]+yi]; h+='<input type="number" step="any" inputmode="decimal" aria-label="'+f[1]+' '+y+'" data-e="'+f[0]+yi+'" value="'+(v===undefined?"":v)+'">'; });
  });
  h+='</div></div><div class="box" id="eres" style="margin-top:16px"></div>';
  h+='<div class="note"><b>Important:</b> "operating profit" and "net tangible assets" have specific definitions in ICDR. Your BRLM and auditor must compute these; use this page only as a first look. If you fail the profitability test, Regulation 6(2) lets you list if at least 75% of the issue goes to qualified institutional buyers.</div>';
  h+='<div class="sec"><h2>Other yes-or-no gates</h2><div class="box">'+
   '<div class="res"><span>Promoters, directors not debarred by SEBI and not wilful defaulters</span><span class="pill warn">Confirm</span></div>'+
   '<div class="res"><span>All existing shares fully paid and dematerialised (promoter shares especially)</span><span class="pill warn">Confirm</span></div>'+
   '<div class="res"><span>No outstanding convertibles that will not convert before filing the RHP (ESOPs are the usual exception)</span><span class="pill warn">Confirm</span></div>'+
   '<div class="res"><span>Shares to be sold in an OFS held for at least one year</span><span class="pill warn">Confirm</span></div>'+
   '<div class="res"><span>Statutory auditor holds a valid ICAI peer review certificate</span><span class="pill warn">Confirm</span></div>'+
   '<div class="res"><span>Firm funding arrangements for the objects other than IPO proceeds</span><span class="pill warn">Confirm</span></div>'+
   '</div></div>';
  return h;
}
function evalElig(){
  var el=$("#eres"); if(!el) return;
  function num(k){var v=S.elig[k]; return (v===undefined||v==="")?null:parseFloat(v);}
  var ok=true, filled=true, out="", i, op=[], nw=[], nta=[], mon=[];
  for(i=0;i<3;i++){ op.push(num("op"+i)); nw.push(num("nw"+i)); nta.push(num("nta"+i)); mon.push(num("mon"+i)); }
  [op,nw,nta,mon].forEach(function(a){a.forEach(function(v){if(v===null) filled=false;});});
  if(!filled){ el.innerHTML='<p style="margin:0;color:var(--muted)">Fill in all twelve boxes to see the result.</p>'; return; }
  var avg=(op[0]+op[1]+op[2])/3, allPos=op.every(function(v){return v>0;});
  var r1=avg>=15 && allPos, r2=nw.every(function(v){return v>=1;}), r3=nta.every(function(v){return v>=3;});
  var r4=nta.every(function(v,ix){return mon[ix]<=0.5*v;});
  function row(t,pass,d){return '<div class="res"><span>'+t+'<br><small style="color:var(--muted)">'+d+'</small></span><span class="pill '+(pass?"ok":"bad")+'">'+(pass?"Pass":"Fail")+'</span></div>';}
  out+=row("Average operating profit at least ₹15 crore, positive every year",r1,"Your 3-year average: ₹"+avg.toFixed(1)+" crore"+(allPos?"":", one or more years not positive"));
  out+=row("Net worth at least ₹1 crore in each year",r2,"Lowest year: ₹"+Math.min.apply(null,nw).toFixed(1)+" crore");
  out+=row("Net tangible assets at least ₹3 crore in each year",r3,"Lowest year: ₹"+Math.min.apply(null,nta).toFixed(1)+" crore");
  out+=row("Monetary assets not more than 50% of net tangible assets",r4,"Exceptions exist if the monetary assets are used in the business. Ask counsel.");
  ok=r1&&r2&&r3&&r4;
  out+='<p style="margin:14px 0 0"><b>'+(ok?"Looks eligible for the profitability route.":"Not clear on the profitability route yet.")+'</b> '+(ok?"Next: have the auditor confirm each figure on the restated basis.":"Discuss with your banker whether a 75% QIB allocation route or a later filing date makes sense.")+'</p>';
  el.innerHTML=out;
}

function vTeam(){
  var h='<h2>Who to appoint</h2><p class="lede">Twenty roles. The first eleven are mandatory or practically unavoidable for a mainboard IPO. Update the status as you go.</p>';
  function block(title,crit){
    var b='<div class="sec"><h2>'+title+'</h2><div class="box">';
    TEAM.filter(function(t){return !!t.crit===crit;}).forEach(function(t){
      var st=tstat(t);
      b+='<div class="trow'+(st==="Appointed"?" ap":"")+'"><div><h3>'+esc(t.r)+'</h3><div class="w">Appoint: '+esc(t.w)+'</div></div><div>'+esc(t.d)+'<div class="w" style="margin-top:6px"><b>How to choose:</b> '+esc(t.h)+'</div></div><div><select data-t="'+t.id+'" aria-label="Status of '+esc(t.r)+'">';
      STATUS.forEach(function(s){b+='<option'+(s===st?" selected":"")+'>'+s+'</option>';});
      b+='</select></div></div>';
    });
    return b+'</div></div>';
  }
  h+=block("Must appoint",true)+block("Appoint as needed",false);
  h+='<div class="note"><b>Your internal IPO team:</b> you as IPO lead (finance), company secretary, a legal head, an operations head for project data, HR, and IT for data-room access. One named owner per data-room folder.</div>';
  return h;
}

function vDocs(){
  var p=progress();
  var h='<h2>Documents and data</h2><p class="lede">Your data-room checklist: '+p.dd+' of '+p.dt+' ready. Each group below is one folder in the data room.</p>'+
   '<div class="tools"><input type="search" id="dsearch" placeholder="Search documents" aria-label="Search documents"><label><input type="checkbox" id="donly"> Show pending only</label></div>';
  DOCS.forEach(function(c,ci){
    var done=0; c.i.forEach(function(_,ii){if(S.docs[ci+"-"+ii]) done++;});
    h+='<div class="sec dcat" style="margin-top:22px"><div class="cathead"><h3>'+esc(c.c)+'</h3><span class="pill '+(done===c.i.length?"ok":"")+'" data-cnt="'+ci+'">'+done+' / '+c.i.length+'</span></div><div class="box">';
    c.i.forEach(function(t,ii){
      var k=ci+"-"+ii, on=!!S.docs[k];
      h+='<div class="chk doc'+(on?" done":"")+'" data-txt="'+esc(t.toLowerCase())+'"><input type="checkbox" id="d'+k+'" data-k="docs" data-id="'+k+'"'+(on?" checked":"")+'><label for="d'+k+'">'+esc(t)+'</label></div>';
    });
    h+='</div></div>';
  });
  return h;
}
function filterDocs(){
  var q=($("#dsearch").value||"").toLowerCase(), only=$("#donly").checked;
  $$(".doc").forEach(function(d){
    var match=d.getAttribute("data-txt").indexOf(q)>-1, pending=!d.classList.contains("done");
    d.style.display=(match&&(!only||pending))?"":"none";
  });
  $$(".dcat").forEach(function(c){ var any=$$(".doc",c); var vis=Array.prototype.some.call(c.querySelectorAll(".doc"),function(x){return x.style.display!=="none";}); c.style.display=vis?"":"none"; });
}

function vDrhp(){
  var h='<h2>What the DRHP contains</h2><p class="lede">The offer document follows the format in Schedule VI of ICDR. Below is the chapter map with who supplies the content and what usually goes wrong.</p><div class="box">';
  DRHP.forEach(function(c){
    h+='<details><summary>'+esc(c.c)+'</summary><p style="margin-top:8px">'+esc(c.w)+'</p><p><b>Who supplies it:</b> '+esc(c.src)+'</p><p style="margin:0"><b>Expert tip:</b> '+esc(c.tip)+'</p></details>';
  });
  h+='</div><div class="note"><b>Best shortcut:</b> download the DRHPs of 3 to 4 recent solar and renewable issuers from SEBI or the exchange websites and read their Risk Factors, Objects and MD&amp;A chapters side by side. Your banker will draft to that standard, so knowing it saves weeks.</div>';
  return h;
}


function vPeers(){
  return '<div class="note"><b>Do not mix up the names.</b> Rays Power Infra Ltd (RPIL) is a different company from Rays Power Experts Limited. Its numbers (about 14.6x EV/EBITDA, 19.2x P/E, 4.2x P/B, a private round at ₹92 per share in September 2025) come from its own FY25 filings, and its IPO was withdrawn on 13 March 2026. Use it only as a loose reference, never as an RPEL data point. RPEL last rounds: ₹340 and ₹1,021 per share (30 October 2025).</div>'+
  '<h2>Peer DRHPs</h2><p class="lede">What recent renewable and solar issuers filed, and what it means for RPEL. Details come from news coverage of the filings, so open each DRHP and confirm before you rely on a number.</p>'+
  '<div class="box tw"><table>'+
  '<tr><th>Company</th><th>Filed</th><th>Offer</th><th>Objects of the issue</th><th>Lead manager</th></tr>'+
  '<tr><td>Deon Energy<br><small>Solar EPC, Ahmedabad</small></td><td>26 Sep 2026</td><td>Fresh issue of up to 72 lakh shares and OFS of up to 20 lakh shares by promoters</td><td>₹95.80 Cr for a 30 MW DC generation plant in Gujarat, ₹75 Cr for working capital</td><td>Valmiki Leela Capital (sole)</td></tr>'+
  '<tr><td>Renfra Energy India<br><small>Solar and wind EPC, Tamil Nadu</small></td><td>1 Jul 2026</td><td>Fresh issue up to ₹430 Cr plus OFS of 47.95 lakh shares. Pre-IPO placement up to ₹50 Cr</td><td>₹160 Cr to redeem NCDs, working capital, general corporate purposes</td><td>Unistone Capital (sole)</td></tr>'+
  '<tr><td>Integrum Energy Infrastructure<br><small>C&amp;I renewables, Bengaluru</small></td><td>Sep 2026</td><td>Fresh issue plus OFS</td><td>Debt reduction, working capital, expansion</td><td>Check the DRHP</td></tr>'+
  '<tr><td>Avaada Electro<br><small>Solar modules</small></td><td>Updated DRHP, Aug 2026</td><td>₹7,600 Cr: fresh ₹1,600 Cr plus OFS ₹6,000 Cr by the promoter entity</td><td>₹1,200 Cr of the fresh issue for debt repayment</td><td>Filed under the confidential route (UDRHP)</td></tr>'+
  '<tr><td>Emmvee Photovoltaic<br><small>Solar modules</small></td><td>Jul 2025</td><td>₹3,000 Cr: fresh ₹2,143.86 Cr plus OFS ₹856.14 Cr. Pre-IPO up to ₹428.77 Cr</td><td>Debt repayment of about ₹1,608 Cr, working capital, general corporate purposes (capped at 25%)</td><td>JM Financial, IIFL Capital, Jefferies, Kotak (four)</td></tr>'+
  '</table></div>'+
  '<div class="sec"><h2>Bankers: track record and what to probe</h2><div class="box">'+
  '<div class="chk"><label><b>Shortlist by size band.</b><small>The banker track record note (checked 17 October 2026) counts each bank deals in the ₹500 to 1,500 Cr band, since RPEL fresh issue of about ₹400 Cr sits near it. Open that note for per-bank counts.</small></label></div>'+
  '<div class="chk"><label><b>Aftermarket performance.</b><small>Listing and later returns are known for only 8 deals. About 11 deals have no aftermarket data yet. Treat bank rankings as indicative.</small></label></div>'+
  '<div class="chk"><label><b>Lead or co-manager is not known</b><small>for several deals. Ask each bank which deals it actually led, and who ran the book.</small></label></div>'+
  '<div class="chk"><label><b>Solarworld issue price</b><small>needs to be confirmed before it is quoted.</small></label></div>'+
  '<div class="chk"><label><b>Questions for every bank.</b><small>Who is on the team, how many solar EPC or renewables deals they led, valuation view and the comparable set, fee structure, and how they handle the 6-month freshness date.</small></label></div>'+
  '</div></div>'+
  '<div class="sec"><h2>What the filings have in common</h2><div class="box">'+
  '<div class="chk"><label><b>Proceeds go to working capital, debt and owned capex.</b><small>EPC issuers pair a working capital line with either debt repayment or a generation asset. Deon is moving from pure EPC into owning plants.</small></label></div>'+
  '<div class="chk"><label><b>Small and mid-sized issues use one lead manager.</b><small>Deon and Renfra each have a sole BRLM. Large issues use three or four.</small></label></div>'+
  '<div class="chk"><label><b>Pre-IPO placement is kept as an option.</b><small>Renfra reserves up to ₹50 Cr and Emmvee up to ₹428.77 Cr. The fresh issue shrinks by the amount raised.</small></label></div>'+
  '<div class="chk"><label><b>Order books are stated as of a recent stub date and split by business.</b><small>Deon reports its EPC order book (34 projects, ₹527.43 Cr) and its O&amp;M order book (60 projects, 205.95 MW DC) separately as of 31 August 2026.</small></label></div>'+
  '<div class="chk"><label><b>Listed peer sets are used for the price story.</b><small>Renfra names KPI Green Energy, K.P. Energy, Solarworld Energy Solutions and Zodiac Energy.</small></label></div>'+
  '<div class="chk"><label><b>Industry growth is benchmarked.</b><small>Deon compares its growth with an industry CAGR of about 9.5% for FY24 to FY26.</small></label></div>'+
  '</div></div>'+
  '<div class="sec"><h2>How RPEL compares with the closest peer</h2><div class="box tw"><table>'+
  '<tr><th></th><th>RPEL</th><th>Deon Energy</th></tr>'+
  '<tr><td>FY26 revenue</td><td>₹400.11 Cr consolidated (FY25: ₹133.51 Cr)</td><td>₹456.28 Cr (FY25: ₹298.54 Cr)</td></tr>'+
  '<tr><td>FY26 profit</td><td>PAT ₹46.49 Cr consolidated, PBT ₹63.21 Cr (FY25 PAT: ₹25.88 Cr)</td><td>PAT ₹46.06 Cr (FY25: ₹26.41 Cr)</td></tr>'+
  '<tr><td>Order book</td><td>₹781 Cr pending, 29 orders</td><td>₹527.43 Cr EPC, at 31 Aug 2026</td></tr>'+
  '<tr><td>Business beyond EPC</td><td>Parks, 350 MWp O&amp;M, BESS, manufacturing</td><td>O&amp;M and a small owned solar portfolio (5.70 MW DC)</td></tr>'+
  '<tr><td>Track record</td><td>1,412 MWp executed, operating since 2011</td><td>126 projects, 321.53 MW DC, since 2020</td></tr>'+
  '</table></div><div class="note"><b>Reading this table:</b> RPEL is similar in scale to Deon but has a longer track record and more business lines. Expect the bankers to ask how the parks, O&amp;M and BESS fit into one equity story, and to test the gap between FY26 profit before tax and cash flow.</div></div>'+
  '<div class="sec"><h2>What it means for RPEL</h2><div class="box">'+
  '<div class="chk"><label><b>Choose the stub date now and state the order book as of that date.</b><small>Use the same date for KPIs, debt and order book.</small></label></div>'+
  '<div class="chk"><label><b>Shape the objects of the issue early.</b><small>Candidates from your own plans: BESS and park equity, debt reduction, working capital with a computed requirement. Every item needs quotations or a computation.</small></label></div>'+
  '<div class="chk"><label><b>Ask each banker whether to go with one lead manager or several.</b><small>Your issue size decides this.</small></label></div>'+
  '<div class="chk"><label><b>Decide on the pre-IPO placement and the confidential route.</b><small>Both are visible in recent filings, and both affect timing.</small></label></div>'+
  '<div class="chk"><label><b>Split EPC and O&amp;M order books in your reporting.</b><small>Bankers and investors will look for the recurring part.</small></label></div>'+
  '</div></div>'+
  '<div class="sec"><h2>Read the source filings</h2><div class="box">'+
  '<p>Deon Energy DRHP (as linked in news coverage): <a href="https://www.bseindia.com/corporates/download/344911/IPO%20Prior/DRHP_20260926052119.zip" target="_blank" rel="noopener">BSE download</a>. It is a zip file with the DRHP.</p>'+
  '<p>Renfra, Integrum, Avaada and Emmvee: find their DRHPs under Filings, then Public Issues on <a href="https://www.sebi.gov.in" target="_blank" rel="noopener">sebi.gov.in</a>.</p>'+
  '<p style="margin:0">Read the Objects of the Issue, Basis for Offer Price, Key Performance Indicators and Risk Factors chapters first.</p></div></div>';
}


var OB_DEF = {n:29, dc:268.13, bess:267.65, cost:781.24, asof:"12 September 2026"};
function obNum(v){ if(v===undefined||v===null) return null; var t=String(v).replace(/[₹,]|MWp|MWh|Crore|Cr/gi,"").trim(); if(t==="") return null; var x=parseFloat(t); return isNaN(x)?null:x; }
function obParse(txt){
  var out=[], lines=txt.split(/\r?\n/), i;
  for(i=0;i<lines.length;i++){
    var ln=lines[i]; if(!ln.trim()) continue;
    var c = ln.indexOf("\t")>-1 ? ln.split("\t") : ln.split(",");
    if(c.length<3) continue;
    var name=c[0].trim(), park=(c[1]||"").trim();
    var dc=obNum(c[2]), bess=obNum(c[3]), cost=obNum(c[4]);
    if(!name) continue;
    if(dc===null && bess===null && cost===null) continue; /* header or note row */
    if(/^total/i.test(name)) continue;
    out.push({name:name, park:park, dc:dc, bess:bess, cost:cost});
  }
  return out;
}
function fmt(x,d){ return x===null||x===undefined?"":x.toLocaleString("en-IN",{minimumFractionDigits:d,maximumFractionDigits:d}); }
function vOrder(){
  var rows = (S.ob && S.ob.rows) ? S.ob.rows : [];
  var live = rows.length>0, n, dc, bess, cost, asof;
  if(live){ n=rows.length; dc=0; bess=0; cost=0; rows.forEach(function(r){dc+=r.dc||0; bess+=r.bess||0; cost+=r.cost||0;}); asof=S.ob.asof; }
  else { n=OB_DEF.n; dc=OB_DEF.dc; bess=OB_DEF.bess; cost=OB_DEF.cost; asof=OB_DEF.asof; }
  var h='<h2>Order book</h2><p class="lede">Pending orders only. Once a project is commissioned it leaves this list. '+(live?'Showing the sheet you loaded below.':'Headline figures are from the latest Order Book-2026 sheet ('+OB_DEF.asof+'). Paste the sheet below to see every order.')+'</p>'+
   '<div class="stats" style="grid-template-columns:repeat(4,1fr)"><div><strong>'+n+'</strong><span>pending orders</span></div><div><strong>₹'+fmt(cost,2)+' Cr</strong><span>total project cost</span></div><div><strong>'+fmt(dc,2)+' MWp</strong><span>solar DC capacity</span></div><div><strong>'+fmt(bess,2)+' MWh</strong><span>BESS capacity</span></div></div>'+
   '<p style="color:var(--muted);margin-top:8px">As of '+esc(asof)+'. Government orders (RVUNL, NTPC) sit at the end of the sheet. Totals are the LOA-stated figures, without GST or land lease.</p>'+
   '<div class="note"><b>Three order book figures are in use.</b> The deck states ₹1,000 Cr. This sheet shows ₹781.24 Cr pending (12 September). The Group model carries ₹680.24 Cr as executing. See the Deck vs model tab and pick one definition and date.</div>';
  if(live){
    var maxc=0; rows.forEach(function(r){ if((r.cost||0)>maxc) maxc=r.cost; });
    var byPark={}; rows.forEach(function(r){ var k=r.park||"Unassigned"; byPark[k]=(byPark[k]||0)+(r.cost||0); });
    var pk=Object.keys(byPark).sort(function(a,b){return byPark[b]-byPark[a];});
    h+='<div class="sec"><h2>By park</h2><div class="box">';
    pk.forEach(function(k){ var w=cost>0?Math.round(byPark[k]/cost*100):0; h+='<div class="res"><span style="width:210px">'+esc(k)+'</span><span style="flex:1;align-self:center"><span class="bar" style="display:block"><b style="width:'+Math.max(w,2)+'%"></b></span></span><span style="width:130px;text-align:right">₹'+fmt(byPark[k],1)+' Cr</span></div>'; });
    h+='</div></div>';
    h+='<div class="sec"><h2>All orders</h2><div class="box tw"><table><tr><th>#</th><th>Client</th><th>Park</th><th>DC MWp</th><th>BESS MWh</th><th>Total ₹ Cr</th><th>Share</th></tr>';
    rows.forEach(function(r,i){ h+='<tr><td>'+(i+1)+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.park)+'</td><td>'+fmt(r.dc,2)+'</td><td>'+fmt(r.bess,2)+'</td><td>'+fmt(r.cost,2)+'</td><td>'+(cost>0&&r.cost!==null?fmt(r.cost/cost*100,1)+"%":"")+'</td></tr>'; });
    h+='<tr><td></td><td><b>Total</b></td><td></td><td><b>'+fmt(dc,2)+'</b></td><td><b>'+fmt(bess,2)+'</b></td><td><b>'+fmt(cost,2)+'</b></td><td></td></tr></table></div></div>';
  }
  h+='<div class="sec"><h2>Load the latest sheet</h2><div class="box"><p>In Excel, select the rows of the order book with these five columns in this order: <b>Client, Park, DC MWp, BESS MWh, Total project cost in ₹ Cr</b>. Copy, paste here and press Load. Header and total rows are skipped. Leave a cell blank when a project has no BESS.</p>'+
   '<textarea id="obtext" rows="8" style="width:100%;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--ink)" placeholder="JSW Green Energy Thirteen Ltd.&#9;Pugal&#9;29&#9;&#9;41.72"></textarea>'+
   '<div style="display:flex;gap:10px;margin-top:10px;align-items:center;flex-wrap:wrap"><input id="obasof" type="text" placeholder="As-of date, e.g. 30 September 2026" style="flex:1;min-width:220px;padding:9px 12px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--ink)"><button id="obload" style="padding:9px 18px;border:0;border-radius:8px;background:var(--cell);color:#fff;cursor:pointer;font-weight:600">Load</button>'+(live?'<button id="obclear" style="padding:9px 18px;border:1px solid var(--line);border-radius:8px;background:var(--panel);cursor:pointer">Clear</button>':'')+'</div></div></div>';
  return h;
}


function vFacts(){
  return '<h2>Business facts</h2><p class="lede">Facts gathered from the banker decks and notes, kept here so numbers stay consistent. Items marked to confirm are not yet tied to a source document.</p>'+
  '<div class="sec"><h2>Parks</h2><div class="box"><p><b>Operating:</b> 7 parks, 630 MWp, 19 projects, 1,223.8 acres. <b>Upcoming:</b> 9 parks, 951 MWp.</p></div></div>'+
  '<div class="sec"><h2>BESS projects</h2><div class="box tw"><table><tr><th></th><th>Project 1</th><th>Project 2</th></tr>'+
  '<tr><td>PFC sanction, ₹ Cr</td><td>143.74</td><td>93.50</td></tr>'+
  '<tr><td>Equity, ₹ Cr</td><td>48.01</td><td>31.06</td></tr></table></div>'+
  '<div class="note">Expected annuity about ₹33 Cr a year in total. Surpura commissioning on 1 March 2027. The MOOWR scheme benefit is about ₹65 Cr. Confirm each against the sanction letters.</div></div>'+
  '<div class="sec"><h2>Concentration</h2><div class="box">'+
  '<div class="chk"><label><b>Order book.</b><small>Wonder is 43% of pending orders and the top five customers are 81%.</small></label></div>'+
  '<div class="chk"><label><b>Billing.</b><small>Wonder is about 20% of billing (11 to 12% of core revenue). The top five are about 30%.</small></label></div></div></div>'+
  '<div class="sec"><h2>Lenders and rating</h2><div class="box"><p>CRISIL BBB Stable. IOB cash credit ₹75 Cr with an enhancement requested. Kotak ₹27 Cr. PFC for BESS. Axis Bank loan for the factory applied for, sanction to confirm.</p></div></div>'+
  '<div class="sec"><h2>FY27 so far</h2><div class="box"><p>April to August billing ₹277.4 Cr (GST inclusive), 4.38 times the same period last year. Q1 FY27: revenue ₹206.07 Cr, EBITDA 20.0%, PBT ₹40.31 Cr. Provisional, subject to audit and review.</p></div></div>'+
  '<div class="sec"><h2>Litigation register</h2><div class="box tw"><table><tr><th>Matter</th><th>Amount</th><th>Status</th></tr>'+
  '<tr><td>Mayur Dye Chem</td><td>Award ₹10.13 Cr, exposure about ₹13.40 Cr</td><td>Section 34 challenge filed, contingent liability</td></tr>'+
  '<tr><td>RSMML, Commercial Court Udaipur</td><td>Suit ₹19.92 Cr, counter-claim ₹8.20 Cr</td><td>Pending, provision to confirm</td></tr>'+
  '<tr><td>Lohia, three arbitrations</td><td>To confirm</td><td>Awards of August 2025 in favour of Rays, Section 34 filed by Lohia</td></tr>'+
  '<tr><td>DGGI service tax</td><td>₹9.72 Cr (see Deck vs model)</td><td>CESTAT appeal</td></tr>'+
  '<tr><td>SBI cash credit</td><td>₹7.09 Cr paid</td><td>Closed under OTS in 2020, no dues certificate April 2022</td></tr>'+
  '<tr><td>Income tax AY 2022-23</td><td>₹21.21 Cr addition</td><td>Deleted on appeal</td></tr></table></div>'+
  '<div class="note">Contingent liabilities per audited accounts: ₹54.34 Cr, including bank guarantees of ₹33.90 Cr.</div></div>'+
  '<div class="sec"><h2>Use of proceeds, draft</h2><div class="box tw"><table><tr><th>Object</th><th>₹ Cr</th></tr>'+
  '<tr><td>BESS factory</td><td>150</td></tr><tr><td>Park infrastructure</td><td>110</td></tr><tr><td>Working capital</td><td>90</td></tr><tr><td>General corporate purposes</td><td>50</td></tr><tr><td><b>Fresh issue</b></td><td><b>400</b></td></tr></table></div>'+
  '<div class="note">General corporate purposes at 12.5% are within the 25% cap. Whether the BESS factory entity sits inside the issuer is still to be decided, and the first object depends on it. OFS only to the extent SCRR 19(2)(b) requires.</div></div>'+
  '<div class="sec"><h2>Cap table</h2><div class="box"><p>53,85,500 shares issued, 54,93,210 fully diluted including the ESOP pool. Rounds at ₹88.89, ₹340 and ₹1,021 per share (audited note, 30 October 2025). One brief quoted ₹1,025, so use the audited figure. Promoter holding: see Deck vs model.</p></div></div>';
}

function vAudit(){
  return '<h2>Audited FY26 review</h2><p class="lede">What the audited statements (signed 8 September 2026, unmodified opinion) show, and what bankers will probe. Consolidated figures unless stated.</p>'+
  '<div class="stats" style="grid-template-columns:repeat(4,1fr)"><div><strong>₹400.1 Cr</strong><span>revenue from operations</span></div><div><strong>₹63.2 Cr</strong><span>profit before tax</span></div><div><strong>₹46.5 Cr</strong><span>profit after tax</span></div><div><strong>₹149.7 Cr</strong><span>net worth</span></div></div>'+
  '<div class="box tw" style="margin-top:16px"><table><tr><th>₹ Cr</th><th>FY25</th><th>FY26 consolidated</th><th>FY26 standalone</th></tr>'+
  '<tr><td>Revenue from operations</td><td>133.51</td><td>400.11</td><td>403.54</td></tr>'+
  '<tr><td>Profit before tax</td><td>36.17</td><td>63.21</td><td>64.71</td></tr>'+
  '<tr><td>Profit after tax</td><td>25.88</td><td>46.49</td><td>47.58</td></tr>'+
  '<tr><td>EBITDA excluding other income (calculated)</td><td></td><td>72.9 (18.2%)</td><td>74.4</td></tr>'+
  '<tr><td>Net worth</td><td>75.05</td><td>149.66</td><td>150.75</td></tr>'+
  '<tr><td>Borrowings and debt to equity</td><td>6.5</td><td>30.2, 0.20x</td><td>30.2</td></tr>'+
  '</table></div>'+
  '<div class="note"><b>Debt to equity basis:</b> 0.20x is total borrowings of ₹30.2 Cr over shareholders fund of ₹150.75 Cr (standalone, Note 28(B) of the audited accounts, 31 March 2026). Use this figure everywhere.</div>'+
  '<div class="note"><b>EBITDA is my calculation</b> (PBT plus finance cost plus depreciation, less other income). Ask the auditor to confirm the definition before it goes in any document.</div>'+
  '<div class="sec"><h2>What bankers will probe</h2><div class="box">'+
  '<div class="chk"><label><b>Accounting framework.</b><small>The statements are on Indian GAAP. The DRHP needs Ind AS restated numbers. EPC revenue is recognised on contract milestones today, so expect adjustments.</small></label></div>'+
  '<div class="chk"><label><b>Revenue mix.</b><small>EPC is about 98% of revenue (₹394 Cr). O&amp;M was ₹3.8 Cr, rent ₹1.0 Cr, generation ₹0.6 Cr. Position O&amp;M as growing annuity income, not a current earnings driver. Group model v5 has O&amp;M at ₹4.0 Cr in FY27 and ₹9.2 Cr in FY28, because each new plant gets one free O&amp;M year first.</small></label></div>'+
  '<div class="chk"><label><b>Receivables.</b><small>Trade receivables are ₹51.0 Cr, and about ₹13.3 Cr (26%) is older than one year, including ₹6.3 Cr older than three years. No doubtful debts are provided. Prepare a collection plan and a provisioning view.</small></label></div>'+
  '<div class="chk"><label><b>Working capital.</b><small>Inventories rose to ₹31.7 Cr, advances to suppliers to ₹33.2 Cr, and short-term borrowings to ₹28.9 Cr, while customer advances were ₹31.8 Cr. Operating cash flow was ₹29.0 Cr against PAT of ₹46.5 Cr.</small></label></div>'+
  '<div class="chk"><label><b>Related parties.</b><small>Sales to Soltown Infra were about ₹16.3 Cr (4% of revenue), with ₹5.5 Cr receivable. Purchases from Cyrun Infra Projects LLP were about ₹9.6 Cr. Both are promoter-linked entities. Decide what to regularise before filing.</small></label></div>'+
  '<div class="chk"><label><b>Contingent liabilities.</b><small>Bank guarantees ₹33.9 Cr, service tax demand ₹9.7 Cr (CESTAT), and a claim of ₹10.1 Cr not acknowledged as debt. Have status notes ready for each.</small></label></div>'+
  '<div class="chk"><label><b>New cost lines.</b><small>Brokerage and commission of ₹4.1 Cr appeared in FY26 (nil in FY25). Bankers will ask what it relates to.</small></label></div>'+
  '<div class="chk"><label><b>Subsidiaries.</b><small>Five wholly owned subsidiaries, all loss-making or early stage at March 2026 apart from the foundation. Loans from RPEL to its subsidiaries stood at ₹4.5 Cr at year end.</small></label></div>'+
  '</div></div>'+
  '<div class="sec"><h2>Pricing context</h2><div class="box"><p>The last private placement was 2,89,000 shares at ₹1,021 each on 30 October 2025, after 5,96,500 shares at ₹340 on 11 July 2024. There are 53.86 lakh shares in issue, so the October 2025 price implies roughly ₹550 Cr of equity value, or about 11 times FY26 EPS of ₹89.10.</p><p style="margin:0">The DRHP must disclose issue prices in the previous 18 months, and bankers will use them to anchor the price band discussion. Decide with them how to explain the step-up from ₹340 to ₹1,021.</p></div></div>'+
  '<div class="sec"><h2>Already in good shape</h2><div class="box">'+
  '<div class="chk"><label><b>Public limited company.</b><small>The CIN ends in PLC and the notes say the company converted from private. My earlier concern about this was wrong.</small></label></div>'+
  '<div class="chk"><label><b>Clean audit.</b><small>Unmodified opinion, no CARO qualifications, no auditor fraud reports, audit trail feature in the accounting software operated throughout the year.</small></label></div>'+
  '<div class="chk"><label><b>No defaults.</b><small>The auditor reports no default on borrowings and no wilful defaulter declaration.</small></label></div>'+
  '<div class="chk"><label><b>Governance in place.</b><small>Committees: Audit, CSR, Stakeholders Relationship, and Nomination and Remuneration. Statutory auditor R. Mohnot and Co LLP, cost auditor K G Goyal and Company, internal auditor Prasanna A Tilak, Company Secretary Mr. Babu Lal Sharma. Two independent directors.</small></label></div>'+
  '<div class="chk"><label><b>Promoter holding.</b><small>77.71% at 31 March 2026 (Rahul Gupta 67.61%, Nidhi Gupta 10.10%). Only these two hold more than 5%. Deck slide 4 shows 78.07% promoter group and 21.93% external. Match the as-of date with the shareholding register before the deck goes out.</small></label></div>'+
  '</div></div>';
}

function vRules(){
  return '<h2>Rules and costs</h2><p class="lede">Working summary of the main rules, updated with the 2026 changes below. Lock-in periods differ between mainboard and SME issues, so use the mainboard row only. SEBI has amended ICDR several times since 2022, so confirm every number with your BRLM and legal counsel before acting on it.</p>'+
  '<div class="sec"><h3>2026 changes to know about</h3><div class="box tw"><table>'+
  '<tr><th>Change</th><th>What it means for RPEL</th></tr>'+
  '<tr><td>ICDR amendment, notified 16 March 2026</td><td>A standardised draft abridged prospectus must accompany the DRHP, and the application form carries a QR code to it. Ask the BRLM to include this in the drafting plan.</td></tr>'+
  '<tr><td>Pledged shares and lock-in (same amendment)</td><td>If lock-in cannot be created on pledged non-promoter shares, the depository marks them non-transferable. Check whether any pre-IPO holders have pledged shares.</td></tr>'+
  '<tr><td>SCRR Rule 19 amended, March 2026</td><td>Minimum public offer is now tiered by post-issue capital, with at least 2.5% of each class offered. Ask counsel which tier applies at your valuation.</td></tr>'+
  '<tr><td>Anchor investors</td><td>50% of anchor shares locked in for 30 days and 50% for 90 days.</td></tr>'+
  '<tr><td>Listing timeline</td><td>Shares list on T+3 after issue close.</td></tr>'+
  '</table></div></div>'+
  '<div class="sec"><h3>Structure and holdings</h3><div class="box tw"><table>'+
  '<tr><th>Topic</th><th>Working rule</th></tr>'+
  '<tr><td>Minimum promoter contribution</td><td>20% of post-issue capital, locked in for 18 months. Promoter shares above that: 6 months.</td></tr>'+
  '<tr><td>Other pre-IPO shareholders</td><td>Locked in for 6 months from allotment in the issue.</td></tr>'+
  '<tr><td>OFS eligibility</td><td>Shares offered by a selling shareholder must be held for at least one year before the DRHP is filed. Ask counsel about the current caps on how much a large shareholder may sell.</td></tr>'+
  '<tr><td>General corporate purposes</td><td>Capped at 25% of gross fresh issue proceeds (combined cap applies with unidentified acquisitions).</td></tr>'+
  '<tr><td>Minimum public shareholding</td><td>25% after listing for most companies. Smaller offer percentages are allowed for larger post-issue market capitalisations, with a path to 25%.</td></tr>'+
  '<tr><td>Financials freshness</td><td>Numbers in the offer document must not be more than 6 months old at issue opening.</td></tr>'+
  '<tr><td>Validity of SEBI observations</td><td>The issue must open within 12 months of the observation letter.</td></tr>'+
  '</table></div></div>'+
  '<div class="sec"><h3>Who gets what in the issue (profitable-company route)</h3><div class="box tw"><table>'+
  '<tr><th>Category</th><th>Share of the net offer</th><th>Notes</th></tr>'+
  '<tr><td>Qualified institutional buyers (QIB)</td><td>Not more than 50%</td><td>Up to 60% of this can go to anchor investors, half of which is reserved for mutual funds.</td></tr>'+
  '<tr><td>Non-institutional investors (NII)</td><td>Not less than 15%</td><td>Bids above ₹2 lakh. Split into small and big NII bands.</td></tr>'+
  '<tr><td>Retail individual investors (RII)</td><td>Not less than 35%</td><td>Bids up to ₹2 lakh.</td></tr>'+
  '<tr><td>Employee reservation</td><td>Optional, limited</td><td>Per-employee ceiling and an overall cap on post-issue capital apply.</td></tr>'+
  '</table></div></div>'+
  '<div class="sec"><h3>Where the money goes: issue expenses</h3><div class="box"><p>For mid-sized mainboard issues, total expenses commonly land somewhere in the mid single-digit percentage of issue size. Treat that as a planning guess and get written quotes.</p>'+
  '<p style="margin:0">Typical components: BRLM and syndicate fees, legal counsel (company and banker), auditor and CA certificates, industry report, Chartered Engineer, registrar, bankers, monitoring agency, printing and advertising, exchange listing fees, SEBI fees and stamp duty on new shares. In an OFS, selling shareholders bear their proportion.</p></div></div>'+
  '<div class="sec"><h3>After listing: what never stops</h3><div class="box"><p>Quarterly results within 45 days and annual results within 60 days of period end. Quarterly shareholding pattern and corporate governance filings. Event disclosures to exchanges within tight time limits. Insider trading rules with a structured digital database. Board and committee meeting calendars that satisfy LODR.</p><p style="margin:0">Build a compliance calendar before listing day; the first missed filing is the most common early penalty.</p></div></div>';
}

function vNotes(){
  var items=[
   ["Start the Ind AS restatement immediately","Restated financials are the longest single item. Companies preparing to list generally need Ind AS-compliant numbers. Confirm the transition date with your auditor in week one."],
   ["Protect the 6-month freshness rule","Pick the stub date now and work backwards. An audit that is a few weeks late can push the launch by a quarter."],
   ["Fix EPC revenue recognition and receivables before anyone asks","Percentage-of-completion working, contract assets, retention money, unbilled revenue and provisioning are the first place a banker or SEBI reviewer will probe in an EPC company."],
   ["Understand customer and tender concentration","Solar EPC order books are lumpy and often depend on a few government or large private buyers. Prepare the top-10 customer view for 3 years plus a risk-factor draft."],
   ["Clean up group and related-party dealings","Inter-company loans, guarantees, common vendors and sales to group entities get heavy scrutiny. Regularise or unwind what you can, and document the rest at arm's length."],
   ["Get lender consents early","Most facilities require lender approval for a change in capital structure. Collect the letters from each lender and note any change-of-control clauses."],
   ["Define materiality before counting litigation","The Board must approve a materiality policy. Everything in the legal chapter depends on it, and changing it late means redoing the whole register."],
   ["Dematerialise promoter shares and fix the share history","Missing PAS-3, SH-4 or payment proof from old allotments is the commonest cause of drafting delays. Start the paper trail audit in month one."],
   ["Plan Board reconstitution","Independent directors and committees need to be real, not ceremonial. Bankers and investors will meet them."],
   ["Lock KPI definitions once","KPIs must be consistent across three years and match the industry report. Changing a definition later invites SEBI questions."],
   ["Use one locked numbers source","Tie every figure in the draft to one dated accounting extract. Different drafts using different pulls of live data cause painful reconciliation late in the process."],
   ["Watch what you say publicly","Publicity during the offer period is restricted. Brief the senior team, marketing and any PR advisor before the DRHP is filed."],
   ["Think about confidential pre-filing","SEBI allows a confidential route where you file privately and release a public version later. It helps with competitive sensitivity but changes the sequencing. Ask your banker."]
  ], h='<h2>Expert notes</h2><p class="lede">What experienced IPO leads watch out for, especially in EPC and project businesses.</p><div class="box">';
  items.forEach(function(x){ h+='<details><summary>'+esc(x[0])+'</summary><p style="margin-top:8px">'+esc(x[1])+'</p></details>'; });
  return h+'</div>';
}

function vGloss(){
  var h='<h2>Glossary</h2><p class="lede">Common IPO terms in plain English.</p><div class="tools"><input type="search" id="gsearch" placeholder="Search a term" aria-label="Search glossary"></div><dl class="gl">';
  GLOSS.forEach(function(g){h+='<div data-txt="'+esc((g[0]+" "+g[1]).toLowerCase())+'"><dt>'+esc(g[0])+'</dt><dd>'+esc(g[1])+'</dd></div>';});
  return h+'</dl>';
}

function vSrc(){
  return '<h2>Sources</h2><p class="lede">Read primary sources first. Blog posts and summaries are useful for orientation but can be out of date.</p>'+
  '<div class="box"><p><b>SEBI</b>: <a href="https://www.sebi.gov.in" target="_blank" rel="noopener">sebi.gov.in</a>. Go to Legal Framework, then Regulations, and open "Issue of Capital and Disclosure Requirements Regulations, 2018" with all amendments. Draft offer documents are under Filings, then Public Issues.</p>'+
  '<p><b>SEBI public issues listing</b> from your earlier research: <a href="https://www.sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&amp;sid=3&amp;ssid=15&amp;smid=10" target="_blank" rel="noopener">SEBI public issues page</a>.</p>'+
  '<p><b>Stock exchanges</b>: <a href="https://www.nseindia.com" target="_blank" rel="noopener">nseindia.com</a> and <a href="https://www.bseindia.com" target="_blank" rel="noopener">bseindia.com</a> host draft and final offer documents, in-principle approval guidelines and listing fee schedules.</p>'+
  '<p style="margin:0"><b>Ministry of Corporate Affairs</b>: <a href="https://www.mca.gov.in" target="_blank" rel="noopener">mca.gov.in</a> for Companies Act forms, ROC filings and Ind AS rules.</p></div>'+
  '<div class="note">Links in your earlier research notes (the Deon Energy DRHP archive, blog checklists and third-party guides) were not verified here. Open each one and check the date and source before relying on it. For the definitive compliance list, use the ICDR regulations and Schedule VI, which your BRLM will work from.</div>'+
  '<div class="sec"><h3>Good reference DRHPs to study</h3><div class="box"><p style="margin:0">Pick 3 or 4 recent mainboard offer documents from listed solar EPC, solar manufacturing and renewable developers on the SEBI or exchange sites. Read their Risk Factors, Objects of the Issue, Basis for Offer Price and MD&amp;A. Note how they define KPIs and how they present order book.</p></div></div>';
}

function vPlan(){
  return '<h2>Deck vs model</h2><p class="lede">Where the banker deck (v10, 17 October 2026) and the Group financial model (v5, 18 October 2026) agree, and where they do not. Close these gaps before a banker or investor sees both.</p>'+
  '<div class="note"><b>Biggest gap:</b> the growth staircase on deck slide 22 is labelled a model draft, but the Group model does not produce it. Either align the deck to the model, or update the model to the plan you want to present.</div>'+
  '<div class="box tw"><table><tr><th>₹ Cr</th><th>FY27</th><th>FY28</th><th>FY29</th><th>FY30</th><th>FY31</th></tr>'+
  '<tr><td>Revenue, deck slide 22</td><td>1,000</td><td>1,313</td><td>1,682</td><td>2,080</td><td>2,482</td></tr>'+
  '<tr><td>Revenue, Group model v5 (consolidated)</td><td>736</td><td>1,762</td><td>1,910</td><td>2,228</td><td>2,399</td></tr>'+
  '<tr><td>EBITDA margin, deck</td><td colspan="5">20% to 23% across the period</td></tr>'+
  '<tr><td>EBITDA margin, model</td><td>20.6%</td><td>12.0%</td><td>10.1%</td><td>9.9%</td><td>8.9%</td></tr>'+
  '<tr><td>PAT, deck</td><td colspan="5">₹150 Cr to ₹400 Cr, FY27 to FY31</td></tr>'+
  '<tr><td>PAT, model</td><td>91.7</td><td>93.5</td><td>86.6</td><td>108.1</td><td>105.1</td></tr>'+
  '</table></div>'+
  '<p style="color:var(--muted);margin-top:8px">Deck CAGR FY27 to FY31 is 25.5%. The model gives about 34%, but almost all of its growth is RPE Technologies BESS container sales from FY28 (₹1,062 Cr, about 4.5% EBITDA margin). Solar EPC and park sales in the model fall from ₹729 Cr in FY27 to ₹658 Cr in FY28 and ₹469 Cr by FY31.</p>'+
  '<div class="sec"><h2>Three order book figures</h2><div class="box tw"><table><tr><th>Figure</th><th>Where it appears</th><th>What it covers</th></tr>'+
  '<tr><td>₹1,000 Cr</td><td>Deck cover and slides</td><td>Stated as the order book. The build-up is not in the files I have.</td></tr>'+
  '<tr><td>₹781.24 Cr</td><td>Order book tab, Order Book-2026</td><td>29 pending orders as of 12 September 2026, including RVUNL and NTPC.</td></tr>'+
  '<tr><td>₹680.24 Cr</td><td>Group model, Order Book tab</td><td>Register projects under execution (₹453.09 Cr) plus signed after register (₹227.15 Cr). RVUNL and NTPC BESS EPC of ₹101 Cr are left out as RPEL contracts with its own SPVs.</td></tr>'+
  '</table></div><p style="color:var(--muted);margin-top:8px">Bankers will ask for the bridge. Decide the definition (executable, signed, pending) and an as-of date, then use that one number everywhere.</p></div>'+
  '<div class="sec"><h2>O&amp;M outlook from the commissioning dates</h2><div class="box tw"><table><tr><th>₹ Cr</th><th>FY27</th><th>FY28</th><th>FY29</th><th>FY30</th><th>FY31</th></tr>'+
  '<tr><td>Total O&amp;M revenue, model v5</td><td>4.0</td><td>9.2</td><td>18.4</td><td>28.7</td><td>39.0</td></tr>'+
  '<tr><td>of which future park plot sales</td><td>0</td><td>0</td><td>5.0</td><td>13.5</td><td>23.1</td></tr>'+
  '</table></div><p style="color:var(--muted);margin-top:8px">Twelve commissioned projects now carry actual dates (Borosil in February 2026, the rest between June and August 2026). O&amp;M billing starts one year after commissioning, so eleven of them first bill in FY28. From FY29 most of the growth depends on park plots still to be sold, so present it as a plan, not as contracted income.</p></div>'+
  '<div class="sec"><h2>Other numbers to reconcile</h2><div class="box">'+
  '<div class="chk"><label><b>MW delivered.</b><small>The deck says 2,000+ MW delivered. The Ground Mounted tracker Summary tab adds up to 528.9 MW, and its project rows add up to about 668 MW. The gap is the 2017-18 line: the Summary hardcodes 54.9 MW, while the detail rows total 194.9 MW because they include the two 70 MW Raising Sun Bhadla projects. Earlier research showed 1,412 MWp executed. Write down exactly what the 2,000+ counts (ground mount, rooftop, parks, grid connectivity) and tie it to a list.</small></label></div>'+
  '<div class="chk"><label><b>Promoter holding.</b><small>Deck slide 4 shows 78.07%. The audited 31 March 2026 figure is 77.71%.</small></label></div>'+
  '<div class="chk"><label><b>JECRC Phase 2 (LE-209).</b><small>The Ground Mounted tracker lists it as commissioned on 31 March 2025. The model Order Book lists it as under execution with 90% of revenue in FY27. Confirm which is right. Its date was not applied to the model.</small></label></div>'+
  '<div class="chk"><label><b>Generation and plants under O&amp;M.</b><small>The tracker Generation tab is filled only for 2012-13 and 2013-14. Bankers may ask for plants under O&amp;M and units generated by year.</small></label></div>'+
  '<div class="chk"><label><b>Park revenue potential.</b><small>One banker deck shows ₹4,743 Cr, another ₹2,853 Cr. Fix the basis (MWp, price per MWp, which parks) before it is shown.</small></label></div>'+
  '<div class="chk"><label><b>FY27 target.</b><small>₹800 to 1,000 Cr in one deck, ₹1,500 Cr in the financials slide, ₹1,495 Cr in the staircase and ₹1,000 Cr in deck v10. Apr to Aug FY27 billing is ₹277.4 Cr (GST inclusive), so ₹1,500 Cr needs about ₹1,000 Cr of revenue from orders not yet in the ₹781.24 Cr pending book. Bankers test assumptions, not totals.</small></label></div>'+
  '<div class="chk"><label><b>Order book count and size.</b><small>22 orders worth ₹783 Cr in one deck, 29 orders worth ₹781.24 Cr in the sheet. Use one list.</small></label></div>'+
  '<div class="chk"><label><b>DGGI service tax.</b><small>₹9.72 Cr in the audited accounts, ₹4.85 Cr in another document. Reconcile with the tax consultant before the legal slide is final.</small></label></div>'+
  '<div class="chk"><label><b>Margin and annuity claims.</b><small>Unit economics work out to about 24% gross margin on one basis and 32% on another, against a 40% plus claim. The annuity of ₹5 lakh per MWp per year needs about 800 to 1,000 MWp to reach ₹40 to 50 Cr by FY30. Confirm both before use.</small></label></div>'+
  '<div class="chk"><label><b>Company CIN.</b><small>Check whether the CIN shows PLC or PTC, since a listed company must be a public limited company.</small></label></div>'+
  '<div class="chk"><label><b>RPE Technologies factory funding.</b><small>Deck slide 19: project cost about ₹90 Cr (machinery about ₹65 Cr), funded entirely from own funds so far, with an Axis Bank loan applied for. Confirm the sanction status before quoting it, and keep the cost consistent with the factory model.</small></label></div>'+
  '</div></div>';
}

function vPrep(){
  return '<h2>Meeting prep</h2><p class="lede">For the investor and merchant banker (BRLM) meetings. Know these cold, and answer the rest by saying what you will check and when.</p>'+
  '<div class="sec"><h2>Numbers to know</h2><div class="box tw"><table><tr><th>Item</th><th>Figure</th><th>Basis</th></tr>'+
  '<tr><td>FY26 revenue</td><td>₹403.5 Cr standalone, ₹400.1 Cr consolidated</td><td>Audited</td></tr>'+
  '<tr><td>FY26 PAT</td><td>₹47.6 Cr standalone, ₹46.5 Cr consolidated</td><td>Audited</td></tr>'+
  '<tr><td>Net worth</td><td>₹150.75 Cr standalone</td><td>Audited, 31 Mar 2026</td></tr>'+
  '<tr><td>Debt to equity</td><td>0.20x (₹30.2 Cr over ₹150.75 Cr)</td><td>Audited</td></tr>'+
  '<tr><td>Promoter holding</td><td>77.71% at 31 Mar 2026</td><td>Reconcile with deck 78.07%</td></tr>'+
  '<tr><td>Last private round</td><td>₹1,021 per share on 30 Oct 2025, ₹340 on 11 Jul 2024</td><td>Disclosed in the DRHP for 18 months</td></tr>'+
  '<tr><td>Order book</td><td>₹1,000 Cr on the deck</td><td>Needs the bridge on the Deck vs model tab</td></tr>'+
  '<tr><td>O&amp;M revenue</td><td>₹3.8 Cr FY26, ₹4.0 Cr FY27, ₹9.2 Cr FY28</td><td>Model v5</td></tr>'+
  '</table></div></div>'+
  '<div class="sec"><h2>How valuation will be discussed</h2><div class="box">'+
  '<details><summary>Multiples on peers</summary><p style="margin-top:8px">P/E on forward earnings is the first lens. EV/EBITDA suits RPEL because debt is low. EV to order book and EV to sales are used for EPC. Bankers choose the listed peer set, so ask for their list and the logic. Pull live multiples before the meeting, because I have not.</p></details>'+
  '<details><summary>Sum of the parts</summary><p style="margin-top:8px">RPEL has different businesses: EPC and park sales, O&amp;M as recurring income, BESS and transformer manufacturing, and owned assets. Each can take its own multiple or a DCF. Use it to argue that a pure EPC multiple undervalues the O&amp;M and manufacturing mix, but only once the model supports the mix.</p></details>'+
  '<details><summary>DCF</summary><p style="margin-top:8px">FY27 to FY31 projections from the Group model. The discount rate, terminal growth and working capital assumptions get challenged first. Resolve the deck vs model gap before showing any DCF.</p></details>'+
  '<details><summary>IPO discount</summary><p style="margin-top:8px">Issues are usually priced at a discount to listed peers so there is room on listing. Ask each banker how much they expect and why. The step from ₹340 to ₹1,021 in the last two private rounds will be examined in the price band discussion.</p></details>'+
  '</div></div>'+
  '<div class="sec"><h2>What investors will ask</h2><div class="box">'+
  '<div class="chk"><label><b>Customer concentration.</b><small>Top 5 and top 10 customers as a share of revenue for 3 years. The deck has no concentration line, so have the numbers ready.</small></label></div>'+
  '<div class="chk"><label><b>Working capital and receivables.</b><small>Receivables older than one year are about 26% of the total. Have a collection plan and a provisioning view.</small></label></div>'+
  '<div class="chk"><label><b>Order book quality.</b><small>What is executable, by when, and at what margin. Show EPC and O&amp;M separately.</small></label></div>'+
  '<div class="chk"><label><b>The growth plan.</b><small>Why revenue reaches the staircase figures and why margin stays at 20% to 23% while manufacturing grows. See the Deck vs model tab.</small></label></div>'+
  '<div class="chk"><label><b>Use of proceeds.</b><small>Fresh issue vs OFS split, and what the money funds. A pure OFS reads weakly.</small></label></div>'+
  '<div class="chk"><label><b>Related parties and contingent liabilities.</b><small>Soltown Infra, Cyrun Infra Projects LLP, the factory land leased from a promoter entity, guarantees and the service tax demand. Have the status of each.</small></label></div>'+
  '</div></div>'+
  '<div class="sec"><h2>What to ask the bankers</h2><div class="box">'+
  '<div class="chk"><label><b>Track record.</b><small>Their last solar and infra IPOs, subscription and post-listing performance.</small></label></div>'+
  '<div class="chk"><label><b>Fees and structure.</b><small>Retainer vs success fee, expense cap, how fees split across several BRLMs, and whether they underwrite.</small></label></div>'+
  '<div class="chk"><label><b>Timeline and the 6-month rule.</b><small>Which stub date, and when audited numbers go stale.</small></label></div>'+
  '<div class="chk"><label><b>Team.</b><small>Who works on the deal day to day, and their experience with EPC companies.</small></label></div>'+
  '<div class="chk"><label><b>Pre-IPO placement and confidential filing.</b><small>Whether they recommend either, and the effect on timing.</small></label></div>'+
  '</div></div>'+
  '<div class="note">Say "I will check and send it today" when you are not sure. A wrong number costs more than a short delay. Confirm every SEBI rule and fee figure with your BRLM and counsel.</div>';
}

var RENDER = {overview:vOverview, roadmap:vRoadmap, elig:vElig, team:vTeam, docs:vDocs, drhp:vDrhp, peers:vPeers, order:vOrder, facts:vFacts, audit:vAudit, plan:vPlan, prep:vPrep, rules:vRules, notes:vNotes, gloss:vGloss, src:vSrc};

/* ---------- render + events ---------- */
function drawNav(){
  var h='<div class="brand">IPO Control Room<small>Rays Power Experts Ltd</small></div>';
  VIEWS.forEach(function(v){h+='<button data-v="'+v[0]+'"'+(v[0]===cur?' aria-current="true"':"")+'>'+v[1]+'</button>';});
  $("#nav").innerHTML=h;
}
function render(scroll){
  $("#main").innerHTML=RENDER[cur]();
  drawNav();
  if(cur==="elig") evalElig();
  if(scroll) window.scrollTo(0,0);
}
document.addEventListener("click",function(e){
  if(e.target.id==="obload"){ var rows=obParse($("#obtext").value); if(rows.length){ S.ob={rows:rows, asof:($("#obasof").value||"latest sheet")}; save(); render(false); } return; }
  if(e.target.id==="obclear"){ S.ob=null; save(); render(false); return; }
  var b=e.target.closest("button[data-v]");
  if(b){ cur=b.getAttribute("data-v"); render(true); }
});
document.addEventListener("change",function(e){
  var t=e.target;
  if(t.matches("input[data-k]")){
    S[t.getAttribute("data-k")][t.getAttribute("data-id")]=t.checked; save();
    var row=t.closest(".chk"); if(row) row.classList.toggle("done",t.checked);
    if(cur==="overview") render(false);
    if(cur==="docs"){
      var p=progress(); DOCS.forEach(function(c,ci){var n=0; c.i.forEach(function(_,ii){if(S.docs[ci+"-"+ii]) n++;}); var el=$('[data-cnt="'+ci+'"]'); if(el){el.textContent=n+" / "+c.i.length; el.classList.toggle("ok",n===c.i.length);}});
      var lede=$(".lede"); if(lede) lede.textContent="Your data-room checklist: "+p.dd+" of "+p.dt+" ready. Each group below is one folder in the data room.";
      if($("#donly").checked) filterDocs();
    }
  }
  if(t.matches("select[data-t]")){ S.team[t.getAttribute("data-t")]=t.value; save(); t.closest(".trow").classList.toggle("ap",t.value==="Appointed"); }
  if(t.id==="donly") filterDocs();
});
document.addEventListener("input",function(e){
  var t=e.target;
  if(t.matches("input[data-e]")){ S.elig[t.getAttribute("data-e")]=t.value; save(); evalElig(); }
  if(t.id==="dsearch") filterDocs();
  if(t.id==="gsearch"){ var q=t.value.toLowerCase(); $$(".gl > div").forEach(function(d){d.classList.toggle("hide",d.getAttribute("data-txt").indexOf(q)===-1);}); }
});
render(false);
/* one-time light-up of the panel on first load */
(function(){ var cells=$$(".panel i.on"); cells.forEach(function(c){c.classList.remove("on");}); cells.forEach(function(c,i){ setTimeout(function(){c.classList.add("on");},30+i*22); }); })();
