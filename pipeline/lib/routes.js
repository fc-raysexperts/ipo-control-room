// Decides, from the folder path and file name, which "recipe" (list of things to look for) a file gets,
// and in which order files are processed. The first matching rule wins. Edit this table to change the routing.
//
// priority: lower number = processed earlier. Financial and debt papers first, bulky supporting papers last.
// test:     'path' = the folder path, 'name' = the file name, 'full' = path + '/' + name.

const R = (priority, recipe, re, test = 'full') => ({ priority, recipe, re, test });

export const ROUTES = [
  // --- Financial Indebtedness (most specific folders first) ---
  R(2, 'debt', /financial indebtedness\/(sanction|loan agreements|loan repayment|nocs|auditors)/i, 'path'),
  R(8, 'bank_statement', /financial indebtedness\/bank account statements/i, 'path'),
  R(2, 'debt', /financial indebtedness/i, 'path'),
  R(2, 'debt', /section-i: general information\/charge documents/i, 'path'),
  R(2, 'debt', /history and certain corporate affairs\/10\. documents relation to guarantees/i, 'path'),

  // --- Financial information ---
  R(1, 'financials', /financial information\//i, 'path'),
  R(1, 'financials', /section-i: general information\/annual report and balance sheets/i, 'path'),
  R(1, 'financials', /\b(balance sheet|audited|financial statements?|aoc-?4|audit report|notes to accounts)\b/i, 'name'),

  // --- Capital structure and corporate records ---
  R(3, 'corporate', /capital structure/i, 'path'),
  R(3, 'corporate', /section-i: general information\/(minutes of meeting|share holding pattern|change in directors|other eform documents|other companies)/i, 'path'),
  R(3, 'corporate', /history and certain corporate affairs/i, 'path'),
  R(3, 'corporate', /\b(moa|aoa|memorandum|articles of association|allotment|pas-?3|mgt-?14|resolution|minutes)\b/i, 'name'),

  // --- Litigation chapter: bulky supporting papers go last, notices and orders first ---
  R(8, 'bank_statement', /litigations?[^]*\/(bank statements?|bank transactions?)(\/|$)/i, 'path'),
  R(8, 'bank_statement', /^\s*\d*\.?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*[\s_.-]*\d{2,4}\b/i, 'name'),
  R(8, 'accounts_support', /\b(ledger|gstr|gst[ -]?r|challan|26as|form[ -]?16|trial balance|tds (return|certificate)|invoice|purchase register|sales register)\b/i, 'name'),
  R(4, 'litigation', /outstanding litigations/i, 'path'),

  // --- Approvals, business, people ---
  R(5, 'approvals', /government and other approvals/i, 'path'),
  R(5, 'approvals', /our business\/(certifications|intellectual property)/i, 'path'),
  R(6, 'property', /our business\/property documents/i, 'path'),
  R(6, 'insurance', /our business\/insurance/i, 'path'),
  R(6, 'business', /our business/i, 'path'),
  R(7, 'people', /our (management|promoter and promoter group|group companies)/i, 'path'),

  // --- Name-based fallbacks, then the rest of Section-I (incorporation, ROC forms, resolutions) ---
  R(5, 'insurance', /\b(insurance|policy schedule)\b/i, 'name'),
  R(2, 'debt', /\b(sanction|loan agreement|facility letter|hypothecation|guarantee|creation or modification of charge|chg-?\d)\b/i, 'name'),
  R(5, 'approvals', /\b(licen[cs]e|registration|certificate of|gst certificate|udyam|trade mark|trademark)\b/i, 'name'),
  R(3, 'corporate', /section-i: general information/i, 'path'),
  R(4, 'litigation', /\b(notice|order|petition|appeal|judg(e)?ment|award|arbitration|summons?|show cause)\b/i, 'name'),
];

export function route(path = '', name = '') {
  const full = `${path}/${name}`;
  for (const r of ROUTES) {
    const subject = r.test === 'path' ? path : r.test === 'name' ? name : full;
    if (r.re.test(subject)) return { recipe: r.recipe, priority: r.priority };
  }
  return { recipe: 'general', priority: 9 };
}
