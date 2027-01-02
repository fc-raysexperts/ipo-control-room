/* ---------- state ---------- */
var KEY = "rpel-ipo-control-room-v1";
var S = { docs:{}, team:{}, steps:{}, elig:{}, ob:null, week:{}, chst:{}, scan:null, live:null };
try { var raw = localStorage.getItem(KEY); if (raw) { var p = JSON.parse(raw); S.docs=p.docs||{}; S.team=p.team||{}; S.steps=p.steps||{}; S.elig=p.elig||{}; S.ob=p.ob||null; S.week=p.week||{}; S.chst=p.chst||{}; S.scan=p.scan||null; S.live=p.live||null; } } catch(e) {}
function save(){ try { localStorage.setItem(KEY, JSON.stringify(S)); } catch(e) {} }

/* ---------- data ---------- */
var STEPS = [
 {id:"s1", t:"Align promoters and Board on the basics", d:"Mainboard or SME, rough issue size, fresh issue vs offer for sale (OFS), target listing window, budget. Write it on one page and get it signed off."},
 {id:"s2", t:"Run the eligibility check", d:"Use the Can We List? tab with restated numbers for the last 3 full years. Sit with your statutory auditor for this."},
 {id:"s3", t:"Form the internal IPO team", d:"Finance, legal, company secretary, operations (project data), HR, IT. One weekly war-room meeting with a fixed agenda and an action tracker."},
 {id:"s4", t:"Shortlist 5 to 6 merchant bankers and send an RFP", d:"Ask for fee, team, sector track record, investor reach and a view on valuation. Hold presentations in week 3 or 4."},
 {id:"s5", t:"Check auditor readiness", d:"Valid ICAI peer review certificate, Ind AS capability, and capacity to restate 3 years plus a stub period in about 10 weeks."},
 {id:"s6", t:"Open the data room", d:"Use the same 12 folders as the Documents tab. One owner per folder. Version names and dates on every file."},
 {id:"s7", t:"Start the litigation and contingent liability register", d:"Company, promoters, directors, subsidiaries and group companies. Include tax, GST, labour, arbitration and regulatory notices."},
 {id:"s8", t:"List related-party and group-company clean-up items", d:"Inter-company loans, guarantees, sales and purchases with group entities, common vendors. Decide what to unwind before filing."},
 {id:"s9", t:"Take the Board resolution to explore the IPO and set up an IPO committee", d:"The committee handles day-to-day approvals so the full Board is not needed for every signature."},
 {id:"s11", t:"Plan the Ind AS restatement of the FY26 audited accounts", d:"The audited FY26 statements are on Indian GAAP (Accounting Standards). The DRHP needs restated Ind AS financials, and EPC revenue recognition (milestone-based today) is the main change. Agree scope and dates with the auditor."},
 {id:"s10", t:"Approve an issue-expense budget", d:"Ask each advisor for a written quote. Track quoted vs actual from day one."},
 {id:"s12", t:"Reconcile the deck, the model and the audited accounts", d:"Growth staircase, order book, MW delivered and promoter holding show different numbers in different files (see the Plan and Targets tab). Fix one version of each before it goes to a banker."}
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
 {id:"t10", crit:1, r:"Independent directors and Board committees", d:"In place today: two independent directors (Mr. Satya Narayan Vijayvergiya, Mr. Jai Shanker Prasad Bansal) and the Audit, CSR, Stakeholders Relationship, and Nomination and Remuneration committees. Still to settle: the Risk committee if counsel says it applies, the IPO committee, and whether the Board meets the listing requirements on independent directors and a woman independent director (none is shown on deck slide 21).", w:"Month 2 to 5", h:"Have counsel test the current Board and committee composition against listing rules. Add people with real finance, legal or energy-sector standing. Background checks come first."},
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
 {id:"t21", crit:0, r:"Chief Financial Officer (key managerial personnel)", d:"A listed company needs a CFO as a key managerial person, and the CFO signs the DRHP declaration with the directors. The finance team is being rebuilt: one combined Finance Controller and Cost Accountant (CMA) role is planned because cost audit applies, and job descriptions for a Legal head and a Company Secretary with RBI, FEMA and funding knowledge are drafted.", w:"Month 1 to 3", h:"Decide who is designated CFO and from when, and take it to the Board. Ask the BRLM and counsel what they expect from the CFO, the Compliance Officer and the head of legal before filing."},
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
 ["overview","Start Here"],["week","This Week"],["chk","Checklist Status"],["drive","Drive Sync"],["live","Data Room"],["roadmap","Roadmap"],["elig","Can We List?"],["team","Who to Appoint"],
 ["docs","Documents and Data"],["drhp","DRHP Chapters"],["drhpd","DRHP Data"],["peers","Peer DRHPs"],["order","Order Book"],["facts","Business Facts"],["audit","FY26 Review"],["plan","Plan and Targets"],["prep","Meeting Prep"],["rules","Rules and Costs"],["notes","Expert Notes"],
 ["gloss","Glossary"],["src","Sources"],["figs","Figures"],["internal","Internal"]
];
var cur = "overview";

function vOverview(){
  var p=progress(), lit=Math.round(p.pct/100*60), cells="", i;
  for(i=0;i<60;i++) cells+='<i data-i="'+i+'" class="'+(i<lit?"on":"")+'"></i>';
  var next = STEPS.filter(function(s){return !S.steps[s.id];})[0];
  var h='<section class="hero"><div>'+
   '<h1>RPEL IPO control room</h1>'+
   '<p class="lede" style="margin-top:14px">Everything needed to lead the IPO, from the first Board conversation to listing day. Tick things off as you go. The panel on the right lights up as readiness grows, and this page remembers your progress in this browser.</p>'+
   '<div class="big">'+p.pct+'%</div><div class="bar" aria-hidden="true"><b style="width:'+p.pct+'%"></b></div>'+
   '<p style="color:var(--muted);margin-top:8px">'+(next?'Next action: '+esc(next.t):'All starter steps are done. Move to the Documents tab.')+'</p>'+
   '</div><div class="panel" aria-label="Readiness panel, '+p.pct+' percent lit">'+cells+'</div></section>'+
   '<div class="stats"><div><strong>'+p.dd+' / '+p.dt+'</strong><span>documents ready</span></div>'+
   '<div><strong>'+p.tc+' / '+p.tn+'</strong><span>must-have advisors appointed</span></div>'+
   '<div><strong>'+p.sd+' / '+p.sn+'</strong><span>starter steps done</span></div></div>'+
   weekCard()+'<div class="sec"><h2>How an IPO runs, in eight moves</h2><p class="lede">Total time from kick-off to listing is usually 10 to 12 months when the house is in order.</p>'+
   '<ol class="flow"><li><b>Decide</b>Structure, size, timing, budget.</li><li><b>Appoint</b>Banker, lawyers, auditor, agencies.</li><li><b>Restate</b>3 years plus stub, Ind AS.</li><li><b>Diligence</b>Business, legal, tax, financial.</li><li><b>Draft and file</b>DRHP to SEBI and exchanges.</li><li><b>SEBI observations</b>Queries, replies, approval letter.</li><li><b>Market</b>RHP, price band, anchors.</li><li><b>List</b>Issue opens 3+ days, then listing.</li></ol></div>'+
   '<div class="sec"><h2>Your first steps as IPO lead</h2><p class="lede">Do these in the first three to four weeks (twelve steps). Nothing else moves until they are done.</p><div class="box">';
  STEPS.forEach(function(s){
    h+='<div class="chk'+(S.steps[s.id]?" done":"")+'"><input type="checkbox" id="'+s.id+'" data-k="steps" data-id="'+s.id+'"'+(S.steps[s.id]?" checked":"")+'><label for="'+s.id+'">'+esc(s.t)+'<small>'+esc(s.d)+'</small></label></div>';
  });
  h+='</div></div><div class="sec"><h2>Your weekly rhythm</h2><div class="box"><p><b>Monday:</b> IPO war-room with all workstream owners. Review the action tracker, not the story.</p><p><b>Wednesday:</b> Drafting session with banker and counsel on the chapter of the week.</p><p style="margin:0"><b>Friday:</b> Data-room check. Which documents are still pending, who owns them, and by when.</p></div></div>';
  h+='<div class="sec"><h2>What is new</h2><div class="box">'+
   '<div class="chk"><label><b>Audited FY26 accounts, restatement draft and due diligence drafts.</b><small>The signed FY26 statements (auditor report of 8 Sep 2026) are now the source of the consolidated FY26 figures on the Figures tab. A management draft of the restated Ind AS information, a draft industry report and starting drafts for the five due diligence advisers are in Drive. Checklist Status (chapters 7, 13, 20, 21 and 22), the timeline and the newer-than-DRHP rows on DRHP Data show where each one stands.</small></label></div>'+
   '<div class="chk"><label><b>New tab: Data Room.</b><small>Fills itself from the daily read of the IPO data room: figures by company and year, the written details of the papers under the DRHP chapter they belong to, and the registers (loans, guarantees, approvals, properties and more). Drive Sync, Checklist Status and Documents and Data use the same daily file counts, and Documents and Data shows which checklist items already have a paper in the data room.</small></label></div>'+
   '<div class="chk"><label><b>New tab: Figures.</b><small>The numbers that appear on more than one tab are kept once, in a figures file (js/data/figures.js on the website), and every tab follows them. The tab lists each figure with its date and source and shows where it is used.</small></label></div>'+
   '<div class="chk"><label><b>New tab: DRHP Data.</b><small>The Final DRHP laid out chapter by chapter in one place: the offer, price and ownership after the issue, objects, holders, Board, financials, business, storage, borrowings, litigation and open items, with a short read of what the numbers say and a section of facts newer than the DRHP (bank dates and rates, the tax and arbitration updates, and the queries from the auditors). <button class="lk" data-v="drhpd">Open DRHP Data</button> Bank balances and customer advances at 21 October were corrected to the latest Zoho Books.</small></label></div>'+
   '<div class="chk"><label><b>Three new tabs: This Week, Checklist Status and Drive Sync.</b><small>This Week is the plan for Fri 23 to Fri 30 Oct 2026 with the steps for each task. Checklist Status shows where each of the 34 DRHP chapters stands. Drive Sync links the page to the Project Inferno data room and shows which folders are still empty.</small></label></div>'+
   '<div class="chk"><label><b>Documents and Data now shows Drive counts.</b><small>Each group shows the files and empty folders in the matching data-room folders.</small></label></div>'+
   '<div class="chk"><label><b>Past figures now show once.</b><small>Where the same past figure appeared in more than one source, the dashboard shows only <b>the most trustworthy one</b>, in this order: Zoho Books, the audited accounts, other official records, live websites or databases, then documents provided earlier. <u>Projections, targets and plans are kept as they were.</u> See the Sources tab.</small></label></div>'+
   '<div class="chk"><label><b>Order Book tab.</b><small>The comparison section is removed, and the Billed FY26, Billed FY27 and Still to bill columns are no longer in the project table.</small></label></div>'+
   '<div class="chk"><label><b>Plan and Targets tab.</b><small>Projections and management items are kept. The past figures in it (promoter holding, service tax, net worth, H1 FY27 and FY26 figures in circulated documents) show one value.</small></label></div>'+
   '<div class="chk"><label><b>Business Facts and Meeting Prep.</b><small>Past figures that had two or three values (customer shares, receivables, debt, subsidiary funding, H1 FY27) now show the ledger value only.</small></label></div>'+
   '<div class="chk"><label><b>FY26 Review rebuilt from Zoho Books only.</b><small>It now shows profit and loss for FY25, FY26 (by quarter) and FY27 to date, balance sheets at four dates, customers, suppliers, borrowings and the books of three subsidiaries. No comparisons or matches are shown.</small></label></div>'+
  '<div class="chk"><label><b>Deck vs model is now Plan and Targets.</b><small>FY27 revenue targets are measured against the ledger (₹{{rev_fy27_21oct}} Cr booked, 56% of the year gone), the MIS order book stands on its own, and the items only management can settle are listed with the related Zoho figure. A ledger records actuals, so it cannot settle forecasts, deck claims, land or legal facts.</small></label></div>'+
  '<div class="chk"><label><b>Audit points moved to Meeting Prep.</b><small>Accounting framework, receivables, related parties, contingent liabilities, XBRL filings, pricing context and governance now sit under Meeting Prep, with Zoho figures where the books have them.</small></label></div>'+
  '<div class="chk"><label><b>Zoho findings to know.</b><small>FY26 payroll, depreciation and income tax were all booked in the March quarter, and FY27 has no depreciation or income tax provision yet, so FY27 profit is before those entries. Zoho cash flow and ratio reports gave unusable results and are left out, and Zoho sales orders are billing documents, not an order book.</small></label></div>'+
   '<div class="chk"><label><b>Order Book tab rebuilt from the MIS Finance Dashboard.</b><small>All 38 projects with price, capacity and billing. The MIS Current Order Book of ₹{{ob_open_fy27}} Cr is the opening FY27 position. Today the unbilled backlog is ₹{{ob_to_bill}} Cr.</small></label></div>'+
  
  
  
   '<div class="chk"><label><b>Lenders and rating: full terms.</b><small>IOB, Kotak, TReDS, PFC, Axis and Oxyzo now show limits, security and status, with the working capital arithmetic against the CMA.</small></label></div>'+
  
   '<div class="chk"><label><b>Land, wind and O&amp;M scale.</b><small>Park acreage and ownership differ across decks, wind projects appear only in the August banker deck, and the O&amp;M book is quoted two ways. All listed on Plan and Targets.</small></label></div>'+
  
  
   '<div class="chk"><label><b>Valuation bridge tested.</b><small>The August deck path to ₹10,000 Cr uses a 15% PAT margin. Audited FY26 is 11.8%. See Meeting Prep and Plan and Targets.</small></label></div>'+
  
  
   '<div class="chk"><label><b>Also new.</b><small>Surpura SPV funding mix, shareholding statements, net worth figures, a CFO role on the Team tab, and offers not yet in the order book.</small></label></div>'+
  
   '<div class="chk"><label><b>Peer DRHPs tab: banker table.</b><small>Deals per bank in the ₹500 to 1,500 Cr band, aftermarket record of 8 deals, and the competing issues in the pipeline.</small></label></div>'+
   '<div class="chk"><label><b>Business Facts tab expanded.</b><small>Ownership and Board, group structure, factory economics, debt at 30 September, FY26 customers and suppliers, KPMG and Arin Power matters, 2030 growth agenda, ready answers to reuse.</small></label></div>'+
   '<div class="chk"><label><b>XBRL filings of the FY26 annual report.</b><small>The standalone and consolidated XBRL PDFs showed 50 and 24 items that differ from the audited accounts, including the shareholding table. Confirm they are corrected before restated numbers are built.</small></label></div>'+
   '<div class="chk"><label><b>Plan and Targets: 9 new open items.</b><small>The ₹1,000 Cr order book has a ₹218.76 Cr balancing figure, factory cost and area differ, and DRHP timing.</small></label></div>'+
   '<div class="chk"><label><b>New tab: Plan and Targets (first called Deck vs model).</b><small>The banker deck and the Group model disagree on revenue, margin and PAT from FY27. Order book, MW delivered and promoter holding also need one agreed figure.</small></label></div>'+
   '<div class="chk"><label><b>New tab: Meeting Prep.</b><small>Numbers to know cold, valuation methods, expected investor and banker questions.</small></label></div>'+
   '<div class="chk"><label><b>Governance marked in place.</b><small>Four Board committees, two independent directors, Company Secretary, cost auditor and internal auditor. Readiness score rises accordingly.</small></label></div>'+
   '<div class="chk"><label><b>O&amp;M revenue now follows actual commissioning dates.</b><small>The Group model uses dates from the Ground Mounted tracker for 12 commissioned projects. FY27 O&amp;M is ₹4.0 Cr and FY28 is ₹9.2 Cr.</small></label></div>'+
   '<div class="chk"><label><b>Debt to equity corrected to 0.20x</b><small>on the audited basis. The earlier 0.14x could not be traced to the accounts and was removed from the deck cover.</small></label></div>'+
   '<div class="chk"><label><b>New tab: Business Facts.</b><small>Parks, BESS projects, order book concentration, lenders, FY27 year to date, litigation register, use of proceeds draft and cap table, taken from the banker decks and notes built in this work.</small></label></div>'+
   '<div class="chk"><label><b>Peer DRHPs tab: same-name caution and banker track record.</b><small>Rays Power Infra Ltd is a different company. Added what to probe with each banker.</small></label></div>'+
   '<div class="chk"><label><b>Plan and Targets: more open items.</b><small>Park revenue potential, FY27 target, order book count, DGGI amount.</small></label></div>'+
   '</div></div>';
  return h;
}

function vRoadmap(){
  var h='<h2>Roadmap</h2><p class="lede">A realistic 12-month plan from October 2026, assuming the September 2026 half-year is used as the stub period. Your banker will refine the dates.</p><div class="note"><b>Two timelines.</b> This roadmap is the banker-style sequence over 12 months. The This Week tab compresses the steps the Company controls into 23 to 30 Oct 2026. They differ mainly on the restated Ind AS financials (about 10 weeks here) and on the BRLM\'s due diligence, so treat 30 Oct as a target.</div><div class="box gwrap"><div class="gantt"><div></div>';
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
  var h='<h2>Who to Appoint</h2><p class="lede">Twenty roles. The first eleven are mandatory or practically unavoidable for a mainboard IPO. Update the status as you go.</p>';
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
  var h='<h2>Documents and Data</h2><p class="lede">Your data-room checklist: '+p.dd+' of '+p.dt+' ready. Each group below is one folder in the data room.</p>'+
   '<div class="note"><b>Linked to Drive.</b> Each group shows the files and empty folders in the matching data-room folders. Ticking a document here is still your call. <button class="lk" data-v="drive">Open Drive Sync</button></div>'+
   lvDocTools()+'<div class="tools"><input type="search" id="dsearch" placeholder="Search documents" aria-label="Search documents"><label><input type="checkbox" id="donly"> Show pending only</label></div>';
  DOCS.forEach(function(c,ci){
    var done=0; c.i.forEach(function(_,ii){if(S.docs[ci+"-"+ii]) done++;});
    h+='<div class="sec dcat" style="margin-top:22px"><div class="cathead"><h3>'+esc(c.c)+'</h3><span>'+driveStatPill(DOCS_MAP[ci])+'<span class="pill '+(done===c.i.length?"ok":"")+'" data-cnt="'+ci+'">'+done+' / '+c.i.length+'</span></span></div><div class="box">';
    c.i.forEach(function(t,ii){
      var k=ci+"-"+ii, on=!!S.docs[k];
      h+='<div class="chk doc'+(on?" done":"")+'" data-txt="'+esc(t.toLowerCase())+'"><input type="checkbox" id="d'+k+'" data-k="docs" data-id="'+k+'"'+(on?" checked":"")+'><label for="d'+k+'">'+esc(t)+lvDocFound(ci,ii)+'</label></div>';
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
    h+='<details open><summary>'+esc(c.c)+'</summary><p style="margin-top:8px">'+esc(c.w)+'</p><p><b>Who supplies it:</b> '+esc(c.src)+'</p><p style="margin:0"><b>Expert tip:</b> '+esc(c.tip)+'</p></details>';
  });
  h+='</div><div class="note"><b>Best shortcut:</b> download the DRHPs of 3 to 4 recent solar and renewable issuers from SEBI or the exchange websites and read their Risk Factors, Objects and MD&amp;A chapters side by side. Your banker will draft to that standard, so knowing it saves weeks.</div>';
  return h;
}


function vPeers(){
  return '<div class="note"><b>Do not mix up the names.</b> Rays Power Infra Ltd (RPIL) is a different company from Rays Power Experts Limited. Its numbers (about 14.6x EV/EBITDA, 19.2x P/E, 4.2x P/B, a private round at ₹92 per share in September 2025) come from its own FY25 filings, and its IPO was <b>withdrawn on 13 March 2026</b>. Its FY25 consolidated revenue was ₹1,220.6 Cr and EBITDA ₹191.4 Cr, with borrowings of ₹270.45 Cr, mostly invoice discounting. Use it only as a loose reference, <u>never as an RPEL data point</u>. RPEL last rounds: ₹340 and ₹{{price_oct25}} per share (30 October 2025).</div>'+
  '<h2>Peer DRHPs</h2><p class="lede">What recent renewable and solar issuers filed, and what it means for RPEL. Details come from news coverage of the filings, so open each DRHP and confirm before you rely on a number.</p>'+
  '<div class="sec"><h2>Recent filings</h2><div class="box tw"><table>'+
  '<tr><th>Company</th><th>Filed</th><th>Offer</th><th>Objects of the issue</th><th>Lead manager</th></tr>'+
  '<tr><td>Deon Energy<br><small>Solar EPC, Ahmedabad</small></td><td>26 Sep 2026</td><td>Fresh issue of up to 72 lakh shares and OFS of up to 20 lakh shares by promoters</td><td>₹95.80 Cr for a 30 MW DC generation plant in Gujarat, ₹75 Cr for working capital</td><td>Valmiki Leela Capital (sole)</td></tr>'+
  '<tr><td>Renfra Energy India<br><small>Solar and wind EPC, Tamil Nadu</small></td><td>1 Jul 2026</td><td>Fresh issue up to ₹430 Cr plus OFS of 47.95 lakh shares. Pre-IPO placement up to ₹50 Cr</td><td>₹160 Cr to redeem NCDs, working capital, general corporate purposes</td><td>Unistone Capital (sole)</td></tr>'+
  '<tr><td>Integrum Energy Infrastructure<br><small>C&amp;I renewables, Bengaluru</small></td><td>Sep 2026</td><td>Fresh issue plus OFS</td><td>Debt reduction, working capital, expansion</td><td>Check the DRHP</td></tr>'+
  '<tr><td>Avaada Electro<br><small>Solar modules</small></td><td>Updated DRHP, Aug 2026</td><td>₹7,600 Cr: fresh ₹1,600 Cr plus OFS ₹6,000 Cr by the promoter entity</td><td>₹1,200 Cr of the fresh issue for debt repayment</td><td>Filed under the confidential route (UDRHP)</td></tr>'+
  '<tr><td>Emmvee Photovoltaic<br><small>Solar modules</small></td><td>Jul 2025</td><td>₹3,000 Cr: fresh ₹2,143.86 Cr plus OFS ₹856.14 Cr. Pre-IPO up to ₹428.77 Cr</td><td>Debt repayment of about ₹1,608 Cr, working capital, general corporate purposes (capped at 25%)</td><td>JM Financial, IIFL Capital, Jefferies, Kotak (four)</td></tr>'+
  '</table></div></div>'+
  '<div class="sec"><h2>Bankers: track record and what to probe</h2>'+
  '<p style="color:var(--muted)">From the banker track record note: 19 renewable, power and EPC IPOs listed December 2023 to September 2026, with 24 banks as BRLMs. <b>12 of the 19</b> raised ₹500 to 1,500 Cr, the range closest to RPEL. Every BRLM is counted equally, so the sheet does not show who led.</p>'+
  '<div class="box tw"><table><tr><th>Bank</th><th>Deals</th><th>In band</th><th>What to probe</th></tr>'+
  '<tr><td>IIFL Capital</td><td>8</td><td>6</td><td>Which of Kanohar, Powerica, Karamtara, Laser Power, Oswal Pumps and Ceigall it led, and how the 2026 issues were priced</td></tr>'+
  '<tr><td>ICICI Securities</td><td>8</td><td>5</td><td>Whether a ₹500 to 1,500 Cr mandate gets senior attention beside its ₹1,800 to 2,900 Cr deals</td></tr>'+
  '<tr><td>Axis Capital</td><td>5</td><td>4</td><td>Its role on Atlanta (about +140% on last price) and Transrail (+36.6% on listing)</td></tr>'+
  '<tr><td>Motilal Oswal</td><td>5</td><td>4</td><td>Solar manufacturing and rooftop experience, and why Saatvik opened flat</td></tr>'+
  '<tr><td>JM Financial</td><td>7</td><td>3</td><td>Renewable IPP and module work, and appetite for a smaller mandate</td></tr>'+
  '<tr><td>Nuvama</td><td>6</td><td>3</td><td>Solarworld, the only solar EPC issue in the record, and Kanohar trading since listing</td></tr>'+
  '<tr><td>SBI Capital Markets</td><td>4</td><td>2</td><td>Its role on Fujiyama (₹828 Cr) and Solarworld (₹490 Cr)</td></tr>'+
  '<tr><td>Kotak Mahindra Capital</td><td>4</td><td>0</td><td>Whether it takes a smaller mandate, and check any existing group relationship first</td></tr>'+
  '</table></div>'+
  '<p style="color:var(--muted);margin-top:8px">Jefferies, JP Morgan, Nomura, UBS and HSBC have no deal below ₹1,800 Cr in this record.</p>'+
  '</div><div class="sec"><h2>Aftermarket record, 8 of 19 deals</h2>'+
  '<div class="box tw"><table><tr><th>Deal</th><th>Listed</th><th>BRLMs</th><th>As recorded</th></tr>'+
  '<tr><td>Kanohar Electricals</td><td>16 Sep 2026</td><td>Nuvama, IIFL</td><td>+18.9% at close, last price about +78%</td></tr>'+
  '<tr><td>Juniper Green Energy</td><td>6 Aug 2026</td><td>ICICI Sec, HSBC, JM, Kotak</td><td>+8.9% at open, +15.4% at close</td></tr>'+
  '<tr><td>Powerica</td><td>2 Apr 2026</td><td>ICICI Sec, IIFL, Nuvama</td><td>-5.1% at open, -1.3% at close, last price about +50%</td></tr>'+
  '<tr><td>Solarworld Energy</td><td>30 Sep 2025</td><td>Nuvama, SBI Caps</td><td>+10.8% on listing, current price to confirm</td></tr>'+
  '<tr><td>Atlanta Electricals</td><td>29 Sep 2025</td><td>Motilal Oswal, Axis</td><td>+9.2% at close, last price about +140%</td></tr>'+
  '<tr><td>Saatvik Green Energy</td><td>26 Sep 2025</td><td>DAM, Ambit, Motilal Oswal</td><td>Flat at open</td></tr>'+
  '<tr><td>Transrail Lighting</td><td>27 Dec 2024</td><td>Axis, HDFC Bank, IDBI Capital, Inga</td><td>+36.6% on listing</td></tr>'+
  '<tr><td>Concord Enviro</td><td>27 Dec 2024</td><td>Equirus, Motilal Oswal</td><td>+17.8% on listing</td></tr>'+
  '</table></div>'+
  '<div class="box" style="margin-top:12px">'+
  '<div class="chk"><label><b>Open points.</b><small>The other 11 deals have no aftermarket data, so banks cannot yet be ranked on how their deals traded. Solarworld shows about ₹150 on one data page against the ₹351 issue price, so confirm on NSE before quoting it. Only JM was re-confirmed as BRLM on Vikram Solar and Emmvee.</small></label></div>'+
  
  '<div class="chk"><label><b>Five questions for every bank (deck slide 26).</b><small>A fair multiple and which comparables, how they positioned EPC issuers beyond the contractor label, who took their last two deals and how price discovery went, how long DRHP to listing took on recent deals, and who runs the deal day to day and how the fee is structured.</small></label></div>'+
  
  '<div class="chk"><label><b>Timing.</b><small>The deck says DRHP in mid 2027 on audited FY27, while the Roadmap tab assumes a September 2026 stub. Agree one plan with the chosen bank.</small></label></div>'+
  
  '</div>'+
  '</div><div class="sec"><h2>Competing issues in the pipeline</h2>'+
  '<div class="box tw"><table><tr><th>Company</th><th>Stage</th><th>Size, ₹ Cr</th><th>BRLMs named</th></tr>'+
  '<tr><td>Inox Clean Energy</td><td>DRHP filed 30 Sep 2026</td><td>about 10,000</td><td>Not checked</td></tr>'+
  '<tr><td>SAEL Industries</td><td>DRHP filed Nov 2025</td><td>4,575</td><td>ICICI Sec, Kotak, JM, Ambit</td></tr>'+
  '<tr><td>Rayzon Solar</td><td>SEBI clearance received</td><td>about 1,500</td><td>Not checked</td></tr>'+
  '<tr><td>Prozeal Green Energy</td><td>DRHP filed 1 Apr 2025, not launched</td><td>700</td><td>Nuvama, SBI Caps</td></tr>'+
  '<tr><td>Goldi Solar</td><td>DRHP filed 1 Oct 2026</td><td>Not disclosed</td><td>SBI Caps, IIFL</td></tr>'+
  '<tr><td>Soleos Energy and Vishakha Renewables</td><td>DRHP filed 30 Sep 2026</td><td>Not disclosed</td><td>Not checked</td></tr>'+
  '</table></div>'+
  '<p style="color:var(--muted);margin-top:8px">Stage, size and banks are as shown on the pages linked in the banker note, not checked against the DRHPs. Useful to see which banks are already busy with direct competitors.</p>'+
  '</div>'+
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
  '<tr><td>FY26 profit</td><td>PAT ₹{{pat_fy26_cons}} Cr consolidated, PBT ₹63.21 Cr (FY25 PAT: ₹25.88 Cr)</td><td>PAT ₹46.06 Cr (FY25: ₹26.41 Cr)</td></tr>'+
  '<tr><td>Order book</td><td>₹{{ob_to_bill}} Cr still to bill, 38 projects (MIS)</td><td>₹527.43 Cr EPC, at 31 Aug 2026</td></tr>'+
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


var OB_DEF = {n:38, dc:FIGN("ob_dc_mwp"), bess:FIGN("ob_bess_mwh"), cost:FIGN("ob_price"), f26:FIGN("ob_billed_fy26"), f27:FIGN("ob_billed_fy27"), tot:FIGN("ob_billed"), asof:"21 October 2026"};
/* MIS Finance Dashboard, Order Book and Outlook, as at 21 October 2026. Columns: client, park, DC MWp, BESS MWh, total price Cr, billed FY26, billed FY27, billed total, status %, Zoho FY27 sales to 21 Oct before GST (null = no matching customer) */
var OB_ROWS = [
  ["Uttam Strips Ltd.", "Lunkaransar", 26.2, 14.84, 89.17, 61.32, 19.93, 81.25, 91.1, 19.93],
  ["ASK Automobiles Private Limited", "Kolayat", 11.55, 4.07, 35.3, 28.44, 6.5, 34.94, 99.0, 6.5],
  ["Mangalam Spa Resorts", "Panchu", 1.73, null, 5.17, 1.65, 3.64, 5.29, 102.3, 3.64],
  ["Saville Hospital and Research Centre", "Panchu", 2.05, 0.52, 6.64, 2.29, 4.54, 6.83, 102.9, 4.54],
  ["MEC Bearings Pvt Ltd", "Panchu", 1.0, null, 3.0, 2.91, 0.08, 2.99, 99.7, 0.08],
  ["Kothari Welfare Institute", "Kolayat", 0.86, null, 2.61, 0.96, 1.66, 2.62, 100.4, 1.66],
  ["INOX AP Private Limited", "Dechu", 12.0, 11.29, 28.16, 9.81, 18.05, 27.86, 98.9, 18.05],
  ["Kamdhenu Ltd.", "Dechu", 5.0, null, 14.55, 10.69, 3.91, 14.6, 100.3, 3.9],
  ["Lords Chloro Alkali Ltd. - Phase 2", "Lunkaransar", 21.0, 1.45, 29.4, 0.52, 30.12, 30.64, 104.2, 30.12],
  ["Wonder Cement Ltd. - Phase 2", "Dechu", 39.6, 2.93, 113.76, 83.24, 28.9, 112.13, 98.6, 28.9],
  ["Soni International Jewelry Pvt. Ltd.", "Lunkaransar", 1.37, 0.64, 4.65, null, 0.04, 0.04, 0.9, 0.04],
  ["Raksha Bars Private Limited", "Dechu", 7.35, null, 21.39, 2.41, 7.38, 9.79, 45.8, 7.38],
  ["JECRC University", "Dechu", 7.35, null, 21.98, 0.2, 2.92, 3.13, 14.2, 2.92],
  ["Jagdamba TMT Mills Ltd.", "Dechu", 0.81, null, 2.35, 0.02, 2.36, 2.38, 101.3, 2.36],
  ["Alliance Polysacks Pvt. Ltd.", "Dechu", 3.2, null, 10.2, null, 10.01, 10.01, 98.1, 10.01],
  ["Sidharth Polysacks Pvt. Ltd.", "Dechu", 1.25, null, 3.99, null, 3.92, 3.92, 98.2, 3.92],
  ["BKT Industries (Balkrishna Industries Ltd.)", "Dechu", 16.0, 3.34, 49.9, null, 50.31, 50.31, 100.8, 50.31],
  ["Shree Ananta Dream Homes Pvt. Ltd.", "Panchu", 0.3, null, 0.9, null, 0.78, 0.78, 86.7, 0.78],
  ["Metallic Rolls", "Bhamatsar", 0.52, null, 1.53, null, 1.55, 1.55, 101.3, 1.55],
  ["Ravi Surya Developers Pvt. Ltd.", "Lunkaransar", 2.08, null, 6.14, null, 6.19, 6.19, 100.8, 6.19],
  ["JSW Green Energy Thirteen Ltd.", "Pugal", 29.0, null, 41.72, null, 7.73, 7.73, 18.5, 8.0],
  ["JSW Green Energy Fifteen Ltd.", "Pugal", 43.5, null, 62.57, null, 29.54, 29.54, 47.2, 29.54],
  ["Wonder Cement Ltd. - Phase 3", "SS Nagar Park", 75.0, 5.0, 257.88, null, 134.56, 134.56, 52.2, 135.02],
  ["Miracle Coro Plast Pvt. Ltd.", "Dechu", 6.0, 1.67, 18.01, null, 5.9, 5.9, 32.8, 17.56],
  ["Powerforge Engineering Pvt. Ltd.", "Dechu", 2.5, null, 7.5, null, 0.93, 0.93, 12.4, 0.93],
  ["GD Foods Manufacturing (India) Pvt. Ltd.", "Dechu", 1.52, null, 4.56, null, null, 0.0, 0.0, 0.0],
  ["Rahul Induction Pvt. Ltd.", "Panchu", 0.7, null, 2.18, 0.51, null, 0.51, 23.4, 0.0],
  ["Udyog Mandir", "Panchu", 1.0, null, 3.06, 1.15, 1.69, 2.84, 92.8, 1.69],
  ["Ganpati Leasing Infrastructure Pvt. Ltd.", "Bhamatsar", 1.11, null, 3.44, null, 0.02, 0.02, 0.6, 0.02],
  ["Aram Textiles Pvt. Ltd.", "Bhamatsar", 4.67, 2.39, 17.35, null, null, 0.0, 0.0, 0.08],
  ["Ratan Engineering Company Pvt. Ltd.", "Bhamatsar", 0.8, null, 2.48, null, null, 0.0, 0.0, 0.0],
  ["Rockwood Hotels & Resorts Ltd.", "Gajner", 0.75, null, 2.29, 1.49, null, 1.49, 65.1, 1.22],
  ["Devbir Power Project Private Limited", "Kolayat", 6.18, null, 16.81, null, null, 0.0, 0.0, 0.0],
  ["Premier Bars Ltd.", "Bhamatsar", 4.5, null, 15.75, null, null, 0.0, 0.0, 0.0],
  ["Wonder Cement Ltd. - Phase 4", "Jasrasar", 30.0, 2.09, 81.41, null, null, 0.0, 0.0, null],
  ["Zetwerk Manufacturing Businesses Ltd.", "Kolayat", 26.0, 2.0, 37.3, null, 0.75, 0.75, 2.0, 0.75],
  ["RVUNL", "Heerapura", null, 150.0, 58.0, null, null, 0.0, 0.0, 0.0],
  ["NTPC", "Surpura", null, 100.0, 43.0, null, null, 0.0, 0.0, 0.0]
];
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
function obLive(rows){
  var n=rows.length, dc=0, bess=0, cost=0, h;
  rows.forEach(function(r){dc+=r.dc||0; bess+=r.bess||0; cost+=r.cost||0;});
  h='<h2>Order Book</h2><p class="lede">Showing the sheet you loaded below, as of '+esc(S.ob.asof)+'. Press Clear to go back to the MIS Finance Dashboard view.</p>'+
   '<div class="stats" style="grid-template-columns:repeat(4,1fr)"><div><strong>'+n+'</strong><span>orders in your sheet</span></div><div><strong>₹'+fmt(cost,2)+' Cr</strong><span>total project cost</span></div><div><strong>'+fmt(dc,2)+' MWp</strong><span>solar DC capacity</span></div><div><strong>'+fmt(bess,2)+' MWh</strong><span>BESS capacity</span></div></div>';
  var byPark={}; rows.forEach(function(r){ var k=r.park||"Unassigned"; byPark[k]=(byPark[k]||0)+(r.cost||0); });
  var pk=Object.keys(byPark).sort(function(a,b){return byPark[b]-byPark[a];});
  h+='<div class="sec"><h2>By park</h2><div class="box">';
  pk.forEach(function(k){ var w=cost>0?Math.round(byPark[k]/cost*100):0; h+='<div class="res"><span style="width:210px">'+esc(k)+'</span><span style="flex:1;align-self:center"><span class="bar" style="display:block"><b style="width:'+Math.max(w,2)+'%"></b></span></span><span style="width:130px;text-align:right">₹'+fmt(byPark[k],1)+' Cr</span></div>'; });
  h+='</div></div>';
  h+='<div class="sec"><h2>All orders</h2><div class="box tw"><table><tr><th>#</th><th>Client</th><th>Park</th><th>DC MWp</th><th>BESS MWh</th><th>Total ₹ Cr</th><th>Share</th></tr>';
  rows.forEach(function(r,i){ h+='<tr><td>'+(i+1)+'</td><td>'+esc(r.name)+'</td><td>'+esc(r.park)+'</td><td>'+fmt(r.dc,2)+'</td><td>'+fmt(r.bess,2)+'</td><td>'+fmt(r.cost,2)+'</td><td>'+(cost>0&&r.cost!==null?fmt(r.cost/cost*100,1)+"%":"")+'</td></tr>'; });
  h+='<tr><td></td><td><b>Total</b></td><td></td><td><b>'+fmt(dc,2)+'</b></td><td><b>'+fmt(bess,2)+'</b></td><td><b>'+fmt(cost,2)+'</b></td><td></td></tr></table></div></div>';
  return h;
}
function obMis(){
  var D=OB_DEF, R=OB_ROWS, left=D.cost-D.tot, open=D.cost-D.f26, h, byPark={}, pk;
  h='<h2>Order Book</h2><p class="lede">Source: the MIS Finance Dashboard, Order Book and Outlook page, as at '+D.asof+'. It lists every EPC project with its price, capacity and billing pulled from Zoho Books. Completed projects stay on the list until billing closes, so this is not a pending-only list.</p>'+
   '<div class="stats" style="grid-template-columns:repeat(4,1fr)"><div><strong>'+D.n+'</strong><span>projects on the list</span></div><div><strong>₹'+fmt(D.cost,2)+' Cr</strong><span>total project price</span></div><div><strong>'+fmt(D.dc,2)+' MWp</strong><span>solar DC capacity</span></div><div><strong>'+fmt(D.bess,2)+' MWh</strong><span>BESS capacity</span></div></div>'+
   '<div class="stats" style="grid-template-columns:repeat(4,1fr);margin-top:12px"><div><strong>₹'+fmt(D.tot,2)+' Cr</strong><span>billed so far ('+fmt(D.tot/D.cost*100,1)+'% of price)</span></div><div><strong>₹'+fmt(left,2)+' Cr</strong><span>still to bill</span></div><div><strong>₹'+fmt(open,2)+' Cr</strong><span>MIS current order book (price less FY26 billing)</span></div><div><strong>₹'+fmt(D.f27,2)+' Cr</strong><span>billed in FY27 so far</span></div></div>'+
   '<div class="note"><b>How the figures link.</b> Total price of ₹'+fmt(D.cost,2)+' Cr less ₹'+fmt(D.f26,2)+' Cr billed in FY26 gives the MIS Current Order Book of <b>₹'+fmt(open,2)+' Cr</b>. That is the opening FY27 position. After ₹'+fmt(D.f27,2)+' Cr billed this year, <b>₹'+fmt(left,2)+' Cr is still to bill</b>. Quote one of these with its date, and <u>do not present the opening figure as the backlog today</u>. Totals are without GST.</div>';
  h+='<div class="sec"><h2>Order book figures in use</h2><div class="box tw"><table><tr><th>Figure</th><th>Where it appears</th><th>What it covers</th></tr>'+
   '<tr><td style="white-space:nowrap">₹1,000 Cr</td><td>Deck cover and slides</td><td>Stated as the order book. The build-up is not in my files.</td></tr>'+
   '<tr><td style="white-space:nowrap">₹{{ob_open_fy27}} Cr</td><td>MIS dashboard, Current Order Book</td><td>Opening FY27 position: price of all 38 projects less FY26 billing. It is ₹81.51 Cr below the deck figure.</td></tr>'+
   '<tr><td style="white-space:nowrap">₹781.24 Cr</td><td>Order Book-2026 sheet</td><td>29 pending orders, 268.13 MWp and 267.65 MWh. It does not map one to one to the MIS list of 38 projects.</td></tr>'+
   '<tr><td style="white-space:nowrap">₹680.24 Cr</td><td>Group model, Order Book tab</td><td>Projects under execution ₹453.09 Cr plus signed after register ₹227.15 Cr, without RVUNL and NTPC.</td></tr>'+
   '<tr><td style="white-space:nowrap">₹{{ob_to_bill}} Cr</td><td>MIS dashboard, my arithmetic</td><td>Price of 38 projects less ₹{{ob_billed}} Cr billed to date: what is still to bill.</td></tr>'+
   '</table></div><p style="color:var(--muted);margin-top:8px">RVUNL (₹58 Cr) and NTPC (₹43 Cr) are BESS EPC contracts with RPEL own SPVs in the Group model. Without them the third-party backlog still to bill is <b>about ₹433.6 Cr</b>, and Wonder Cement is about 48% of it. <u>Pick one definition and one date</u> before any figure goes into a document.</p></div>';
  h+='<div class="sec"><h2>Concentration</h2><div class="box"><p>Wonder Cement (Phases 2, 3 and 4) is ₹453.05 Cr of price, which is <b>40.2%</b> of the list, and ₹206.36 Cr of the ₹{{ob_to_bill}} Cr still to bill (<b>38.6%</b>). JSW Green Energy (Thirteen and Fifteen) is ₹104.29 Cr. The five largest customer groups, Wonder Cement, JSW Green Energy, Uttam Strips, RVUNL and BKT, are <b>67.0%</b> of price. Phase 4 of Wonder (₹81.41 Cr, Jasrasar) has no billing yet.</p>'+
   '<p style="margin:0">Of the 38 projects, 15 are at least 95% billed, 15 are part billed and <b>8 have no billing yet</b> (Wonder Phase 4, Aram Textiles, Ratan Engineering, GD Foods, Devbir, Premier Bars, RVUNL and NTPC). Nine show billing above 100% of price, up to 104.2%: <u>confirm that price revisions and variation orders are captured in the price column</u>.</p></div></div>';
  R.forEach(function(r){ byPark[r[1]]=(byPark[r[1]]||0)+r[4]; });
  pk=Object.keys(byPark).sort(function(a,b){return byPark[b]-byPark[a];});
  h+='<div class="sec"><h2>By park, total price</h2><div class="box">';
  pk.forEach(function(k){ var w=Math.round(byPark[k]/D.cost*100); h+='<div class="res"><span style="width:210px">'+esc(k)+'</span><span style="flex:1;align-self:center"><span class="bar" style="display:block"><b style="width:'+Math.max(w,2)+'%"></b></span></span><span style="width:130px;text-align:right">₹'+fmt(byPark[k],1)+' Cr</span></div>'; });
  h+='</div></div>';
  h+='<div class="sec"><h2>All 38 projects</h2><div class="box tw"><table><tr><th>#</th><th>Client</th><th>Park</th><th>DC MWp</th><th>BESS MWh</th><th>Price ₹ Cr</th><th>Billed total</th><th>Status</th></tr>';
  R.forEach(function(r,i){ h+='<tr><td>'+(i+1)+'</td><td>'+esc(r[0])+'</td><td>'+esc(r[1])+'</td><td>'+fmt(r[2],2)+'</td><td>'+fmt(r[3],2)+'</td><td>'+fmt(r[4],2)+'</td><td>'+fmt(r[7],2)+'</td><td>'+fmt(r[8],1)+'%</td></tr>'; });
  h+='<tr><td></td><td><b>Total</b></td><td></td><td><b>'+fmt(D.dc,2)+'</b></td><td><b>'+fmt(D.bess,2)+'</b></td><td><b>'+fmt(D.cost,2)+'</b></td><td><b>'+fmt(D.tot,2)+'</b></td><td><b>'+fmt(D.tot/D.cost*100,1)+'%</b></td></tr></table></div>'+
   '<p style="color:var(--muted);margin-top:8px">Billed amounts are pulled from Zoho Books by a nightly refresh. A blank cell means the project first refresh has not run, not that billing is zero.</p></div>';
  h+='<div class="sec"><h2>MIS targets and outlook</h2><div class="box">'+
   '<div class="chk"><label><b>Targets on the dashboard.</b><small>Order book ₹1,500 Cr. Revenue ₹1,200 Cr, of which <b>₹{{rev_fy27_21oct}} Cr is booked</b> in Zoho Books and ₹752.00 Cr is still to book. EPC revenue guidance ₹800 to 1,000 Cr with ₹{{rev_fy27_21oct}} Cr booked (56% of ₹800 Cr). PAT target above ₹120 Cr against <b>₹{{profit_fy27}} Cr</b> of profit as booked, before depreciation and income tax (<b>93%</b>). <u>Five different FY27 revenue targets are now in circulation</u>: 800 to 1,000, 1,000, 1,200, 1,495 and 1,500 (progress against each is on the Plan and Targets tab).</small></label></div>'+
   '<div class="chk"><label><b>Definitions to fix before quoting.</b><small>Revenue to date is ₹{{rev_fy27_21oct}} Cr in Zoho Books, of which <b>₹440.32 Cr</b> is EPC supply and services and ₹7.68 Cr is connectivity, lease, O&amp;M and other income. The PAT target is measured after depreciation (booked annually) and income tax. Profit to date in Zoho Books is ₹{{profit_fy27}} Cr before both, so <u>the 93% will fall once they are charged</u>.</small></label></div>'+
   '<div class="chk"><label><b>EPC revenue outlook by quarter.</b><small>The chart has no data labels. Reading the bars against the axis gives about 190 for Q1, 243 for Q2, 278 for Q3 and 312 for Q4E, <b>about ₹1,020 Cr</b> in all, which is above the ₹800 to 1,000 Cr guidance on the same page. These are my readings, not stated figures.</small></label></div>'+
   '<div class="chk"><label><b>FY26 ratios.</b><small>Use the ledger figures for FY26 in any bank paper or the DRHP: <b>EBITDA ₹{{ebitda_fy26}} Cr, net worth ₹{{nw_mar26}} Cr and gearing 0.20x</b> at 31 March 2026. They are on the FY26 Review tab.</small></label></div>'+
   '</div></div>';
  return h;
}
function vOrder(){
  var rows = (S.ob && S.ob.rows) ? S.ob.rows : [];
  var live = rows.length>0;
  var h = live ? obLive(rows) : obMis();
  h+='<div class="sec"><h2>Load a newer sheet</h2><div class="box"><p>To replace the MIS view with another list, select the rows in Excel with these five columns in this order: <b>Client, Park, DC MWp, BESS MWh, Total project cost in ₹ Cr</b>. Copy, paste here and press Load. Header and total rows are skipped. Leave a cell blank when a project has no BESS. The sheet is kept in this browser only.</p>'+
   '<textarea id="obtext" rows="8" style="width:100%;padding:10px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--ink)" placeholder="JSW Green Energy Thirteen Ltd.&#9;Pugal&#9;29&#9;&#9;41.72"></textarea>'+
   '<div style="display:flex;gap:10px;margin-top:10px;align-items:center;flex-wrap:wrap"><input id="obasof" type="text" placeholder="As-of date, e.g. 30 November 2026" style="flex:1;min-width:220px;padding:9px 12px;border:1px solid var(--line);border-radius:8px;background:var(--panel);color:var(--ink)"><button id="obload" style="padding:9px 18px;border:0;border-radius:8px;background:var(--cell);color:#fff;cursor:pointer;font-weight:600">Load</button>'+(live?'<button id="obclear" style="padding:9px 18px;border:1px solid var(--line);border-radius:8px;background:var(--panel);cursor:pointer">Clear</button>':'')+'</div></div></div>';
  return h;
}

function vFacts(){
  return '<h2>Business Facts</h2><p class="lede">Facts gathered from the banker decks and notes, kept here so numbers stay consistent. Items marked to confirm are not yet tied to a source document.</p>'+
  '<div class="sec"><h2>Parks</h2>'+
  '<div class="box"><p><b>Operating:</b> 7 parks, 630 MWp, 19 projects, 1,223.8 acres. <b>Upcoming:</b> 9 parks, 951 MWp.</p><p>Together 16 parks and {{land_mwp}} MWp. The August banker deck puts the total at 2,334 acres and calls it owned, while the Lumara pitch of 8 August says 4,200 acres and leased. See Plan and Targets.</p></div>'+
  '<h3>Where the order book sits, by park, 21 October 2026</h3>'+
  '<div class="box tw"><table><tr><th>Park</th><th>Projects</th><th>Solar, MWp</th><th>Storage, MWh</th><th>Price, ₹ Cr</th><th>Share of order book</th></tr><tr><td>Dechu</td><td>12</td><td>102.58</td><td>19.23</td><td>296.3</td><td>26.3%</td></tr><tr><td>SS Nagar</td><td>1</td><td>75.00</td><td>5.00</td><td>257.9</td><td>22.9%</td></tr><tr><td>Lunkaransar</td><td>4</td><td>50.65</td><td>16.93</td><td>129.4</td><td>11.5%</td></tr><tr><td>Pugal</td><td>2</td><td>72.50</td><td>nil</td><td>104.3</td><td>9.3%</td></tr><tr><td>Kolayat</td><td>4</td><td>44.59</td><td>6.07</td><td>92.0</td><td>8.2%</td></tr><tr><td>Jasrasar</td><td>1</td><td>30.00</td><td>2.09</td><td>81.4</td><td>7.2%</td></tr></table></div>'+
  '<div class="note">These six parks carry <b>₹961.3 Cr, 85%</b> of the ₹{{ob_price}} Cr order book, and Dechu and SS Nagar alone are 49%. The rest is the two storage sites, Heerapura (₹58.0 Cr) and Surpura (₹43.0 Cr), and the smaller parks at Bhamatsar, Panchu and Gajner. Source: the MIS order list, as on the Order Book tab.</div>'+
  '<h3>Capacity already given to clients in six registered parks</h3>'+
  '<div class="box tw"><table><tr><th>Park</th><th>Park capacity, MW</th><th>Given to clients, MW</th><th>Left, MW</th></tr><tr><td>Gajner</td><td>70</td><td>68.75</td><td>1.25</td></tr><tr><td>Panchu</td><td>30</td><td>29.34</td><td>0.66</td></tr><tr><td>Kolayat</td><td>15</td><td>13.91</td><td>1.10</td></tr><tr><td>Dechu</td><td>70</td><td>67.71</td><td>2.29</td></tr><tr><td>SS Nagar</td><td>50</td><td>50.00</td><td>0.00</td></tr><tr><td>Lunkaransar</td><td>50</td><td>49.62</td><td>0.38</td></tr><tr><td><b>Six parks</b></td><td><b>285</b></td><td><b>279.33</b></td><td><b>about 5.7</b></td></tr></table></div>'+
  '<div class="note">The six parks are <b>98% allocated</b>, so new projects in them are limited to about 5.7 MW and the next phase of growth depends on the nine parks in development. Source: the Park Wise Capacities sheet in Drive (updated 2 January 2027), which counts AC megawatts client by client.</div>'+
  '<div class="box">'+
  '<div class="chk"><label><b>How a park is registered.</b><small>A park is registered with the Rajasthan Renewable Energy Corporation (RREC) under clause 10 (development of RE parks) of the Rajasthan Renewable Energy Policy 2023. Example: the 70 MW (AC) Sanchore park, Registration No. REP/2023/0043, registration charge ₹8.26 lakh paid on 5 June 2024.</small></label></div>'+
  '<div class="chk"><label><b>What the registration requires.</b><small>A separate power evacuation approval and registration for every project in the park, verified land documents sent to RREC before connectivity is sought, responsibility of the developer for the sale or lease deeds of the land, and a quarterly progress report to RREC.</small></label></div>'+
  '<div class="chk"><label><b>Income from the parks in the books.</b><small>Development services ₹14.44 Cr in FY26 (3.6% of revenue), connectivity charges ₹2.02 Cr and lease rentals ₹1.01 Cr. In FY27 to 21 October connectivity charges are already ₹4.69 Cr and lease rentals ₹1.57 Cr (Zoho Books).</small></label></div>'+
  '<div class="chk"><label><b>Operation and maintenance.</b><small>141 plants and 283.33 MW AC are under O&amp;M across five parks, the recurring income that grows as commissioned projects pass their first year. Twelve projects carry actual commissioning dates (see Plan and Targets).</small></label></div></div></div>'+
  '<div class="sec"><h2>BESS projects</h2>'+
  '<div class="box"><p>Two battery storage projects of <b>125 MW / 250 MWh</b> in all. Total cost is ₹316.31 Cr: PFC debt of ₹{{pfc_total}} Cr (75%) and RPEL equity of ₹79.07 Cr. Project 1 is Heerapura and Project 2 is Surpura.</p></div>'+
  '<div class="box tw"><table><tr><th></th><th>Project 1: Heerapura</th><th>Project 2: Surpura</th></tr><tr><td>Project company</td><td>RPE Energy Reserve Private Limited</td><td>Rays O&amp;M Experts Private Limited</td></tr><tr><td>Size and site</td><td>75 MW / 150 MWh, Heerapura, Jaipur</td><td>50 MW / 100 MWh, 400 kV GSS RVPN, Surpura, Jodhpur</td></tr><tr><td>Offtaker</td><td>RVUNL</td><td>NTPC Vidyut Vyapar Nigam (NVVN)</td></tr><tr><td>Tender and agreement</td><td>Right-to-use arrangement with RVUNL for the site</td><td>RfS NVVN/C&amp;M/2024-25/BESS-03 of 28 Feb 2025, award 5 Jul 2025, agreement effective 29 Aug 2025</td></tr><tr><td>Fixed tariff, per MW per month</td><td>₹2.21 lakh</td><td>₹2.18 lakh</td></tr><tr><td>Annuity, worked out</td><td>About ₹19.9 Cr a year</td><td>About ₹13.1 Cr a year</td></tr><tr><td>PFC sanction of 9 Jul 2026</td><td>₹143.74 Cr, loan no. RP148001</td><td>₹93.50 Cr, loan no. RP248001</td></tr><tr><td>Equity needed from RPEL</td><td>₹48.01 Cr</td><td>₹31.06 Cr</td></tr><tr><td>Put in by RPEL, books 21 Oct 2026</td><td>₹47.94 Cr: equity 12.47, debentures 11.98, loan 23.49</td><td>₹31.17 Cr: equity 8.11, debentures 7.79, loan 15.27</td></tr><tr><td>Project spend held in the books</td><td>₹47.69 Cr as prepaid expense</td><td>₹29.29 Cr as prepaid expense and ₹1.95 Cr advances to suppliers</td></tr><tr><td>Planned customs saving (MOOWR)</td><td>₹36.90 Cr</td><td>₹28.27 Cr</td></tr><tr><td>Battery supply</td><td>CATL letter of intent, 30 containers</td><td>CATL letter of intent, 20 containers</td></tr><tr><td>Commissioning and owner’s engineer</td><td>Shreyas Dongaokar appointed 24 Sep 2026, up to commissioning</td><td><b>Due 1 Mar 2027.</b> Aryavrat Pandey appointed 24 Sep 2026, up to commissioning</td></tr></table></div>'+
  '<div class="note">Expected annuity <b>about ₹33 Cr a year</b> in total. Surpura commissioning on 1 March 2027. The MOOWR scheme benefit is <b>about ₹65 Cr</b> (₹36.90 Cr on Heerapura, ₹28.27 Cr on Surpura), and the borrower has applied under it. Fixed tariffs are ₹2.21 and ₹2.18 lakh per MW per month, with a 12-month letter of credit from the offtakers. <u>VGF of ₹{{vgf}} Cr has not been received yet</u>, the first tranche is due at financial closure. PFC sanctions are dated 9 July 2026, total ₹{{pfc_total}} Cr, with a 6-month moratorium and 12-year repayment. Battery supply: CATL letter of intent of 12 May 2026 for 50 containers of 5.664 MWh at USD 68.5 per kWh FOB, price still under negotiation. Confirm each against the sanction letters.</div>'+
  '<div class="box">'+
  '<div class="chk"><label><b>Requests made to PFC.</b><small>Letters of 21 July, 27 July, 3 August and 10 August 2026 asked PFC to waive the 10% credit enhancement or accept a surety bond, or a bank guarantee arranged through a project vendor, in its place, to limit its validity to commissioning, to release payments against purchase orders with the prior approval of its monitoring agent, to delink the first disbursement from VGF, and to give time after financial closure for the mortgage and security documents.</small></label></div>'+
  '<div class="chk"><label><b>Lender papers prepared.</b><small>Chartered accountant certificates for both borrowers (18 Aug and 11 Sep 2026), board and shareholder resolutions, stamp duty approvals, share pledge undertakings, director detail packs, and prior-permission applications under the Income-tax Act for the mortgage of each company’s freehold plot at Chennai. Draft loan documents were circulated by PFC’s counsel on 19 October 2026.</small></label></div>'+
  '<div class="chk"><label><b>Financial closure with NVVN.</b><small>NVVN asked for evidence of the balance project cost, including equity, as well as the sanctioned loan. The reply is that RPEL funds the promoter contribution and its financial statements are already filed. The books show ₹31.17 Cr placed in the Surpura company by 21 October against the ₹31.06 Cr needed.</small></label></div>'+
  '<div class="chk"><label><b>Accounts and land.</b><small>ICICI Bank (Laxmi Mandir branch, Jaipur) is the preferred account bank for the escrow arrangements, and a trust and retention account agreement is drafted for Heerapura. The project land at both sites is held on a right-to-use basis.</small></label></div></div></div>'+
  '<div class="sec"><h2>Concentration</h2>'+
  '<div class="box">'+
  '<div class="chk"><label><b>Order book.</b><small>On the MIS list of 38 projects, Wonder Cement is <b>40.2%</b> of total price and <b>38.6%</b> of the ₹{{ob_to_bill}} Cr still to bill, and the top five customer groups are 67.0% of price.</small></label></div>'+
  '<div class="chk"><label><b>Revenue.</b><small>In FY26 Zoho Books shows Wonder Cement at ₹147.03 Cr before GST (₹63.80 Cr on earlier projects and ₹83.24 Cr on Phase 2), which is <b>36.4%</b> of ₹{{rev_fy26}} Cr revenue, and the top five customer groups at <b>69.4%</b>. For FY27 to 21 October Wonder is about 37% of billing (₹165.3 Cr of ₹446.7 Cr) and the top five customer groups are about 69%.</small></label></div></div>'+
  '<h3>Order book, top five customer groups (₹ Cr, 21 October 2026)</h3>'+
  '<div class="box tw"><table><tr><th>Customer group</th><th>Price</th><th>Share of price</th><th>Billed to date</th><th>Still to bill</th></tr><tr><td>Wonder Cement (Phase 2, 3 and 4)</td><td>453.05</td><td>40.2%</td><td>246.69</td><td>206.36</td></tr><tr><td>JSW Green Energy (Pugal park)</td><td>104.29</td><td>9.3%</td><td>37.27</td><td>67.02</td></tr><tr><td>Uttam Strips</td><td>89.17</td><td>7.9%</td><td>81.25</td><td>7.92</td></tr><tr><td>RVUNL (Heerapura storage)</td><td>58.00</td><td>5.2%</td><td>nil</td><td>58.00</td></tr><tr><td>Balkrishna Industries (BKT)</td><td>49.90</td><td>4.4%</td><td>50.31</td><td>nil</td></tr><tr><td><b>Top five</b></td><td><b>754.41</b></td><td><b>67.0%</b></td><td></td><td></td></tr></table></div>'+
  '<h3>Billing in FY27 to 21 October 2026, top ten customer groups (₹ Cr, before GST)</h3>'+
  '<div class="box tw"><table><tr><th>#</th><th>Customer group</th><th>₹ Cr</th><th>Share</th></tr><tr><td>1</td><td>Wonder Cement</td><td>165.29</td><td>37.0%</td></tr><tr><td>2</td><td>Balkrishna Industries (BKT)</td><td>50.31</td><td>11.3%</td></tr><tr><td>3</td><td>JSW Green Energy</td><td>43.00</td><td>9.6%</td></tr><tr><td>4</td><td>Lords Chloro Alkali</td><td>30.66</td><td>6.9%</td></tr><tr><td>5</td><td>Uttam Strips</td><td>19.93</td><td>4.5%</td></tr><tr><td>6</td><td>Inox Air Products</td><td>18.32</td><td>4.1%</td></tr><tr><td>7</td><td>Miracle</td><td>17.56</td><td>3.9%</td></tr><tr><td>8</td><td>Borosil</td><td>17.42</td><td>3.9%</td></tr><tr><td>9</td><td>Alliance Polysacks</td><td>10.01</td><td>2.2%</td></tr><tr><td>10</td><td>Raksha Bars</td><td>7.38</td><td>1.7%</td></tr><tr><td></td><td><b>Top five</b></td><td><b>309.19</b></td><td><b>69.2%</b></td></tr><tr><td></td><td><b>Top ten</b></td><td><b>379.89</b></td><td><b>85.0%</b></td></tr></table></div>'+
  '<div class="note">Zoho Books, duplicate accounts of one group merged. Sales total <b>₹446.73 Cr</b> across 107 customer accounts. The top five are 69.2% and the top ten 85.0%, against 69.4% and 83.1% for the whole of FY26.</div>'+
  '<div class="box">'+
  '<div class="chk"><label><b>Suppliers.</b><small>Purchases in FY27 to 21 October are ₹389.35 Cr before GST from 905 suppliers. The largest, Sangam Solar One, is <b>23.4%</b> of them (₹91.11 Cr). Waaree Energies, the largest supplier of FY26 at 39.4%, is now 5.8%. The top five suppliers are <b>50.5%</b>, against 54.5% in FY26.</small></label></div>'+
  '<div class="chk"><label><b>Promoter-linked customer.</b><small>Soltown Infra was 4.0% of FY26 revenue (₹16.28 Cr). In FY27 to 21 October it is ₹2.22 Cr, <b>0.5%</b> of billing.</small></label></div>'+
  '<div class="chk"><label><b>Why it is concentrated.</b><small>Customers come back for further phases. Wonder Cement alone is on the order list as Phase 2 (₹113.76 Cr), Phase 3 (₹257.88 Cr) and Phase 4 (₹81.41 Cr), each in a different park. The FY27 top five also has three names that were not in the FY26 top five: BKT, JSW Green Energy and Lords Chloro Alkali.</small></label></div>'+
  '<div class="chk"><label><b>What sits against it.</b><small>Customer advances of ₹{{custadv_21oct}} Cr are held against work not yet billed. The DRHP strategy lists widening the customer and supplier base as a stated aim.</small></label></div></div></div>'+
  '<div class="sec"><h2>Top customer and supplier, FY26</h2>'+
  '<div class="box"><p>From Zoho Books, duplicate accounts merged, before GST. Top customer Wonder Cement Limited ₹147.03 Cr. Top supplier Waaree Energies Limited ₹173.05 Cr. The full top 10 lists are on the FY26 Review tab.</p></div>'+
  '<h3>Top five customers, FY26 against FY27 so far (₹ Cr, before GST)</h3>'+
  '<div class="box tw"><table><tr><th>#</th><th>FY26 customer</th><th>₹ Cr</th><th>Share</th><th>FY27 to 21 Oct, customer group</th><th>₹ Cr</th><th>Share</th></tr><tr><td>1</td><td>Wonder Cement Limited</td><td>147.03</td><td>36.4%</td><td>Wonder Cement</td><td>165.29</td><td>37.0%</td></tr><tr><td>2</td><td>Uttam Strips Limited</td><td>61.32</td><td>15.2%</td><td>Balkrishna Industries (BKT)</td><td>50.31</td><td>11.3%</td></tr><tr><td>3</td><td>ASK Automobiles Private Limited</td><td>28.44</td><td>7.0%</td><td>JSW Green Energy</td><td>43.00</td><td>9.6%</td></tr><tr><td>4</td><td>Borosil Limited (all accounts)</td><td>25.31</td><td>6.3%</td><td>Lords Chloro Alkali</td><td>30.66</td><td>6.9%</td></tr><tr><td>5</td><td>Honda Motorcycle and Scooter India</td><td>17.76</td><td>4.4%</td><td>Uttam Strips</td><td>19.93</td><td>4.5%</td></tr></table></div>'+
  '<h3>Top five suppliers, FY26 against FY27 so far (₹ Cr, before GST)</h3>'+
  '<div class="box tw"><table><tr><th>#</th><th>FY26 supplier</th><th>₹ Cr</th><th>Share</th><th>FY27 to 21 Oct, supplier</th><th>₹ Cr</th><th>Share</th></tr><tr><td>1</td><td>Waaree Energies Limited</td><td>173.05</td><td>39.4%</td><td>Sangam Solar One Private Limited</td><td>91.11</td><td>23.4%</td></tr><tr><td>2</td><td>B2B Genie Private Limited</td><td>22.34</td><td>5.1%</td><td>B2B Genie Private Limited</td><td>34.45</td><td>8.8%</td></tr><tr><td>3</td><td>Mundra Solar PV Limited</td><td>15.98</td><td>3.6%</td><td>ReNew Photovoltaics Private Limited</td><td>28.65</td><td>7.4%</td></tr><tr><td>4</td><td>SNS Infratech Private Limited</td><td>14.94</td><td>3.4%</td><td>Waaree Energies Limited</td><td>22.60</td><td>5.8%</td></tr><tr><td>5</td><td>Reliable Electricals</td><td>13.18</td><td>3.0%</td><td>Xiamen Ampace Technology Limited</td><td>19.64</td><td>5.0%</td></tr></table></div>'+
  '<div class="note">FY26 sales by customer total <b>₹402.65 Cr</b> across 151 accounts, and purchases <b>₹439.23 Cr</b> across 914 suppliers. The top ten customers were 83.1% of sales and the top ten suppliers 65.6% of purchases. FY27 to 21 October: sales ₹446.73 Cr across 107 accounts and purchases ₹389.35 Cr across 905 suppliers. Purchases include material that went to inventory and work in progress, so they are not the same as cost of goods sold. Supplier shares use purchases before GST in the period as the base.</div>'+
  '<div class="box">'+
  '<div class="chk"><label><b>Wonder Cement, FY26.</b><small>₹147.03 Cr is ₹63.80 Cr on earlier projects plus ₹83.24 Cr on Phase 2. In FY27 to 21 October Wonder is ₹165.29 Cr, mostly Phase 3 (₹135.02 Cr) and Phase 2 (₹28.90 Cr).</small></label></div>'+
  '<div class="chk"><label><b>Waaree Energies, FY26.</b><small>Waaree was the top supplier in FY26 at ₹173.05 Cr, 39.4% of purchases. In FY27 to 21 October it is ₹22.60 Cr (5.8%), and Sangam Solar One, B2B Genie, ReNew Photovoltaics and Xiamen Ampace (battery cells) carry larger shares.</small></label></div>'+
  '<div class="chk"><label><b>Where the full lists are.</b><small>The FY26 Review tab holds the top ten customers and top ten suppliers with shares, and the FY26 by quarter and balance sheet tables.</small></label></div></div></div>'+
  '<div class="sec"><h2>Lenders and rating</h2>'+
  '<p style="color:var(--muted)">From the sanction letters and bank correspondence in the notes. <u>Confirm each against the letters</u> before it goes into the DRHP indebtedness chapter.</p>'+
  '<div class="box tw"><table><tr><th>Lender</th><th>Facility and security</th><th>Status</th></tr>'+
  '<tr><td>CRISIL</td><td>BBB / Stable, upgraded from BBB- / Stable. Internal notes list next-step benchmarks of EBITDA margin above 22%, gearing below 1.0x and DSCR above 1.2x (confirm against the rating rationale)</td><td>H1 FY27 EBITDA margin in the books is 22.9%. Upgrade date to confirm from the rating letter</td></tr>'+
  '<tr><td>Indian Overseas Bank</td><td>Cash credit ₹50 Cr fund based plus ₹25 Cr non-fund based, ₹75 Cr in all (sanction dated 1 December 2025, letter F 568A). ₹23 Cr of FDs held as collateral. Promoter guarantees</td><td>Enhancement to ₹150 Cr requested with ₹18.75 Cr of extra collateral, sanction awaited. IOB has said going above ₹150 Cr causes problems. ₹46.35 Cr drawn at 30 September and ₹{{iobcc_21oct}} Cr on 21 October (Zoho Books)</td></tr>'+
  '<tr><td>Kotak Mahindra Bank</td><td>₹27 Cr: ₹15 Cr fund based (cash credit ₹10 Cr with a WCDL sub-limit, SIF ₹5 Cr) plus ₹12 Cr non-fund based (bank guarantee, including ₹6 Cr of LC). FDR liens of ₹3.50 Cr and ₹1.00 Cr, undated cheque up to ₹27 Cr, promoter guarantees, first pari passu charge on current assets with IOB (amendment of 6 October 2026)</td><td>Sanctioned. Pari passu charge due within 90 days and ROC filing within 30 days, with penal charges after that. Until then only 50% (₹13.5 Cr) can be used. IOB consent and NOC for multiple banking requested. A foreign LC facility is also being sought</td></tr>'+
  '<tr><td>TReDS platforms</td><td>About ₹20 Cr of unsecured invoice discounting</td><td>Being arranged. Discounted invoices must stay out of the book debts hypothecated to IOB</td></tr>'+
  '<tr><td>Power Finance Corporation</td><td>BESS term loans of ₹143.74 Cr (Heerapura) and ₹93.50 Cr (Surpura), ₹{{pfc_total}} Cr in all, sanctioned 9 July 2026. Conditions include a 10% credit enhancement (bank guarantee or surety bond) and a VGF deposit before first disbursement</td><td>Reconsideration letter of 27 July 2026 asks PFC to waive the credit enhancement, delink first disbursement from VGF, fix the rate at 9.25% and accept direct BESS orders by the SPVs. The earlier prepayment premium request is withdrawn. PFC reply to confirm</td></tr>'+
  '<tr><td>Axis Bank</td><td>Facility linked to the 3 GWh BESS factory. The Axis file names RPE Energy Reserve 2 Pvt Ltd as borrower, the credit deck shows RPE Technologies</td><td>Bank queries (SBI OTS proof, BESS as a service viability, sales plan for 3 GWh) answered on 8 October. Board resolution on a promoter guarantee prepared for 19 October. No sanction recorded</td></tr>'+
  '<tr><td>Oxyzo Financial Services (NBFC)</td><td>Post due diligence requisition</td><td>Answered on 18 October. No sanction recorded</td></tr>'+
  '</table></div>'+
  '<div class="note">Working capital arithmetic: IOB ₹150 Cr requested plus Kotak ₹27 Cr plus TReDS ₹20 Cr is <b>₹197 Cr</b>, against bank finance of <b>₹170 Cr</b> in the CMA (Tandon method II on FY27 turnover of ₹850 Cr; FY26 audited turnover was ₹{{rev_fy26}} Cr and cash credit ₹28.52 Cr in the audited note). The use of proceeds draft has ₹90 Cr for working capital, which <u>should tie to the same appraised gap</u>. Rates on record: IOB negotiated 8.75% in its takeover proposal, PFC request 9.25%, CMA assumption 9.5%.</div></div>'+
  '<div class="sec"><h2>FY27 so far</h2>'+
  '<div class="box"><p>Zoho Books: revenue <b>₹{{rev_fy27_21oct}} Cr</b> from 1 April to 21 October (Q1 ₹207.34 Cr, Q2 ₹181.02 Cr). April to August billing was ₹277.4 Cr before GST (₹315.6 Cr with GST), against ₹60.4 Cr a year earlier, <b>about 4.6 times</b>. H1 FY27 in the books: revenue ₹{{rev_h1_fy27}} Cr, gross profit ₹105.39 Cr, <b>EBITDA ₹88.98 Cr (22.9%)</b> and profit ₹86.82 Cr before depreciation and income tax. Q1: revenue ₹207.34 Cr, EBITDA ₹40.12 Cr (19.3%) and profit ₹39.34 Cr. <u>Provisional, subject to audit and review.</u> The full figures are on the FY26 Review tab.</p><p>Management outlook in the US$ summary: FY27 EBITDA above ₹200 Cr, then 30 to 40% growth a year. The deck staircase slows from 31% to 19% a year, so the two do not match.</p></div>'+
  '<h3>By quarter, ₹ Cr</h3>'+
  '<div class="box tw"><table><tr><th></th><th>Q1 (Apr to Jun)</th><th>Q2 (Jul to Sep)</th><th>1 to 21 Oct</th><th>To 21 Oct</th></tr><tr><td>Revenue</td><td>207.34</td><td>181.02</td><td>59.64</td><td>{{rev_fy27_21oct}}</td></tr><tr><td>Gross profit</td><td>47.50</td><td>57.89</td><td>25.75</td><td>131.14</td></tr><tr><td>Profit as booked in Zoho</td><td>39.34</td><td>47.49</td><td>25.22</td><td>{{profit_fy27}}</td></tr></table></div>'+
  '<h3>Revenue by type, 1 April to 21 October 2026</h3>'+
  '<div class="box tw"><table><tr><th>Line</th><th>₹ Cr</th><th>Share</th></tr><tr><td>Supply of goods (EPC)</td><td>370.07</td><td>82.6%</td></tr><tr><td>Supply of services (EPC)</td><td>70.25</td><td>15.7%</td></tr><tr><td>Connectivity charges</td><td>4.69</td><td>1.0%</td></tr><tr><td>Lease rental income</td><td>1.57</td><td>0.4%</td></tr><tr><td>Operation and maintenance income</td><td>0.92</td><td>0.2%</td></tr><tr><td>Generation income</td><td>0.35</td><td>0.1%</td></tr><tr><td>Consultancy and testing</td><td>0.14</td><td>0.0%</td></tr></table></div>'+
  '<h3>Balance sheet at 21 October 2026, ₹ Cr</h3>'+
  '<div class="box tw"><table><tr><th>Item</th><th>₹ Cr</th><th>Item</th><th>₹ Cr</th></tr><tr><td>Net worth</td><td>262.80</td><td>Fixed deposits</td><td>39.41</td></tr><tr><td>Total assets</td><td>507.24</td><td>Total borrowings</td><td>{{borrow_21oct}}</td></tr><tr><td>Trade receivables, net of unapplied credits</td><td>120.47</td><td>Customer advances held</td><td>{{custadv_21oct}}</td></tr><tr><td>Advances to suppliers</td><td>{{advsup_21oct}}</td><td>Trade payables</td><td>40.76</td></tr><tr><td>Inventories</td><td>26.30</td><td>Fixed assets, intangibles and work in progress</td><td>122.24</td></tr></table></div>'+
  '<div class="note">Worked out here. Revenue to 21 October is <b>111%</b> of the whole of FY26 (₹{{rev_fy26}} Cr), and H1 revenue alone is 96%. Gross margin to date is <b>29.3%</b> against 24.4% in FY26, and H1 EBITDA margin is 22.9% against 18.4%. FY26 booked 60.6% of its revenue in the March quarter, whereas Q1 and Q2 of FY27 are ₹207.34 Cr and ₹181.02 Cr. <u>FY27 carries no depreciation and no income tax provision yet</u> (FY26 booked ₹{{dep_fy26}} Cr and ₹17.11 Cr in the March quarter), and net worth at 21 October includes that profit before those entries, so the year-end profit will be lower than the figure now showing.</div>'+
  '<div class="box">'+
  '<div class="chk"><label><b>Against the year’s targets.</b><small>204 of 365 days of FY27 have gone (56%) and revenue booked is 45% of the ₹1,000 Cr top of the EPC guidance. The ₹{{ob_to_bill}} Cr still to bill on the MIS list covers the ₹800 Cr low end in full. See Plan and Targets for all five targets in use.</small></label></div>'+
  '<div class="chk"><label><b>Cash side.</b><small>Customer advances of ₹{{custadv_21oct}} Cr are held against work in hand, ₹{{advsup_21oct}} Cr has been advanced to suppliers, and borrowings are ₹{{borrow_21oct}} Cr against fixed deposits of ₹39.41 Cr.</small></label></div></div></div>'+
  '<div class="sec"><h2>Litigation register</h2><div class="box tw"><table><tr><th>Matter</th><th>Amount</th><th>Status</th></tr>'+
  '<tr><td>Mayur Dyechem Intermediates</td><td>₹10.13 Cr claim not acknowledged as debt (₹23.95 Cr in FY25)</td><td>Arbitration, seat Jaipur. Status to settle: the Company letter of 18 Oct 2026 says it is pending, the DRHP text says an award is under a section 34 challenge</td></tr>'+
  '<tr><td>RSMML, Commercial Court Udaipur</td><td>Suit ₹19.92 Cr, counter-claim ₹8.20 Cr</td><td>Pending, provision to confirm</td></tr>'+
  '<tr><td>Lohia entities, arbitrations</td><td>Awards of 24 Aug 2025 in favour of the Company</td><td>Challenged by the Lohia entities in the Delhi High Court, OMP (COMM) 550/2025 and 566/2025, pending</td></tr>'+
  '<tr><td>DGGI service tax</td><td>₹{{cl_servtax}} Cr (see Plan and Targets)</td><td>CESTAT appeal</td></tr>'+
  '<tr><td>SBI cash credit</td><td>₹7.09 Cr paid</td><td>Closed under OTS in 2020, no dues certificate April 2022</td></tr>'+
  '<tr><td>Income tax AY 2022-23</td><td>₹21.21 Cr addition</td><td>Deleted on appeal (15 Jul 2026). Demand nil in the audited note. Order to be filed in the data room</td></tr>'+
  '<tr><td>KPMG, Project Gemini</td><td>50% advance invoice, amount to confirm</td><td>Commercial dispute, engagement on hold. Not a court case, but assess materiality for the DRHP early</td></tr>'+
  '<tr><td>Arin Power Ltd (UK subsidiary, 68%)</td><td>About £89,000 withheld payment</td><td>Adjudication against a customer on a Sunderland solar project. Also open: an indemnity deed for the CEO personal guarantees to UK lenders, and funds earlier advanced by RPEL that are due back</td></tr></table></div>'+
  '<div class="note">Contingent liabilities per audited accounts: ₹{{cl_total}} Cr, including bank guarantees of ₹{{cl_bg}} Cr.</div></div>'+
  '<div class="sec"><h2>Ownership, Board and advisers</h2><div class="box tw"><table><tr><th>Item</th><th>Detail</th></tr>'+
  '<tr><td>Promoters</td><td>Rahul Gupta {{rahul_pct}}% (Founder, MD and CEO) and Nidhi Gupta {{nidhi_pct}}% (Whole-time Director), together {{prom_pct}}%</td></tr>'+
  '<tr><td>Institutional holders</td><td>About 14.00%, including Barclays Wealth Trustees, Valueworth Advisors and Vikasa India EIF</td></tr>'+
  '<tr><td>Equity round</td><td>₹20 Cr in July 2024, led by Swastika Investmart</td></tr>'+
  '<tr><td>Independent directors</td><td>Satya Narayan Vijayvergiya and Jai Shanker Prasad Bansal, inducted 2024-25</td></tr>'+
  '<tr><td>Company Secretary</td><td>Babu Lal Sharma, appointed 16 January 2025</td></tr>'+
  '<tr><td>Auditors</td><td>Statutory R. Mohnot and Co LLP (appointed 30 September 2025, five-year term), cost auditor K G Goyal and Company, internal auditor Prasanna A Tilak</td></tr>'+
  '<tr><td>Shareholding statements</td><td>A company-issued statement as at 21 August 2026 (from the Register of Members, with an authorised signatory block) and a CA-certified one by R. Mohnot and Co exist. The company-issued version is a self-declaration, not a certificate. Share counts by holder and the list of the roughly 22% non-promoter holders were not in my files, so take them from the Register of Members and MGT-7</td></tr>'+
  '<tr><td>Promoter guarantees</td><td>Both promoters guarantee the IOB and Kotak facilities</td></tr></table></div></div>'+
  '<div class="sec"><h2>Group structure</h2><div class="box tw"><table><tr><th>Entity</th><th>Role</th></tr>'+
  '<tr><td>Rays O&amp;M Experts Pvt Ltd</td><td>Subsidiary, Surpura BESS SPV (PFC ₹93.50 Cr)</td></tr>'+
  '<tr><td>RPE Energy Reserve Pvt Ltd</td><td>Subsidiary, 99.99% held, Heerapura BESS SPV (PFC ₹143.74 Cr)</td></tr>'+
  '<tr><td>RPE Technologies Pvt Ltd</td><td>Subsidiary, 3 GWh BESS manufacturing facility</td></tr>'+
  '<tr><td>Rays Rooftop SPV Pvt Ltd</td><td>Within the transaction perimeter</td></tr>'+
  '<tr><td>Arin Power Ltd (UK)</td><td>68% held by RPEL</td></tr>'+
  '<tr><td>Cyrun Infra Projects LLP, Mighty Avengers Solar</td><td>Promoter-owned, outside the perimeter</td></tr>'+
  '<tr><td>Soltown Infra, Kinera Mobility, Arka Energy AB (Sweden)</td><td>Related entities held separately</td></tr></table></div>'+
  '<div class="note">FY26 is the first year of consolidation. The BESS SPVs and RPE Technologies had no operating revenue in the periods shown. All of the above feed the group company, promoter group and related party chapters of the DRHP.</div>'+
  '<div class="note">RPEL funding of its subsidiaries in Zoho Books on 21 October 2026. Surpura SPV (Rays O&amp;M Experts): equity ₹8.11 Cr (81,10,000 shares of ₹10, RPEL 99.99% and Nidhi Gupta holding one share as nominee), 9.5% optionally convertible debentures ₹7.79 Cr (7,79,000 of ₹100, all held by RPEL) and a <b>loan of ₹15.27 Cr</b>. Heerapura SPV (RPE Energy Reserve): equity ₹12.47 Cr, debentures ₹11.98 Cr and a <b>loan of ₹23.49 Cr</b>. RPE Technologies: equity ₹0.01 Cr and a <b>loan of ₹10.60 Cr</b>. RPEL funding its subsidiaries through equity, debentures and loans is <u>a subsidiary support and related party item in the DRHP</u>.</div></div>'+
  '<div class="sec"><h2>BESS factory (RPE Technologies)</h2>'+
  '<div class="box tw"><table><tr><th>Item</th><th>Figure</th></tr><tr><td>Project cost</td><td>₹{{plant_cost}} Cr (term loan ₹{{plant_loan}} Cr at 70%, equity ₹{{plant_equity}} Cr at 30%)</td></tr><tr><td>DSCR</td><td>3.24x average, 2.79x minimum at 30% utilisation</td></tr><tr><td>IRR and payback</td><td>32.84% and 4 years; FACR 1.33</td></tr><tr><td>Capacity</td><td>About 3 GWh, 300 working days</td></tr><tr><td>Captive demand</td><td>About 120 MWh (Surpura), 170 MWh (Heerapura), 150 to 200 MWh from the order book</td></tr><tr><td>Built-up area</td><td>5,280 sq m in the techno-economic report (credit deck shows 8,700)</td></tr></table></div>'+
  '<div class="note">Cost here is ₹{{plant_cost}} Cr, the banker deck says about ₹90 Cr, and the draft use of proceeds puts ₹150 Cr against the factory. See Plan and Targets.</div>'+
  '<h3>Main cost lines in the techno-economic model</h3>'+
  '<div class="box tw"><table><tr><th>Line</th><th>₹ Cr</th><th>Basis</th></tr><tr><td>Civil and building works</td><td>14.14</td><td>Siya Developers civil bill of quantities ₹9.71 Cr plus Kirby Building Systems pre-engineered building ₹4.425 Cr (quotation of 28 Jul 2026, both with GST)</td></tr><tr><td>Plant and equipment</td><td>63.01</td><td>Container assembly and related equipment in the financial model</td></tr><tr><td>Electricals and fittings</td><td>1.00</td><td>Added as a separate line</td></tr><tr><td>Contingency</td><td>2.00</td><td>A fixed amount</td></tr><tr><td>Interest during construction</td><td>1.99</td><td>Interest on the term loan during construction</td></tr><tr><td><b>Total project cost</b></td><td><b>{{plant_cost}}</b></td><td>Other lines in the model make up the balance. Loan ₹{{plant_loan}} Cr and equity ₹{{plant_equity}} Cr</td></tr></table></div>'+
  '<div class="box">'+
  '<div class="chk"><label><b>How capacity and prices were set.</b><small>Capacity of about 3 GWh a year is built up from container assembly lines on 300 working days, and utilisation is kept at 30% in the model to stay conservative. The cell technology is lithium iron phosphate, benchmarked to the RfS tender guidelines and Indian industry standards. Prices are tested against signed letters of intent, for example a Honda letter of ₹5.46 Cr in all: a 261 kWh cabinet at ₹36 lakh, a 418 kWh cabinet at ₹60 lakh and a 5 MWh cabinet at ₹4.50 Cr.</small></label></div>'+
  '<div class="chk"><label><b>Terms and working capital.</b><small>Delivery is within 4 weeks of advance payment or loan disbursement and a letter of intent stays valid for 90 days before the supply agreement. Working capital cycle in the model: raw material 45 days, work in progress 15, finished goods 15, debtors 30 and creditors 45.</small></label></div>'+
  '<div class="chk"><label><b>Lender and consultant.</b><small>The techno-economic report is prepared by ITCOT, whose seven review remarks on the financial model were answered (selling price basis, capacity utilisation, loan tenure, technology, benchmarking and the sales to group entities). The Axis Bank facility is in documentation and the TEV is done. The plant itself is at foundation excavation stage.</small></label></div>'+
  '<div class="chk"><label><b>Group lending.</b><small>RPEL had lent RPE Technologies ₹10.60 Cr by 21 October (books). A loan agreement of ₹50 Cr at 11.50% a year between RPEL and RPE Technologies is being drafted from the RPEL to Rays O&amp;M template. RPE Technologies is a wholly owned subsidiary and was earlier called RPE Energy Reserve 2.</small></label></div>'+
  '<div class="chk"><label><b>In the MIS.</b><small>From the November 2026 MIS, RPE Technologies revenue is shown together with RPEL in one consolidated MIS, with no separate transformer EBITDA because it is small.</small></label></div></div></div>'+
  '<div class="sec"><h2>Debt (Zoho Books, unaudited)</h2>'+
  '<div class="box"><p>At 30 September 2026: IOB cash credit ₹46.35 Cr, Kotak overdraft account ₹4.00 Cr, IOB term loan ₹6.02 Cr and four ICICI car loans ₹1.49 Cr, ₹57.86 Cr in all. On 21 October: cash credit ₹{{iobcc_21oct}} Cr, Kotak overdraft ₹{{kotakod_21oct}} Cr, term loan ₹6.02 Cr and car loans ₹1.45 Cr, <b>₹{{borrow_21oct}} Cr in all</b>. Debt was ₹30.20 Cr at 31 March 2026, which is <b>0.20x</b> of net worth (₹{{nw_mar26}} Cr). At 30 September net worth in the books is ₹237.58 Cr and debt is 0.24x of it, but <u>that net worth includes H1 profit before depreciation and income tax</u>.</p></div>'+
  '<div class="box tw"><table><tr><th>Lender and facility</th><th>Limit</th><th>Drawn, 21 Oct (₹ Cr)</th><th>Security and terms</th></tr><tr><td>Indian Overseas Bank, cash credit and non-fund (sanction of 1 Dec 2025)</td><td>₹50 Cr cash credit, ₹25 Cr non-fund</td><td>{{iobcc_21oct}}</td><td>FDs of ₹23 Cr and Promoter guarantees. 9.25% at sanction, margin 25% on stock and on book debts up to 180 days, guarantee commission 1.20% a year. Enhancement to ₹150 Cr requested, sanction awaited</td></tr><tr><td>Indian Overseas Bank, term loan (ECLGS 5.0)</td><td>₹6.02 Cr</td><td>6.02</td><td>8.85% with a 12-month principal moratorium, instalment ₹12.54 lakh a month</td></tr><tr><td>Kotak Mahindra Bank, fund-based and non-fund</td><td>₹27 Cr: ₹15 Cr fund-based, ₹12 Cr non-fund</td><td>{{kotakod_21oct}}</td><td>FD liens of ₹3.50 Cr and ₹1.00 Cr, Promoter guarantees, undated cheque to ₹27 Cr. 9.00% (repo plus 3.75%), letter of credit sub-limit ₹6 Cr at 90-day usance. Reviewed on 15 Aug 2027</td></tr><tr><td>ICICI Bank, vehicle loans (four)</td><td></td><td>1.45</td><td>Hypothecation of the vehicles</td></tr><tr><td>ICICI, HDFC, Axis and SBI guarantee lines</td><td></td><td>9.24 of guarantees used (non-fund)</td><td>Bank guarantees for projects</td></tr><tr><td><b>Total borrowings</b></td><td><b>Bank limits ₹102 Cr</b></td><td><b>{{borrow_21oct}}</b></td><td>Fixed deposits ₹39.41 Cr</td></tr></table></div>'+
  '<div class="note">Worked out here. Debt to net worth is <b>0.22x</b> at 21 October (₹{{borrow_21oct}} Cr on ₹262.80 Cr). Fixed deposits of ₹39.41 Cr are 69% of borrowings, so borrowings net of deposits are about ₹17.6 Cr. Cash credit drawn is 84% of the IOB cash credit limit and the Kotak overdraft 52% of its fund-based limit. FY26 finance costs were ₹2.16 Cr (0.5% of revenue, of which bank charges ₹1.36 Cr and interest on cash credit and overdraft ₹0.64 Cr), so FY26 EBITDA of ₹{{ebitda_fy26}} Cr covered them about 34 times. Rates are as at sanction.</div>'+
  '<div class="box">'+
  '<div class="chk"><label><b>Banking arrangement.</b><small>RPEL has moved from sole banking with IOB to multiple banking with the Kotak limits of ₹27 Cr taken in 2026. The first pari passu charge with IOB is due under the Kotak amendment of 6 October 2026, and IOB’s consent to multiple banking is being sought by letter. The Kotak SIF limit is used by discounting invoices raised on a customer, each drawdown supported by an annexure of invoices and the customer’s acceptance email.</small></label></div>'+
  '<div class="chk"><label><b>Not in these figures.</b><small>The PFC loans of ₹{{pfc_total}} Cr are sanctioned for the two storage projects but not drawn, about ₹20 Cr of unsecured invoice discounting through TReDS platforms is being arranged, and the Axis Bank facility for the BESS factory is being documented. Each sits in a subsidiary or is not yet drawn.</small></label></div>'+
  '<div class="chk"><label><b>Covenants to expect.</b><small>Prior lender consent for an IPO, a change of shareholding or control and any change in capital structure, limits on dividends, further borrowing and loans to subsidiaries, and financial covenants on debt service, current ratio and leverage. Lender consents are to be sought before the DRHP is filed.</small></label></div></div></div>'+
  '<div class="sec"><h2>2030 growth agenda</h2>'+
  '<div class="box"><p>The agenda set in July covers 2030 turnover and PAT targets across a battery factory, a transformer factory, the two BESS projects and solar parks with private equity. The stated preference is <b>loan funding first</b>, supported by ratio analysis, with equity, private equity and the IPO second. The transformer factory has no capex or DPR figures yet and is not in the use of proceeds draft. <u>The DRHP needs a fund requirement for each vertical.</u></p><p>The August banker deck sets the path. FY28: transformer and BESS manufacturing together reach <b>about ₹100 Cr of profit</b>, with 500 MW of transformer capacity and 3 GWh of BESS. FY29 to FY30: the 9 upcoming parks are substantially commissioned, and <b>400 to 475 MW</b> (25 to 30% of the {{land_mwp}} MWp land bank) moves from EPC sale to self-owned IPP, funded by <b>about ₹1,215 Cr</b> of debt capacity built over time. The IPP plan and the transformer factory are not in the use of proceeds draft, so <u>the ₹400 Cr issue funds only part of this story</u>.</p></div>'+
  '<h3>The pillars and where each stands today</h3>'+
  '<div class="box tw"><table><tr><th>Pillar</th><th>What it is</th><th>Where it stands today</th></tr><tr><td>Parks in development</td><td>9 parks, 951 MWp, part of the {{land_mwp}} MWp land bank across 16 parks</td><td>The six registered parks listed under Parks are 98% allocated, so new capacity comes from these nine. ₹110 Cr of the issue is set aside for park infrastructure</td></tr><tr><td>Solar EPC on the order book</td><td>38 projects, ₹{{ob_price}} Cr, {{ob_dc_mwp}} MWp of solar and {{ob_bess_mwh}} MWh of storage</td><td>₹{{ob_to_bill}} Cr still to bill. FY27 revenue to 21 October is ₹{{rev_fy27_21oct}} Cr</td></tr><tr><td>Operation and maintenance</td><td>141 plants, 283.33 MW AC under O&amp;M today</td><td>The Group model has O&amp;M revenue of ₹4.0 Cr in FY27 rising to ₹39.0 Cr in FY31, of which ₹23.1 Cr is future plot sales. A plan, not contracted income</td></tr><tr><td>Storage projects owned</td><td>Heerapura and Surpura, 125 MW / 250 MWh</td><td>About ₹33 Cr a year of annuity once commissioned. Surpura is due on 1 March 2027 and PFC loans of ₹{{pfc_total}} Cr are sanctioned</td></tr><tr><td>BESS container plant</td><td>3 GWh a year at RPE Technologies, project cost ₹{{plant_cost}} Cr</td><td>Loan and equity are structured and the Axis facility is in documentation. Group model container sales of about ₹1,062 Cr from FY28 are a plan</td></tr><tr><td>Transformer manufacturing</td><td>500 MW of capacity in the August banker deck</td><td>Transformer revenue is added to the consolidated MIS from November 2026. No capex or DPR figures yet</td></tr><tr><td>Self-owned solar (IPP)</td><td>400 to 475 MW in FY29 and FY30 moved from EPC sale to ownership</td><td>Needs about ₹1,215 Cr of debt capacity, which is beyond the issue proceeds</td></tr></table></div>'+
  '<div class="note">Two management plans exist. Deck revenue runs from ₹1,000 Cr in FY27 to ₹2,482 Cr in FY31 (25.5% a year), and the Group model from ₹736 Cr to ₹2,399 Cr, with most of its growth from container sales. Say which one is being shown. The MIS outlook of FY27 EBITDA above ₹200 Cr and 30 to 40% growth after that sits beside both.</div>'+
  '<div class="box">'+
  '<div class="chk"><label><b>How the model is built.</b><small>EPC revenue follows a park-wise register of capacity booked, commissioned, under execution and spare. Spare capacity in ongoing and upcoming parks is taken into revenue within two years, then EPC capacity grows 30% a year as new parks. O&amp;M is projected only from actual contracts and from parks as they are added, and employee cost starts from last year’s actual.</small></label></div>'+
  '<div class="chk"><label><b>What the plan depends on.</b><small>Financial closure on both storage projects and commissioning of Surpura, the plant loan and the plant build, and new land and approvals for the park phases.</small></label></div>'+
  '<div class="chk"><label><b>Order of funding.</b><small>The July agenda puts loan funding first: PFC for the storage projects, Axis for the plant, IOB and Kotak for working capital. The ₹400 Cr fresh issue then goes to the plant (₹150 Cr), park infrastructure (₹110 Cr), working capital (₹90 Cr) and general corporate purposes (₹50 Cr).</small></label></div></div></div>'+
  '<div class="sec"><h2>Items that could change the story</h2>'+
  '<div class="box">'+
  '<div class="chk"><label><b>BESS portfolio sale talks.</b><small>A financial model pitches both BESS projects (Heerapura and Surpura) to Sembcorp as one portfolio, with the buyer paying promoter equity plus a premium. In mid September the model was being corrected: debt tenor set to the PFC sanction (it had assumed 10 years) and debt sized on net funded cost after MOOWR deferral instead of gross cost. A sale would change the <b>BESS annuity of about ₹33 Cr a year</b>, the PFC covenants and the equity story, and <u>a signed or pending deal would need DRHP disclosure</u>. Price terms are not repeated here. Agree with the promoters whether BESS stays in the issuer before the banker meetings.</small></label></div>'+
  '<div class="chk"><label><b>Offers and tenders not in the order book.</b><small>Nacof Oorja (NOPL) has offered a <b>100 MW EPC work</b> at its 5,000 MW Dantoor park in Bikaner, and a checklist of documents to obtain from NOPL was being prepared on 13 October. JdVVNL asked for a corrected net worth certificate in a BESS bid process (reply due 15 September 2026), and the outcome is not in my files. Neither is on the MIS order list of 38 projects, so <u>do not count them</u>.</small></label></div>'+
  '<div class="chk"><label><b>Wind projects.</b><small>Ramgarh (600 MW) and Sanchore (300 MW) are in the August banker deck as FY28 construction candidates. See Plan and Targets.</small></label></div>'+
  '<div class="chk"><label><b>Lender decisions.</b><small>IOB’s decision on raising the cash credit to ₹150 Cr (with ₹18.75 Cr of extra collateral), the Axis Bank sanction for the plant, the first disbursement on the PFC loans, and VGF of ₹{{vgf}} Cr at financial closure. Each moves the funding mix rather than the business.</small></label></div>'+
  '<div class="chk"><label><b>Audit and reporting.</b><small>A new statutory auditor is being appointed for Ind AS from FY27, with talks under way with Grant Thornton, KPMG and Deloitte, all of whom are ready. The restated financial information (FY24 to H1 FY27) stays a management draft until the auditor examines it. The audited FY26 statements are already signed.</small></label></div>'+
  '<div class="chk"><label><b>Board and ratings.</b><small>Two independent directors (at least one a woman) are planned before the DRHP is filed, to reach the six directors the Listing Regulations ask for, and a Risk Management Committee is to be formed. CRISIL rates RPEL BBB / Stable, and ratings have also been requested for RPE Energy Reserve, Rays O&amp;M Experts and RPE Technologies.</small></label></div>'+
  '<div class="chk"><label><b>Promoter-linked dealings.</b><small>An Audit Committee note on arm’s length pricing of the dealings with Mighty Avengers Solar is being prepared, alongside the related party disclosures in the DRHP.</small></label></div>'+
  '<div class="chk"><label><b>Surpura commissioning.</b><small>The scheduled commissioning date under the agreement is 1 March 2027. The MOOWR customs benefit of about ₹65 Cr and the VGF tranche both depend on the approvals and financial closure described under BESS projects.</small></label></div></div></div>'+
  '<div class="sec"><h2>Ready answers to reuse</h2>'+
  '<div class="box">'+
  '<div class="chk"><label><b>Oxyzo post due diligence reply.</b><small>Ten points with annexures: order book and WIP, parks and O&amp;M, tax payments, debtors ageing, stock and creditors, sanction letters, BG utilisation, shareholding and funds raised, auditors, contingent liabilities. A good base for data room folders.</small></label></div>'+
  '<div class="chk"><label><b>September bank statements.</b><small>Stock summary, debtors (Annexure-B) and creditors (Annexure-C) are prepared for banks from Zoho Books. Trade receivables at 31 March 2026 are ₹{{recv_mar26}} Cr in the Zoho Books ledger, net of unapplied customer credits, with ₹{{custadv_mar26}} Cr of customer advances held.</small></label></div>'+
  '<div class="chk"><label><b>Due diligence requisition list (KP Group, 14 items).</b><small>It uses Drive links in the Remarks column and Not applicable where relevant. Choices made there: top customer relationship dates are the earliest LOA or EPC dates from RPEL tracker files because no public source exists, item 13 shows gross EBITDA instead of segment EBITDA, and BESS orders show zero invoiced. The O&amp;M table covers <b>141 plants and 283.33 MW AC</b> across five parks. <u>Keep the same links and definitions for the DRHP data room.</u></small></label></div>'+
  '<div class="chk"><label><b>Properties.</b><small>Plot C-11, Metro Enclave, Jaipur (439.71 sq m, JDA leasehold on a registered patta held by the seller, HRH Constructions) is being bought for <b>₹13.54 Cr</b> as the new corporate office: token ₹51 lakh paid, ₹13.03 Cr due at registration. It is offered to IOB as collateral so that ₹23 Cr of FDs can be released. Stamp duty rebate under RIPS 2024 is under review. <u>List it in the DRHP properties chapter once registered.</u> It is not in the use of proceeds draft.</small></label></div>'+
  '<div class="chk"><label><b>How big is the order book?</b><small>₹{{ob_price}} Cr across 38 projects at 21 October 2026, of which 52.5% is billed and ₹{{ob_to_bill}} Cr is still to bill. It holds {{ob_dc_mwp}} MWp of solar and {{ob_bess_mwh}} MWh of storage. Wonder Cement is 40.2% and the top five groups 67.0%.</small></label></div>'+
  '<div class="chk"><label><b>How did FY27 start?</b><small>Revenue of ₹{{rev_fy27_21oct}} Cr to 21 October, against ₹{{rev_fy26}} Cr for the whole of FY26. H1 EBITDA margin is 22.9% against 18.4% in FY26. FY27 profit is before depreciation and income tax.</small></label></div>'+
  '<div class="chk"><label><b>How much debt does RPEL carry?</b><small>₹{{borrow_21oct}} Cr on 21 October, 0.22x of net worth, with fixed deposits of ₹39.41 Cr. Bank limits are ₹102 Cr (IOB ₹75 Cr and Kotak ₹27 Cr). The PFC loans of ₹{{pfc_total}} Cr are for the storage projects and not yet drawn.</small></label></div>'+
  '<div class="chk"><label><b>Who audits RPEL?</b><small>R. Mohnot &amp; Co. LLP issued an unmodified report dated 8 September 2026 on the FY26 standalone and consolidated statements. A new statutory auditor is being appointed for Ind AS from FY27. The cost auditor is K G Goyal and Company, the internal auditor is Prasanna A Tilak and the Company Secretary is Babu Lal Sharma (appointed 16 January 2025).</small></label></div>'+
  '<div class="chk"><label><b>Who owns RPEL?</b><small>Promoters hold {{prom_pct}}% at 31 March 2026 (Rahul Gupta {{rahul_pct}}%, Nidhi Gupta {{nidhi_pct}}%). The other 12,00,500 shares are held by investors including Valueworth Advisors LLP, Shreesumna Trade LLP and Vikasa India EIF I Fund.</small></label></div>'+
  '<div class="chk"><label><b>Any dividends?</b><small>None declared in FY24, FY25, FY26 or H1 FY27, and no formal dividend policy yet. Lender covenants may limit dividends.</small></label></div>'+
  '<div class="chk"><label><b>What is the credit rating?</b><small>CRISIL BBB / Stable, upgraded from BBB- / Stable. H1 FY27 EBITDA margin in the books is 22.9%.</small></label></div>'+
  '<div class="chk"><label><b>Why a BESS factory?</b><small>First demand is about 120 MWh for Surpura, 170 MWh for Heerapura and 150 to 200 MWh in the order book, so the first two years of sales rest on work already in hand. Capacity is about 3 GWh a year on 300 working days, with utilisation modelled at 30% to start.</small></label></div></div></div>'+
  '<div class="sec"><h2>Use of proceeds, draft</h2>'+
  '<div class="box tw"><table><tr><th>Object</th><th>₹ Cr</th><th>Share</th><th>What it covers</th></tr><tr><td>BESS factory</td><td>150</td><td>37.5%</td><td>Investment in RPE Technologies for a container plant of about 3 GWh a year. Project cost ₹{{plant_cost}} Cr: bank term loan ₹{{plant_loan}} Cr and promoter equity ₹{{plant_equity}} Cr</td></tr><tr><td>Park infrastructure</td><td>110</td><td>27.5%</td><td>Internal roads, sub-station bays, transmission lines, land development and fencing for the 9 parks in development (951 MWp), about ₹11.6 lakh per MWp</td></tr><tr><td>Working capital</td><td>90</td><td>22.5%</td><td>Funding for receivables and advances to suppliers, net of customer advances</td></tr><tr><td>General corporate purposes</td><td>50</td><td>12.5%</td><td>Strategic initiatives, capital expenditure, exigencies, brand building and operating expenses</td></tr><tr><td><b>Fresh issue</b></td><td><b>400</b></td><td><b>100%</b></td><td>Gross, before issue expenses</td></tr></table></div>'+
  '<div class="note">General corporate purposes at <b>12.5%</b> are within the <b>25% cap</b>. <u>Whether the BESS factory entity sits inside the issuer is still to be decided</u>, and the first object depends on it. OFS only to the extent SCRR 19(2)(b) requires. The working capital object should tie to the bank-appraised gap in the CMA (see Lenders and rating). The IPP plan, the transformer factory and the new corporate office are not in the draft.</div>'+
  '<div class="box">'+
  '<div class="chk"><label><b>Working capital, worked out.</b><small>On the DRHP’s three lines (trade receivables plus advances to suppliers less customer advances) the need was ₹62.91 Cr at 31 March 2026 (₹{{recv_mar26}} Cr plus ₹{{advsup_mar26}} Cr less ₹{{custadv_mar26}} Cr) and is ₹162.11 Cr at 21 October (₹120.47 Cr plus ₹{{advsup_21oct}} Cr less ₹{{custadv_21oct}} Cr). The ₹90 Cr object is therefore smaller than the gap on the same basis today.</small></label></div>'+
  '<div class="chk"><label><b>Net proceeds.</b><small>At the working issue cost of 6% used in the financial model, the ₹400 Cr leaves about ₹376 Cr net. Until used, funds are held with scheduled commercial banks, and a SEBI-registered monitoring agency reports each quarter because the issue is above ₹100 Cr.</small></label></div>'+
  '<div class="chk"><label><b>Rules on the objects.</b><small>None of the objects repays debt and no bridge loan is repaid from the proceeds. Land must be owned or leased long term before funds are used at a park. A change of object needs a special resolution and an exit offer. The issue needs 90% minimum subscription or the application money is refunded.</small></label></div>'+
  '<div class="chk"><label><b>What each object needs behind it.</b><small>The plant needs the bank appraisal and the TEV (project cost ₹{{plant_cost}} Cr against ₹150 Cr from the issue). The parks need a park-wise cost split, which the DRHP does not yet give. Working capital needs the CMA gap. General corporate purposes need a list of the initiatives.</small></label></div></div></div>'+
  '<div class="sec"><h2>Cap table</h2>'+
  '<div class="box"><p><b>{{shares_pre}} shares</b> issued, {{shares_dil}} fully diluted including the ESOP pool. Rounds at ₹88.89, ₹340 and ₹{{price_oct25}} per share (audited note, 30 October 2025). Paid-up capital is ₹5.39 Cr (₹538.55 lakh at ₹10 face value). Promoter holding is <b>{{prom_pct}}%</b> at 31 March 2026: Rahul Gupta {{rahul_pct}}%, Nidhi Gupta {{nidhi_pct}}%.</p></div>'+
  '<h3>How the share capital grew</h3>'+
  '<div class="box tw"><table><tr><th>Date</th><th>What happened</th><th>Shares</th><th>Price, ₹</th><th>Total shares after</th></tr><tr><td>4 Mar 2011</td><td>Subscribers to the Memorandum: Rahul Gupta 7,000 and Nidhi Gupta 3,000</td><td>10,000</td><td>10</td><td>10,000</td></tr><tr><td>30 Sep 2014</td><td>Bonus issue of 449 shares for each share held</td><td>44,90,000</td><td>Nil</td><td>45,00,000</td></tr><tr><td>2024</td><td>Promoters transfer 3,15,000 shares in three transfers (7.00% of the shares then in issue) to non-promoter investors, including Valueworth Advisors LLP</td><td>3,15,000</td><td>88.89, 89.90 and 111.11</td><td>No change</td></tr><tr><td>11 Jul 2024</td><td>Private placement of ₹20.28 Cr</td><td>5,96,500</td><td>340</td><td>50,96,500</td></tr><tr><td>30 Oct 2025</td><td>Private placement of ₹29.51 Cr to a Promoter Group member and a non-promoter investor</td><td>2,89,000</td><td>{{price_oct25}}</td><td>{{shares_pre}}</td></tr></table></div>'+
  '<h3>Who holds the shares</h3>'+
  '<div class="box tw"><table><tr><th>Holder</th><th>Shares</th><th>Share of capital</th></tr><tr><td>Rahul Gupta (Promoter, Managing Director)</td><td>{{rahul_shares}}</td><td>{{rahul_pct}}%</td></tr><tr><td>Nidhi Gupta (Promoter, Whole-time Director)</td><td>{{nidhi_shares}}</td><td>{{nidhi_pct}}%</td></tr><tr><td><b>Promoters together</b></td><td><b>{{prom_shares}}</b></td><td><b>{{prom_pct}}%</b></td></tr><tr><td>Non-promoter holders: Valueworth Advisors LLP, Shreesumna Trade LLP, Suryaprakash Gupta, Reina Jaisinghani, Vikasa India EIF I Fund, Ajay Jaisinghani, Moheet (Mohit) Agrawal, Nexta Enterprises LLP, Barclays Wealth Trustees and others</td><td>12,00,500</td><td>22.29%</td></tr><tr><td><b>Total</b></td><td><b>{{shares_pre}}</b></td><td><b>100.00%</b></td></tr></table></div>'+
  '<div class="box">'+
  '<div class="chk"><label><b>July 2024 placement.</b><small>Moheet Vinod Kumar Agrawal 59,000; Nexta Enterprises LLP 59,000; Vineet Arora 29,500; Lalit Dua 74,000; Vikasa India EIF I Fund 74,000; Shreesumna Trade LLP 1,48,000; Ajay T. Jaisinghani 59,000; Reina R. Jaisinghani 89,000; Arunabh Mohanty 5,000. The October 2025 price of ₹{{price_oct25}} is 3.0 times the ₹340 of July 2024.</small></label></div>'+
  '<div class="chk"><label><b>Employee options.</b><small>About 1,07,710 shares (1.96% of the fully diluted count) are reserved for the employee stock option plan. There are no other convertible instruments at the Company level. The optionally convertible debentures sit in subsidiaries.</small></label></div>'+
  '<div class="chk"><label><b>Book capital.</b><small>Securities premium was ₹46.41 Cr at 31 March 2026 and paid-in capital ₹51.79 Cr. Each private round above ₹10 face value sits in securities premium.</small></label></div>'+
  '<div class="chk"><label><b>What the issue does to ownership.</b><small>A fixed ₹400 Cr fresh issue means a higher price gives fewer new shares. At ₹{{price_oct25}} it is 39.18 lakh shares, 42.1% of the company, and the Promoters fall to 45.0%. At ₹2,500 it is 16.00 lakh shares, 22.9%, and the Promoters keep 59.9%. The working mid case from the financial model is ₹1,431 Cr pre-money (about ₹2,604 a share), 21.8% dilution, Promoters about 60.5%.</small></label></div>'+
  '<div class="chk"><label><b>Lock-in.</b><small>Promoters must hold at least 20% of the post-issue capital as minimum contribution, locked in for 18 months from allotment. Their excess shares and all other pre-issue shares are locked in for six months. Promoter personal guarantees to lenders are not a pledge of shares.</small></label></div>'+
  '<div class="chk"><label><b>Subsidiaries.</b><small>Apart from RPEL’s own shares, one nominee share in each of Rays O&amp;M Experts and RPE Energy Reserve is held for the Company by Nidhi Gupta. Rahul Gupta and Nidhi Gupta are the directors of both. Arin Power Ltd (UK) is 68% held.</small></label></div></div></div>';
}

function vAudit(){
  return '<h2>FY26 Review</h2><p class="lede">Every number on this tab is read straight from the <b>Zoho Books ledger</b> of Rays Power Experts Limited (standalone, accrual basis). The ledger is <u>unaudited</u> and covers the company only, so consolidated figures are not shown.</p>'+
  '<div class="stats" style="grid-template-columns:repeat(4,1fr)"><div><strong>₹{{rev_fy26}} Cr</strong><span>revenue from operations, FY26</span></div><div><strong>₹{{pbt_fy26}} Cr</strong><span>profit before tax, FY26</span></div><div><strong>₹{{pat_fy26}} Cr</strong><span>profit after tax, FY26</span></div><div><strong>₹{{nw_mar26}} Cr</strong><span>net worth, 31 March 2026</span></div></div>'+
  '<div class="note"><b>How to read these figures.</b> Zoho Books holds the entries actually booked, so nothing on this page is a forecast or a comparison. The ledger books <b>payroll, depreciation and income tax</b> for the year in <u>the March quarter</u>, so profit is meaningful for the full year, not for a single quarter. FY27 has no depreciation and no income tax provision yet.</div>'+
  '<div class="sec"><h2>Profit and loss, FY25 and FY26</h2><div class="box tw"><table><tr><th>₹ Cr</th><th>FY25</th><th>FY26</th><th>Change</th></tr><tr><td>Revenue from operations</td><td>133.54</td><td>{{rev_fy26}}</td><td>3.02x</td></tr><tr><td>Profit before tax</td><td>36.17</td><td>{{pbt_fy26}}</td><td>1.79x</td></tr><tr><td>Income tax</td><td>10.29</td><td>17.11</td><td>1.66x</td></tr><tr><td>Profit after tax</td><td>25.88</td><td>{{pat_fy26}}</td><td>1.84x</td></tr><tr><td>Net worth at year end</td><td>75.05</td><td>{{nw_mar26}}</td><td>2.01x</td></tr><tr><td>Borrowings at year end</td><td>6.51</td><td>30.20</td><td>4.64x</td></tr></table></div><p style="color:var(--muted);margin-top:8px">FY25 was loaded into Zoho from earlier books under a different grouping, so only the headline lines are shown. FY25 revenue leaves out ₹1.03 Cr of interest income that Zoho lists under operating income.</p></div>'+
  '<div class="sec"><h2>FY26 line by line</h2><div class="box tw"><table><tr><th>₹ Cr</th><th>FY26</th><th>Share of revenue</th></tr><tr><td>Revenue from operations</td><td>{{rev_fy26}}</td><td>100.0%</td></tr><tr><td>Cost of goods sold</td><td>305.14</td><td>75.6%</td></tr><tr><td><b>Gross profit</b></td><td><b>98.40</b></td><td><b>24.4%</b></td></tr><tr><td>Employee benefits</td><td>9.90</td><td>2.5%</td></tr><tr><td>Administrative expenses</td><td>14.00</td><td>3.5%</td></tr><tr><td>Rates and taxes (ineligible input credit)</td><td>0.11</td><td>0.03%</td></tr><tr><td><b>EBITDA, excluding other income</b></td><td><b>{{ebitda_fy26}}</b></td><td><b>18.4%</b></td></tr><tr><td>Depreciation and amortisation</td><td>{{dep_fy26}}</td><td>2.3%</td></tr><tr><td>Finance costs</td><td>2.16</td><td>0.5%</td></tr><tr><td>Other income (FD interest ₹1.59 Cr, exchange gain ₹0.04 Cr)</td><td>1.63</td><td>0.4%</td></tr><tr><td><b>Profit before tax</b></td><td><b>{{pbt_fy26}}</b></td><td><b>16.0%</b></td></tr><tr><td>Income tax (current ₹18.64 Cr, less deferred tax credit ₹1.28 Cr and earlier years credit ₹0.25 Cr)</td><td>17.11</td><td>26.5% of PBT</td></tr><tr><td><b>Profit after tax</b></td><td><b>{{pat_fy26}}</b></td><td><b>11.8%</b></td></tr></table></div><p style="color:var(--muted);margin-top:8px">EBITDA here is worked out from the Zoho lines: gross profit less employee benefits, administrative expenses and rates and taxes. Depreciation is ₹2.59 Cr on fixed assets plus ₹6.59 Cr on development rights.</p></div>'+
  '<div class="sec"><h2>Revenue by type, FY26</h2><div class="box tw"><table><tr><th>Line</th><th>₹ Cr</th><th>Share</th></tr><tr><td>Supply of goods (EPC)</td><td>358.76</td><td>88.9%</td></tr><tr><td>Supply of services (EPC)</td><td>22.33</td><td>5.5%</td></tr><tr><td>Development services</td><td>14.44</td><td>3.6%</td></tr><tr><td>Operation and maintenance income</td><td>3.81</td><td>0.9%</td></tr><tr><td>Connectivity charges</td><td>2.02</td><td>0.5%</td></tr><tr><td>Lease rental income</td><td>1.01</td><td>0.2%</td></tr><tr><td>Generation income</td><td>0.60</td><td>0.1%</td></tr><tr><td>Rooftop (30% services and 70% goods)</td><td>0.40</td><td>0.1%</td></tr><tr><td>Consultancy, testing and scrap</td><td>0.18</td><td>0.0%</td></tr><tr><td><b>Total</b></td><td><b>{{rev_fy26}}</b></td><td><b>100.0%</b></td></tr></table></div><p style="color:var(--muted);margin-top:8px">EPC supply, services, development and rooftop together are ₹395.92 Cr (98.1% of revenue). Operation and maintenance, connectivity, lease and generation together are ₹7.44 Cr.</p></div>'+
  '<div class="sec"><h2>Larger cost lines, FY26</h2><div class="box tw"><table><tr><th>Line</th><th>₹ Cr</th><th>Booked under</th></tr><tr><td>Consumption of project material</td><td>250.21</td><td>Cost of goods sold</td></tr><tr><td>Civil work</td><td>20.44</td><td>Cost of goods sold</td></tr><tr><td>Erection and installation work</td><td>4.47</td><td>Cost of goods sold</td></tr><tr><td>Security manpower at sites</td><td>1.17</td><td>Cost of goods sold</td></tr><tr><td>Freight inward</td><td>0.76</td><td>Cost of goods sold</td></tr><tr><td>Land lease and registration</td><td>0.81</td><td>Cost of goods sold</td></tr><tr><td>Salaries and wages</td><td>8.28</td><td>Employee benefits</td></tr><tr><td>Brokerage and commission on sale</td><td>4.07</td><td>Administrative</td></tr><tr><td>Balances written off</td><td>2.90</td><td>Administrative</td></tr><tr><td>Legal and professional charges</td><td>2.73</td><td>Administrative</td></tr><tr><td>Directors remuneration and sitting fees</td><td>1.06</td><td>Administrative</td></tr><tr><td>Bank charges</td><td>1.36</td><td>Finance costs</td></tr><tr><td>Interest on cash credit and overdraft</td><td>0.64</td><td>Finance costs</td></tr><tr><td>CSR expenses</td><td>0.14</td><td>Administrative</td></tr><tr><td>Auditor remuneration</td><td>0.14</td><td>Administrative</td></tr></table></div></div>'+
  '<div class="sec"><h2>FY26 by quarter</h2><div class="box tw"><table><tr><th>₹ Cr</th><th>Q1 (Apr to Jun 2025)</th><th>Q2 (Jul to Sep 2025)</th><th>Q3 (Oct to Dec 2025)</th><th>Q4 (Jan to Mar 2026)</th><th>FY26</th></tr><tr><td>Revenue</td><td>33.25</td><td>40.13</td><td>85.66</td><td>244.50</td><td>{{rev_fy26}}</td></tr><tr><td>Share of the year</td><td>8.2%</td><td>9.9%</td><td>21.2%</td><td>60.6%</td><td>100.0%</td></tr><tr><td>Cost of goods sold</td><td>22.54</td><td>24.30</td><td>64.33</td><td>193.97</td><td>305.14</td></tr><tr><td>Gross profit</td><td>10.71</td><td>15.83</td><td>21.33</td><td>50.53</td><td>98.40</td></tr><tr><td>Gross margin</td><td>32.2%</td><td>39.5%</td><td>24.9%</td><td>20.7%</td><td>24.4%</td></tr></table></div><p style="color:var(--muted);margin-top:8px">Only revenue and gross profit are split by quarter. Employee benefits (₹9.90 Cr), depreciation (₹{{dep_fy26}} Cr) and income tax (₹17.11 Cr) were <b>all booked in the March quarter</b>, so profit for the first three quarters is before those entries and quarterly profit is not comparable. Gross margin moves with when project costs are booked.</p></div>'+
  '<div class="sec"><h2>Customers and suppliers, FY26</h2><h3>Sales by customer, before GST</h3><div class="box tw"><table><tr><th>Customer</th><th>₹ Cr</th><th>Share of revenue</th></tr><tr><td>Wonder Cement Limited (earlier projects and Phase 2)</td><td>147.03</td><td>36.4%</td></tr><tr><td>Uttam Strips Limited</td><td>61.32</td><td>15.2%</td></tr><tr><td>ASK Automobiles Private Limited</td><td>28.44</td><td>7.0%</td></tr><tr><td>Borosil Limited (all accounts)</td><td>25.31</td><td>6.3%</td></tr><tr><td>Honda Motorcycle and Scooter India</td><td>17.76</td><td>4.4%</td></tr><tr><td>Soltown Infra Private Limited</td><td>16.28</td><td>4.0%</td></tr><tr><td>Kamdhenu Limited</td><td>10.69</td><td>2.7%</td></tr><tr><td>Inox Air Products (all accounts)</td><td>10.31</td><td>2.6%</td></tr><tr><td>Emerge Glass India (all accounts)</td><td>9.42</td><td>2.3%</td></tr><tr><td>Keystone Resorts Private Limited</td><td>8.74</td><td>2.2%</td></tr><tr><td><b>Top five customer groups</b></td><td><b>279.87</b></td><td><b>69.4%</b></td></tr><tr><td><b>Top ten customer groups</b></td><td><b>335.31</b></td><td><b>83.1%</b></td></tr></table></div><h3 style="margin-top:14px">Purchases by supplier, before GST</h3><div class="box tw"><table><tr><th>Supplier</th><th>₹ Cr</th><th>Share of purchases</th></tr><tr><td>Waaree Energies Limited</td><td>173.05</td><td>39.4%</td></tr><tr><td>B2B Genie Private Limited</td><td>22.34</td><td>5.1%</td></tr><tr><td>Mundra Solar PV Limited</td><td>15.98</td><td>3.6%</td></tr><tr><td>SNS Infratech Private Limited</td><td>14.94</td><td>3.4%</td></tr><tr><td>Reliable Electricals</td><td>13.18</td><td>3.0%</td></tr><tr><td>Hammond Power Solutions</td><td>12.39</td><td>2.8%</td></tr><tr><td>Xiamen Ampace Technology (battery cells)</td><td>10.89</td><td>2.5%</td></tr><tr><td>Shree Nursingsahay Mudungopal Electric</td><td>9.97</td><td>2.3%</td></tr><tr><td>Cyrun Infra Projects LLP</td><td>8.07</td><td>1.8%</td></tr><tr><td>RVPN</td><td>7.38</td><td>1.7%</td></tr><tr><td><b>Top five suppliers</b></td><td><b>239.49</b></td><td><b>54.5%</b></td></tr><tr><td><b>Top ten suppliers</b></td><td><b>288.18</b></td><td><b>65.6%</b></td></tr></table></div><p style="color:var(--muted);margin-top:8px">Customer rows add every Zoho account of the same customer group. Sales by customer total ₹402.65 Cr across 151 accounts and purchases total ₹439.23 Cr across 914 suppliers. Purchases include material that went to inventory and work in progress, so they are larger than cost of goods sold.</p></div>'+
  '<div class="sec"><h2>Balance sheet</h2><div class="box tw"><table><tr><th>₹ Cr</th><th>31 Mar 2025</th><th>31 Mar 2026</th><th>30 Sep 2026</th><th>21 Oct 2026</th></tr><tr><td>Paid-in capital and securities premium</td><td>23.67</td><td>51.79</td><td>51.79</td><td>51.79</td></tr><tr><td>Reserves, retained earnings and profit of the year so far</td><td>51.38</td><td>98.96</td><td>185.78</td><td>211.00</td></tr><tr><td><b>Net worth</b></td><td><b>75.05</b></td><td><b>{{nw_mar26}}</b></td><td><b>237.58</b></td><td><b>262.80</b></td></tr><tr><td><b>Total assets</b></td><td><b>98.53</b></td><td><b>253.06</b></td><td><b>480.87</b></td><td><b>507.24</b></td></tr><tr><td>Fixed assets, intangibles and work in progress</td><td>26.32</td><td>79.26</td><td>120.26</td><td>122.24</td></tr><tr><td>Trade receivables, net of unapplied credits</td><td>40.98</td><td>{{recv_mar26}}</td><td>99.64</td><td>120.47</td></tr><tr><td>Inventories</td><td>&mdash;</td><td>28.69</td><td>42.31</td><td>26.30</td></tr><tr><td>Advances to suppliers</td><td>2.68</td><td>{{advsup_mar26}}</td><td>127.76</td><td>{{advsup_21oct}}</td></tr><tr><td>Fixed deposits</td><td>18.83</td><td>35.53</td><td>39.16</td><td>39.41</td></tr><tr><td>Borrowings: cash credit, overdraft, term loan</td><td>4.49</td><td>28.52</td><td>56.37</td><td>55.54</td></tr><tr><td>Borrowings: car loans</td><td>2.02</td><td>1.67</td><td>1.49</td><td>1.45</td></tr><tr><td><b>Total borrowings</b></td><td><b>6.51</b></td><td><b>30.20</b></td><td><b>57.86</b></td><td><b>{{borrow_21oct}}</b></td></tr><tr><td>Customer advances</td><td>1.46</td><td>{{custadv_mar26}}</td><td>108.90</td><td>{{custadv_21oct}}</td></tr><tr><td>Trade payables</td><td>&mdash;</td><td>18.05</td><td>36.44</td><td>40.76</td></tr><tr><td>Provision for income tax</td><td>10.12</td><td>18.64</td><td>18.64</td><td>18.64</td></tr></table></div><p style="color:var(--muted);margin-top:8px">A dash means Zoho grouped that balance differently on 31 March 2025, not that it was zero. Net worth at 30 September and 21 October <b>includes FY27 profit before depreciation and income tax</b>, so it is higher than it will be after year end entries. The provision for income tax is the FY26 provision; none is booked yet for FY27.</p></div>'+
  '<div class="sec"><h2>Borrowings and liquidity</h2><div class="box tw"><table><tr><th>₹ Cr</th><th>30 Sep 2026</th><th>21 Oct 2026</th></tr><tr><td>Indian Overseas Bank cash credit</td><td>46.35</td><td>{{iobcc_21oct}}</td></tr><tr><td>Kotak Mahindra Bank overdraft</td><td>4.00</td><td>{{kotakod_21oct}}</td></tr><tr><td>Indian Overseas Bank term loan</td><td>6.02</td><td>6.02</td></tr><tr><td>ICICI car loans (four vehicles)</td><td>1.49</td><td>1.45</td></tr><tr><td><b>Total borrowings</b></td><td><b>57.86</b></td><td><b>{{borrow_21oct}}</b></td></tr><tr><td>Fixed deposits</td><td>39.16</td><td>39.41</td></tr><tr><td>Cash and bank balances in credit, excluding FDs</td><td>2.96</td><td>1.64</td></tr></table></div><p style="color:var(--muted);margin-top:8px">Zoho shows cash credit, overdrafts and the term loan as negative balances inside cash and cash equivalents, and <b>the table above moves them to borrowings</b>. The unspent CSR account holds ₹0.08 Cr of the bank balances. Customer advances of ₹{{custadv_21oct}} Cr, advances to suppliers of ₹{{advsup_21oct}} Cr and output GST payable of ₹54.66 Cr (before input credit) sit outside this table.</p></div>'+
  '<div class="sec"><h2>FY27 so far, 1 April to 21 October 2026</h2><div class="stats" style="grid-template-columns:repeat(4,1fr)"><div><strong>₹{{rev_fy27_21oct}} Cr</strong><span>revenue to date</span></div><div><strong>₹{{rev_h1_fy27}} Cr</strong><span>revenue, April to September</span></div><div><strong>5.3x</strong><span>H1 FY27 revenue against H1 FY26 (₹73.38 Cr)</span></div><div><strong>₹{{profit_fy27}} Cr</strong><span>profit as booked, before depreciation and tax</span></div></div><div style="height:14px"></div><div class="box tw"><table><tr><th>₹ Cr</th><th>Q1 (Apr to Jun)</th><th>Q2 (Jul to Sep)</th><th>1 to 21 Oct</th><th>To 21 Oct</th></tr><tr><td>Revenue</td><td>207.34</td><td>181.02</td><td>59.64</td><td>{{rev_fy27_21oct}}</td></tr><tr><td>Gross profit</td><td>47.50</td><td>57.89</td><td>25.75</td><td>131.14</td></tr><tr><td>Profit as booked in Zoho</td><td>39.34</td><td>47.49</td><td>25.22</td><td>{{profit_fy27}}</td></tr></table></div><p style="color:var(--muted);margin-top:8px">Q2 and the October stub are worked out by subtracting one Zoho report from another. <b>FY27 carries no depreciation and no income tax provision yet</b> (the tax line is a credit of ₹0.13 Cr for earlier years), and costs are still being booked, so <u>profit for the short periods is not a margin</u>. Gross profit to date is ₹131.14 Cr, which is 29.3% of revenue. For scale, FY26 year end entries were depreciation ₹{{dep_fy26}} Cr and income tax ₹17.11 Cr.</p><h3 style="margin-top:14px">Revenue by type to 21 October</h3><div class="box tw"><table><tr><th>Line</th><th>₹ Cr</th><th>Share</th></tr><tr><td>Supply of goods (EPC)</td><td>370.07</td><td>82.6%</td></tr><tr><td>Supply of services (EPC)</td><td>70.25</td><td>15.7%</td></tr><tr><td>Connectivity charges</td><td>4.69</td><td>1.0%</td></tr><tr><td>Lease rental income</td><td>1.57</td><td>0.4%</td></tr><tr><td>Operation and maintenance income</td><td>0.92</td><td>0.2%</td></tr><tr><td>Generation income</td><td>0.35</td><td>0.1%</td></tr><tr><td>Consultancy and testing</td><td>0.14</td><td>0.0%</td></tr></table></div></div>'+
  '<div class="sec"><h2>Group entities in Zoho Books, 21 October 2026</h2><div class="box tw"><table><tr><th>Entity</th><th>RPEL equity + debentures</th><th>Loan from RPEL</th><th>Cash at bank</th><th>Result since start</th><th>Other balances</th></tr><tr><td>Rays O&amp;M Experts Pvt Ltd (Surpura BESS SPV)</td><td>8.11 + 7.79</td><td>15.27</td><td>0.21</td><td>−0.57</td><td>Prepaid expenses ₹29.29 Cr, advances to suppliers ₹1.95 Cr</td></tr><tr><td>RPE Energy Reserve Pvt Ltd (Heerapura BESS SPV)</td><td>12.47 + 11.98</td><td>23.49</td><td>0.23</td><td>−0.11</td><td>Prepaid expenses ₹47.69 Cr</td></tr><tr><td>RPE Technologies Pvt Ltd (BESS factory)</td><td>0.01 + 0</td><td>10.60</td><td>3.00</td><td>−0.55</td><td>Inventory ₹3.19 Cr, prepaid expenses ₹7.12 Cr, fixed assets ₹0.14 Cr, payables ₹4.19 Cr</td></tr><tr><td><b>Total</b></td><td><b>20.59 + 19.77</b></td><td><b>49.36</b></td><td><b>3.44</b></td><td><b>−1.23</b></td><td><b></b></td></tr></table></div><p style="color:var(--muted);margin-top:8px">₹ Cr, standalone and unaudited, from each entity own Zoho Books account. Equity is the amount paid in by RPEL and debentures are the <b>9.5% optionally convertible debentures</b> held by RPEL. The two BESS SPVs hold their project spend as prepaid expenses so far, and the BESS factory entity has booked only a small amount of fixed assets. Rays Rooftop SPV (paid-in ₹0.01 Cr) is not shown because its Zoho account is disabled, and Rays Experts Foundation is not included.</p></div>'+
  '<div class="note"><b>Ledger notes.</b> (1) Receivables are shown net of unapplied customer credits of ₹12.18 Cr at 21 October. (2) A ledger called Loan Given - Others sits inside the accounts payable group, with a balance of ₹18.26 Cr at 21 October, and it is left out of trade payables above. (3) All amounts are <u>before audit adjustments</u> and can move at year end.</div>';
}

function vRules(){
  return '<h2>Rules and Costs</h2><p class="lede">Working summary of the main rules, updated with the 2026 changes below. Lock-in periods differ between mainboard and SME issues, so use the mainboard row only. SEBI has amended ICDR several times since 2022, so confirm every number with your BRLM and legal counsel before acting on it.</p>'+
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
  ], h='<h2>Expert Notes</h2><p class="lede">What experienced IPO leads watch out for, especially in EPC and project businesses.</p><div class="box">';
  items.forEach(function(x){ h+='<details open><summary>'+esc(x[0])+'</summary><p style="margin-top:8px">'+esc(x[1])+'</p></details>'; });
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
  '<div class="sec"><h3>Which source wins</h3><div class="box"><p>Past figures come from the first source in this list that holds them.</p><ol style="margin:0 0 10px 20px;padding:0"><li><b>Zoho Books</b>: profit and loss for FY25, FY26 and FY27 to date, balance sheets, sales by customer, purchases by supplier, borrowings and the books of the three subsidiaries.</li><li><b>Audited accounts and audit sheets</b>, for what the ledger does not hold: consolidated figures, cash flow, contingent liabilities and notes.</li><li><b>Other official sources</b>: the MIS Finance Dashboard (order book), sanction letters, rating letters and the registers.</li><li><b>Live websites and databases.</b></li><li><b>Documents provided earlier</b>, such as decks, models and notes.</li></ol><p style="margin:0">Projections, targets and plans cannot be checked against a ledger, so they are shown as they stand in those documents. Zoho Books has no figures before FY25, its cash flow and ratio reports gave unusable results so they are not shown, and the ledger is unaudited.</p></div></div>'+
  '<div class="sec"><h3>Good reference DRHPs to study</h3><div class="box"><p style="margin:0">Pick 3 or 4 recent mainboard offer documents from listed solar EPC, solar manufacturing and renewable developers on the SEBI or exchange sites. Read their Risk Factors, Objects of the Issue, Basis for Offer Price and MD&amp;A. Note how they define KPIs and how they present order book.</p></div></div>';
}

function vPlan(){
  return '<h2>Plan and Targets</h2><p class="lede">A ledger records what has happened, so it <u>cannot confirm a forecast</u>. This tab therefore does two things. It measures the FY27 targets against what Zoho Books has actually booked, and it keeps the <b>plan figures that only management can set</b>. Actuals are from Zoho Books and from the MIS order list.</p>'+
  '<div class="stats" style="grid-template-columns:repeat(4,1fr)"><div><strong>₹{{rev_fy27_21oct}} Cr</strong><span>revenue booked, 1 April to 21 October</span></div><div><strong>204 of 365</strong><span>days of FY27 gone (56%)</span></div><div><strong>₹66.8 Cr</strong><span>average revenue a month so far</span></div><div><strong>₹{{ob_to_bill}} Cr</strong><span>still to bill on the MIS order list</span></div></div>'+
  '<div class="sec"><h2>FY27 revenue against the targets in use</h2><div class="box tw"><table><tr><th>Target ₹ Cr</th><th>Where it comes from</th><th>Booked to 21 Oct</th><th>Done</th><th>Still to book</th><th>Needed a month, rest of year</th><th>Beyond the ₹{{ob_to_bill}} Cr still to bill</th></tr><tr><td>800</td><td>Low end of the EPC revenue guidance (MIS dashboard)</td><td>{{rev_fy27_21oct}}</td><td>56%</td><td>352.00</td><td>66.5</td><td>covered by the list</td></tr><tr><td>1,000</td><td>Top of the EPC guidance (MIS) and the banker deck figure</td><td>{{rev_fy27_21oct}}</td><td>45%</td><td>552.00</td><td>104.4</td><td>17.42</td></tr><tr><td>1,200</td><td>Revenue target on the MIS dashboard</td><td>{{rev_fy27_21oct}}</td><td>37%</td><td>752.00</td><td>142.2</td><td>217.42</td></tr><tr><td>1,500</td><td>Financials slide of the deck (1,495 in the staircase)</td><td>{{rev_fy27_21oct}}</td><td>30%</td><td>1,052.00</td><td>198.9</td><td>517.42</td></tr></table></div><p style="color:var(--muted);margin-top:8px">There are <b>five FY27 targets</b> in circulation, so the table shows each one against the same ledger figure. The last column assumes every rupee still to bill on the MIS list is billed this year, and is my arithmetic: a target above <b>₹982.58 Cr</b> needs orders that are not on the list yet. About 5.3 months remain after 21 October. Zoho profit to date is ₹{{profit_fy27}} Cr, but it is before depreciation and income tax, so progress against the PAT target above ₹120 Cr <u>cannot be measured like for like</u> until year end entries are booked.</p><div class="note"><b>H1 FY27 in the books:</b> revenue ₹{{rev_h1_fy27}} Cr, gross profit ₹105.39 Cr and EBITDA ₹88.98 Cr (22.9%), worked out the same way as FY26. No depreciation or income tax is booked yet. Q1 was ₹207.34 Cr of revenue and EBITDA ₹40.12 Cr (19.3%). Unaudited.</div></div>'+
  '<div class="sec"><h2>Order book</h2><div class="stats" style="grid-template-columns:repeat(4,1fr)"><div><strong>38</strong><span>projects on the MIS list</span></div><div><strong>₹{{ob_price}} Cr</strong><span>total project price</span></div><div><strong>₹{{ob_open_fy27}} Cr</strong><span>opening FY27 position</span></div><div><strong>₹{{ob_to_bill}} Cr</strong><span>still to bill</span></div></div><div style="height:14px"></div><div class="box tw"><table><tr><th>Figure</th><th>Source</th><th>What it is</th></tr><tr><td>₹{{ob_open_fy27}} Cr</td><td>MIS dashboard</td><td>Price of the 38 projects (₹{{ob_price}} Cr) less FY26 billing (₹{{ob_billed_fy26}} Cr). This is the opening FY27 order book.</td></tr><tr><td>₹{{ob_billed}} Cr</td><td>MIS dashboard</td><td>Billed to date: ₹{{ob_billed_fy26}} Cr in FY26 and ₹{{ob_billed_fy27}} Cr in FY27.</td></tr><tr><td>₹{{ob_to_bill}} Cr</td><td>MIS dashboard</td><td>Still to bill: price of the 38 projects less billing to date.</td></tr><tr><td>₹{{custadv_21oct}} Cr</td><td>Zoho Books</td><td>Customer advances received and not yet billed against.</td></tr></table></div><p style="color:var(--muted);margin-top:8px">Zoho Books cannot hold the order book. Its sales orders are billing documents that close when invoiced, so <b>the MIS order list is the source</b>. The deck prints <b>₹1,000 Cr</b> as the order book, and its build-up is not in the files. Agree <u>one definition (executable, signed or pending) and one as-of date</u>, and use that single number everywhere. See the Order Book tab for every project.</p></div>'+
  '<div class="sec"><h2>Operation and maintenance income</h2><div class="box tw"><table><tr><th>₹ Cr</th><th>FY26</th><th>FY27</th><th>FY28</th><th>FY29</th><th>FY30</th><th>FY31</th></tr><tr><td>Zoho Books, actual</td><td>3.81</td><td>0.92 to 21 Oct</td><td></td><td></td><td></td><td></td></tr><tr><td>Group model, total O&amp;M revenue</td><td></td><td>4.0</td><td>9.2</td><td>18.4</td><td>28.7</td><td>39.0</td></tr><tr><td>of which future park plot sales</td><td></td><td>0</td><td>0</td><td>5.0</td><td>13.5</td><td>23.1</td></tr></table></div><p style="color:var(--muted);margin-top:8px">Twelve commissioned projects now carry actual dates (Borosil in February 2026, the rest between June and August 2026). O&amp;M billing starts one year after commissioning, so <b>eleven of them first bill in FY28</b>. From FY29 most of the growth depends on park plots still to be sold, so present it as <u>a plan, not as contracted income</u>.</p></div>'+
  '<div class="sec"><h2>Projections in the documents</h2><p style="color:var(--muted)">For reference, FY26 in Zoho Books: revenue ₹{{rev_fy26}} Cr, EBITDA margin 18.4% and profit after tax ₹{{pat_fy26}} Cr (11.8%). The deck and the Group financial model are two management plans, so no ledger can choose between them.</p><div class="box tw"><table><tr><th>₹ Cr</th><th>FY27</th><th>FY28</th><th>FY29</th><th>FY30</th><th>FY31</th></tr><tr><td>Revenue, deck slide 22</td><td>1,000</td><td>1,313</td><td>1,682</td><td>2,080</td><td>2,482</td></tr><tr><td>Revenue, Group model (consolidated)</td><td>736</td><td>1,762</td><td>1,910</td><td>2,228</td><td>2,399</td></tr><tr><td>EBITDA margin, deck</td><td>20% to 23% across the period</td><td></td><td></td><td></td><td></td></tr><tr><td>EBITDA margin, model</td><td>20.6%</td><td>12.0%</td><td>10.1%</td><td>9.9%</td><td>8.9%</td></tr><tr><td>PAT, deck</td><td>₹150 Cr to ₹400 Cr, FY27 to FY31</td><td></td><td></td><td></td><td></td></tr><tr><td>PAT, model</td><td>91.7</td><td>93.5</td><td>86.6</td><td>108.1</td><td>105.1</td></tr></table></div><p style="color:var(--muted);margin-top:8px">The deck staircase is labelled a model draft, but the Group model does not produce it. Deck CAGR for FY27 to FY31 is <b>25.5%</b>, the model gives <b>about 34%</b>, and almost all of the model growth is RPE Technologies BESS container sales from FY28 (<b>₹1,062 Cr</b>, about 4.5% EBITDA margin). Solar EPC and park sales in the model fall from ₹729 Cr in FY27 to ₹658 Cr in FY28 and ₹469 Cr by FY31. <u>Either align the deck to the model or update the model</u> to the plan you want to present.</p></div>'+
  '<div class="sec"><h2>What only management can settle</h2><p style="color:var(--muted)">These are facts, claims and decisions that are not in the ledger. Where Zoho Books has a related figure it is given in the item.</p><div class="box"><div class="chk"><label><b>MW delivered.</b><small>The deck says <b>2,000+ MW</b> delivered. The Ground Mounted tracker Summary tab adds up to <b>528.9 MW</b>, and its project rows add up to about 668 MW. The gap is the 2017-18 line: the Summary hardcodes 54.9 MW, while the detail rows total 194.9 MW because they include the two 70 MW Raising Sun Bhadla projects. Earlier research showed 1,412 MWp executed. Write down exactly what the 2,000+ counts (ground mount, rooftop, parks, grid connectivity) and <u>tie it to a list</u>.</small></label></div><div class="chk"><label><b>Promoter holding.</b><small>Use the 31 March 2026 holding of {{prom_pct}}% (Rahul Gupta {{rahul_pct}}%, Nidhi Gupta {{nidhi_pct}}%) in every document and show its as-of date.</small></label></div><div class="chk"><label><b>JECRC Phase 2 (LE-209).</b><small>The Ground Mounted tracker lists it as commissioned on 31 March 2025. The model Order Book lists it as under execution with 90% of revenue in FY27. Confirm which is right. Its date was not applied to the model.</small></label></div><div class="chk"><label><b>Generation and plants under O&amp;M.</b><small>The tracker Generation tab is filled only for 2012-13 and 2013-14. Bankers may ask for plants under O&amp;M and units generated by year. Zoho shows generation income of only ₹0.60 Cr in FY26.</small></label></div><div class="chk"><label><b>Park revenue potential.</b><small>One banker deck shows ₹4,743 Cr, another ₹2,853 Cr. Fix the basis (MWp, price per MWp, which parks) before it is shown.</small></label></div><div class="chk"><label><b>Land: acreage and ownership.</b><small>The August banker deck says RPEL owns <b>2,334 acres</b> across 16 parks ({{land_mwp}} MWp) and values the land bank at ₹4,743 Cr. The Lumara pitch of 8 August says <b>4,200 acres</b> and describes the land as leased. Operating parks alone are 1,223.8 acres. The DRHP properties and risk chapters need <u>the exact tenure of each park</u> (owned, leased, sub-leased) with documents, and a lease from a promoter entity is also a related party item. The balance sheet carries land of ₹1.49 Cr.</small></label></div><div class="chk"><label><b>Wind projects.</b><small>The August banker deck lists <b>Ramgarh (600 MW) and Sanchore (300 MW)</b> wind farms as FY28 construction candidates, with land acquired and approvals obtained. The Lumara pitch had wind removed and the October decks do not mention it. If wind is in the plan it needs a DRHP object, a risk factor and a list of approvals. If not, drop it from the August deck.</small></label></div><div class="chk"><label><b>O&amp;M book size.</b><small>The August banker deck says O&amp;M covers <b>142 MWp</b> across 75 plus clients on 25-year contracts. The commissioning-date workbook of early October lists 141 plants totalling <b>283.33 MW AC</b> across five parks. The counts are close but the MW are not, and they may count different things (plants under contract against plants commissioned). Write down which one the O&amp;M revenue is built on.</small></label></div><div class="chk"><label><b>UK order book.</b><small>The August banker deck shows a UK order book of <b>₹179 Cr</b> at Arin Power. It is not in the MIS order list of 38 Indian projects. It could explain part of the gap between ₹1,000 Cr on the deck and the MIS figures, but that is a lead to test, not a finding. Arin is 68% owned and has an open dispute (see Business Facts).</small></label></div><div class="chk"><label><b>DGGI service tax.</b><small>₹{{cl_servtax}} Cr in the audited accounts. Confirm the status of the CESTAT appeal with the tax consultant before the legal slide is final.</small></label></div><div class="chk"><label><b>Margin and annuity claims.</b><small>Unit economics work out to about 24% gross margin on one basis and 32% on another, against a 40% plus claim. The ledger gross margin for FY26 is 24.4%. The annuity of ₹5 lakh per MWp per year needs about 800 to 1,000 MWp to reach ₹40 to 50 Cr by FY30. Confirm both before use.</small></label></div><div class="chk"><label><b>RPE Technologies factory: cost, area and funding.</b><small>Deck slide 19 says about <b>₹90 Cr</b> (machinery about ₹65 Cr) funded from own funds with an Axis loan applied for. The techno-economic model and credit deck say <b>₹{{plant_cost}} Cr</b> with a ₹{{plant_loan}} Cr term loan, and the draft use of proceeds shows <b>₹150 Cr</b> for the factory. Built-up area is 5,280 sq m in the report and 8,700 in the credit deck. <u>Fix one cost, one funding plan and one area.</u> Axis sanction is not recorded yet. In Zoho Books the factory entity has so far received a ₹10.60 Cr loan from RPEL and booked ₹0.14 Cr of fixed assets, ₹3.19 Cr of inventory and a loss of ₹0.55 Cr, so the factory itself is not yet on its books.</small></label></div><div class="chk"><label><b>Timeline.</b><small>The deck says DRHP in mid 2027 on audited FY27. The Roadmap tab assumes the September 2026 half year as stub and filing around February to March 2027.</small></label></div><div class="chk"><label><b>PFC repayment terms.</b><small>The Surpura DPR assumes a 12-month moratorium and 108 instalments, about 10 years in all. The credit deck shows a 6-month moratorium and 12-year repayment, and the investor BESS model was corrected from 10 years to the sanctioned terms. Take the terms from the sanction letters and keep the DPR only as history.</small></label></div><div class="chk"><label><b>Bank papers.</b><small>As of 9 October the existing IOB limit is <b>₹75 Cr</b> (₹50 Cr fund based plus ₹25 Cr non-fund based) per the sanction note. The enhancement request is dated 26 August 2026 in one note and June in the consent letter. The CMA still says Sole Banking. FY27 turnover is ₹850 Cr in the CMA and ₹1,000 Cr plus in the IOB letter. CMA depreciation for FY27 to FY30 is ₹1.25 to 1.40 Cr a year against ₹{{dep_fy26}} Cr booked for FY26, which flatters projected PAT. The ledger shows the IOB cash credit drawn at ₹{{iobcc_21oct}} Cr on 21 October. <u>Fix these before the CMA is enclosed with any letter.</u></small></label></div><div class="chk"><label><b>Net worth definitions.</b><small>The ledger net worth at 31 March 2026 is ₹{{nw_mar26}} Cr (paid-in capital and premium ₹51.79 Cr plus reserves ₹98.96 Cr). Name the net worth definition used in each document, and check the net worth certificate issued for the JdVVNL reply against it.</small></label></div><div class="chk"><label><b>Documents that carry provisional FY26 figures.</b><small>The 9 October promoter profile, the 1 July team message, the 8 August Lumara pitch, the 16 August banker deck and the MIS dashboard ratios carry <b>provisional FY26 figures</b>. The books give PBT ₹{{pbt_fy26}} Cr, EBITDA ₹{{ebitda_fy26}} Cr, net worth ₹{{nw_mar26}} Cr, gearing 0.20x and a PAT margin of 11.8%. List what has gone outside the company and <u>send corrected versions before the DRHP</u>.</small></label></div><div class="chk"><label><b>Valuation inputs.</b><small>The August banker deck path to ₹10,000 Cr uses FY28E core revenue of ₹1,280 to 1,480 Cr at a 15% PAT margin. At the ledger margin of 11.8% PAT is about ₹151 to 175 Cr, and 15 to 20 times gives <b>about ₹2,260 to 3,490 Cr</b> instead of ₹2,880 to 4,440 Cr, so the IPP gap is <b>about ₹6,500 to 7,750 Cr</b> instead of ₹5,600 to 7,100 Cr. This is my arithmetic from the deck figures, not from a model.</small></label></div></div></div>';
}

function vPrep(){
  return '<h2>Meeting Prep</h2><p class="lede">For the investor and merchant banker (BRLM) meetings. Know these cold, and answer the rest by saying what you will check and when.</p>'+
  '<div class="sec"><h2>Numbers to know</h2><div class="box tw"><table><tr><th>Item</th><th>Figure</th><th>Basis</th></tr>'+
  '<tr><td>FY26 revenue</td><td>₹{{rev_fy26}} Cr standalone, ₹400.1 Cr consolidated</td><td>Zoho Books for standalone, annual report for consolidated</td></tr>'+
  '<tr><td>FY26 PAT</td><td>₹{{pat_fy26}} Cr standalone, ₹46.5 Cr consolidated</td><td>Zoho Books for standalone, annual report for consolidated</td></tr>'+
  '<tr><td>FY26 EBITDA and PBT</td><td>₹{{ebitda_fy26}} Cr (18.4%), PBT ₹{{pbt_fy26}} Cr</td><td>Worked out from Zoho Books</td></tr>'+
  '<tr><td>Net worth</td><td>₹{{nw_mar26}} Cr at 31 Mar 2026, ₹262.80 Cr on 21 Oct</td><td>Zoho Books, the October figure is before FY27 depreciation and tax</td></tr>'+
  '<tr><td>Borrowings</td><td>₹30.20 Cr at 31 Mar 2026 (0.20x of net worth), ₹{{borrow_21oct}} Cr on 21 Oct</td><td>Zoho Books</td></tr>'+
  '<tr><td>FY27 revenue</td><td>₹{{rev_fy27_21oct}} Cr to 21 Oct, ₹{{rev_h1_fy27}} Cr for April to September</td><td>Zoho Books, unaudited</td></tr>'+
  '<tr><td>Rating</td><td>CRISIL BBB / Stable, upgraded from BBB- / Stable</td><td>Rating letter, date to confirm</td></tr>'+
  '<tr><td>Bank lines</td><td>IOB ₹75 Cr sanctioned (₹150 Cr requested), Kotak ₹27 Cr, PFC term loans ₹{{pfc_total}} Cr in the BESS SPVs</td><td>Sanction letters, see Business Facts</td></tr>'+
  '<tr><td>Promoter holding</td><td>{{prom_pct}}% at 31 Mar 2026</td><td>Shareholding register, 31 March 2026</td></tr>'+
  '<tr><td>Last private round</td><td>₹{{price_oct25}} per share on 30 Oct 2025, ₹340 on 11 Jul 2024</td><td>Disclosed in the DRHP for 18 months</td></tr>'+
  '<tr><td>Order book</td><td>₹{{ob_open_fy27}} Cr opening FY27 and ₹{{ob_to_bill}} Cr still to bill (21 Oct), the deck prints ₹1,000 Cr</td><td>MIS dashboard, see Plan and Targets</td></tr>'+
  '<tr><td>O&amp;M revenue</td><td>₹3.81 Cr FY26, plan ₹4.0 Cr FY27 and ₹9.2 Cr FY28</td><td>Zoho Books and Group model</td></tr>'+
  '</table></div></div>'+
  '<div class="sec"><h2>How valuation will be discussed</h2><div class="box">'+
  '<details><summary>Multiples on peers</summary><p style="margin-top:8px">P/E on forward earnings is the first lens. EV/EBITDA suits RPEL because debt is low. EV to order book and EV to sales are used for EPC. Bankers choose the listed peer set, so ask for their list and the logic. Pull live multiples before the meeting, because I have not.</p></details>'+
  '<details><summary>Sum of the parts</summary><p style="margin-top:8px">RPEL has different businesses: EPC and park sales, O&amp;M as recurring income, BESS and transformer manufacturing, and owned assets. Each can take its own multiple or a DCF. Use it to argue that a pure EPC multiple undervalues the O&amp;M and manufacturing mix, but only once the model supports the mix.</p></details>'+
  '<details><summary>The ₹10,000 Cr question from the August deck</summary><p style="margin-top:8px">The August banker deck frames an illustrative path to ₹10,000 Cr by FY28. The core business at 15 to 20 times PAT gives <b>₹2,880 to 4,440 Cr</b>, and the balance of <b>₹5,600 to 7,100 Cr</b> is meant to come from an IPP arm of 400 to 475 MW (25 to 30% of the {{land_mwp}} MWp land bank) funded by about ₹1,215 Cr of debt capacity. The deck asks bankers how much should convert to IPP, how fast, how to fund it and what it does to valuation. Expect three replies: an EPC multiple caps the value however large the revenue, IPP value needs assets on the balance sheet that the ₹400 Cr issue does not fund, and the <b>15% margin is above the 11.8%</b> in the books (see Plan and Targets). <u>Treat ₹10,000 Cr as the deck question, not as a price expectation to quote to an IPO banker.</u></p></details>'+
  '<details><summary>DCF</summary><p style="margin-top:8px">FY27 to FY31 projections from the Group model. The discount rate, terminal growth and working capital assumptions get challenged first. Align the deck and the model before showing any DCF.</p></details>'+
  '<details><summary>Worked example: when the OFS becomes compulsory</summary><p style="margin-top:8px">From the August working with the draft projections file. Promoters hold about 78%, fresh issue fixed at ₹400 Cr. At 20 times FY27 PAT of ₹224 Cr the post-issue market cap is about ₹4,885 Cr. Above ₹4,000 Cr the minimum public offer is 10% of market cap, which is <b>₹488.5 Cr</b>. The fresh issue falls <b>₹88.5 Cr short</b>, so an offer for sale of at least that is needed. One caution: <u>the ₹224 Cr FY27 PAT is not backed by the Group model</u>. Base the DRHP-facing valuation on audited FY26 (PAT ₹{{pat_fy26}} Cr in the books) or near-term numbers, and keep FY28 to the growth story.</p></details>'+
  '<details><summary>IPO discount</summary><p style="margin-top:8px">Issues are usually priced at a discount to listed peers so there is room on listing. Ask each banker how much they expect and why. The step from ₹340 to ₹{{price_oct25}} in the last two private rounds will be examined in the price band discussion.</p></details>'+
  '</div></div>'+
  '<div class="sec"><h2>What investors will ask</h2><div class="box">'+
  '<div class="chk"><label><b>Customer concentration.</b><small>Top 5 and top 10 customers as a share of revenue for 3 years. The deck has no concentration line, so have the numbers ready. Zoho shows Wonder Cement at <b>₹147.03 Cr</b> in FY26, <b>about 36% of revenue</b>, and about 37% of FY27 billing to 21 October (₹165.3 Cr of ₹446.7 Cr), so expect this question.</small></label></div>'+
  '<div class="chk"><label><b>Working capital and receivables.</b><small>In Zoho Books ₹18.91 Cr of the ₹45.89 Cr of open invoices at 31 March 2026 were more than 45 days past due. Have a collection plan and a provisioning view.</small></label></div>'+
  '<div class="chk"><label><b>Order book quality.</b><small>What is executable, by when, and at what margin. Show EPC and O&amp;M separately.</small></label></div>'+
  '<div class="chk"><label><b>The growth plan.</b><small>Why revenue reaches the staircase figures and why margin stays at 20% to 23% while manufacturing grows. See the Plan and Targets tab.</small></label></div>'+
  '<div class="chk"><label><b>Use of proceeds.</b><small>Fresh issue vs OFS split, and what the money funds. A pure OFS reads weakly.</small></label></div>'+
  '<div class="chk"><label><b>Related parties and contingent liabilities.</b><small>Soltown Infra, Cyrun Infra Projects LLP, the factory land leased from a promoter entity, guarantees and the service tax demand. Have the status of each.</small></label></div>'+
  '<div class="chk"><label><b>The BESS plan.</b><small>Whether the two BESS projects stay in the issuer, where the VGF and the PFC waiver requests stand, and the CATL price still under negotiation. If a portfolio sale is under discussion, expect disclosure questions.</small></label></div>'+
  
  '</div></div>'+
  '<div class="sec"><h2>Accounting and audit points to prepare</h2><div class="box">'+
  '<div class="chk"><label><b>Accounting framework.</b><small>The statements are on Indian GAAP. The DRHP needs Ind AS restated numbers. EPC revenue is recognised on contract milestones today, so expect adjustments.</small></label></div>'+
  '<div class="chk"><label><b>Revenue mix.</b><small>EPC supply, services, development and rooftop are <b>₹395.92 Cr</b> of FY26 revenue in the books (<b>98.1%</b>). O&amp;M was ₹3.81 Cr, rent ₹1.01 Cr and generation ₹0.60 Cr. <u>Position O&amp;M as growing annuity income, not a current earnings driver.</u> The Group model has O&amp;M at ₹4.0 Cr in FY27 and ₹9.2 Cr in FY28, because each new plant gets one free O&amp;M year first.</small></label></div>'+
  '<div class="chk"><label><b>Receivables.</b><small>Zoho Books shows trade receivables of <b>₹{{recv_mar26}} Cr</b> at 31 March 2026, net of unapplied customer credits, and <b>₹120.47 Cr</b> at 21 October. Open invoices at 31 March were ₹45.89 Cr, with ₹18.91 Cr more than 45 days past the due date. <u>Prepare a collection plan and a provisioning view.</u></small></label></div>'+
  '<div class="chk"><label><b>Working capital.</b><small>Advances to suppliers rose from ₹{{advsup_mar26}} Cr at 31 March to <b>₹{{advsup_21oct}} Cr</b> on 21 October, inventories were ₹28.69 Cr and ₹26.30 Cr, and customer advances ₹{{custadv_mar26}} Cr and ₹{{custadv_21oct}} Cr. Borrowings rose from ₹30.20 Cr to ₹{{borrow_21oct}} Cr. In the audited consolidated cash flow, operating cash flow for FY26 was ₹29.0 Cr against PAT of ₹46.5 Cr.</small></label></div>'+
  '<div class="chk"><label><b>Related parties.</b><small>Zoho Books shows FY26 sales to Soltown Infra of ₹16.28 Cr (4.0% of revenue) and purchases from Cyrun Infra Projects LLP of ₹8.07 Cr before GST. Both are promoter-linked entities. Decide what to regularise before filing.</small></label></div>'+
  '<div class="chk"><label><b>Contingent liabilities.</b><small>Bank guarantees ₹33.9 Cr, service tax demand ₹9.7 Cr (CESTAT), and a claim of ₹10.1 Cr not acknowledged as debt. Have status notes ready for each.</small></label></div>'+
  '<div class="chk"><label><b>XBRL filings of the FY26 annual report.</b><small>The revised standalone and consolidated XBRL PDFs were checked against the audited Excel and the annual report. Standalone had <b>50 items</b> (40 errors, 10 to review) and consolidated <b>24</b>. They include the current year shareholding shown as last year, a wrong securities premium build-up, reversed signs, related party table errors, wrong bank names in the security note, and the subsidiaries flag marked No. <u>Confirm all are fixed before refiling</u>, since restated numbers must start from correct ones.</small></label></div>'+
  '<div class="chk"><label><b>New cost lines.</b><small>Brokerage and commission of ₹4.07 Cr appeared in FY26 (no such line in FY25). Bankers will ask what it relates to.</small></label></div>'+
  '<div class="chk"><label><b>Subsidiaries.</b><small>Five wholly owned subsidiaries, all loss-making or early stage apart from the foundation. Loans from RPEL to the three subsidiaries in Zoho Books stood at <b>₹49.36 Cr</b> on 21 October (Surpura SPV ₹15.27 Cr, Heerapura SPV ₹23.49 Cr, RPE Technologies ₹10.60 Cr), on top of ₹20.59 Cr of equity and ₹19.77 Cr of debentures. The audited note showed ₹4.5 Cr of loans at 31 March 2026. <u>Support to subsidiaries is a related party item for the DRHP.</u></small></label></div>'+
  '</div></div>'+
  '<div class="sec"><h2>Pricing context</h2><div class="box"><p>The last private placement was 2,89,000 shares at ₹{{price_oct25}} each on 30 October 2025, after 5,96,500 shares at ₹340 on 11 July 2024. There are 53.86 lakh shares in issue, so the October 2025 price implies <b>roughly ₹550 Cr</b> of equity value, or about 11 times FY26 EPS of ₹{{eps_fy26}}.</p><p style="margin:0">The DRHP must disclose issue prices in the previous 18 months, and bankers will use them to anchor the price band discussion. <u>Decide with them how to explain the step-up from ₹340 to ₹{{price_oct25}}.</u></p></div></div>'+
  '<div class="sec"><h2>Already in good shape</h2><div class="box">'+
  '<div class="chk"><label><b>Public limited company.</b><small>The CIN ends in PLC and the notes say the company converted from private. My earlier concern about this was wrong.</small></label></div>'+
  '<div class="chk"><label><b>Clean audit.</b><small>Unmodified opinion, no CARO qualifications, no auditor fraud reports, audit trail feature in the accounting software operated throughout the year.</small></label></div>'+
  '<div class="chk"><label><b>No defaults.</b><small>The auditor reports no default on borrowings and no wilful defaulter declaration.</small></label></div>'+
  '<div class="chk"><label><b>Governance in place.</b><small>Committees: Audit, CSR, Stakeholders Relationship, and Nomination and Remuneration. Statutory auditor R. Mohnot and Co LLP, cost auditor K G Goyal and Company, internal auditor Prasanna A Tilak, Company Secretary Mr. Babu Lal Sharma. Two independent directors.</small></label></div>'+
  '<div class="chk"><label><b>Promoter holding.</b><small>{{prom_pct}}% at 31 March 2026 (Rahul Gupta {{rahul_pct}}%, Nidhi Gupta {{nidhi_pct}}%). Only these two hold more than 5%.</small></label></div>'+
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

var RENDER = {overview:vOverview, week:vWeek, chk:vChk, drive:vDrive, live:vLive, internal:vInternal, drhpd:vDrhpData, roadmap:vRoadmap, elig:vElig, team:vTeam, docs:vDocs, drhp:vDrhp, peers:vPeers, order:vOrder, facts:vFacts, audit:vAudit, plan:vPlan, prep:vPrep, rules:vRules, notes:vNotes, gloss:vGloss, src:vSrc, figs:vFigs};

/* ---------- render + events ---------- */
function drawNav(){
  var h='<div class="brand">IPO Control Room<small>Rays Power Experts Ltd</small></div>';
  VIEWS.forEach(function(v){h+='<button data-v="'+v[0]+'"'+(v[0]===cur?' aria-current="true"':"")+(v[0]==="internal"?' class="quiet"':"")+'>'+v[1]+'</button>';});
  $("#nav").innerHTML=h;
}
function render(scroll){
  $("#main").innerHTML=fx(secApply(cur,RENDER[cur]()));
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
