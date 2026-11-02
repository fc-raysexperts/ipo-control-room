// Checks every answer from Gemini before it is allowed near the database.
// Nothing here uses AI. An answer is accepted only if it has the right shape, uses allowed ids, has a sensible unit,
// and its quote can be found in the document itself (when the document has a text layer).
import { METRICS, RECORD_TYPES, DOC_TYPES, UNITS, NOTE_TOPICS } from './recipes.js';
import { sha1 } from './util.js';

const TO_CRORE = { INR: 1e-7, INR_thousand: 1e-4, INR_lakh: 1e-2, INR_million: 0.1, INR_crore: 1 };
// The units a figure may be given in. "Hundreds" (statements headed "Amount in hundreds") is only ever a unit the model
// declares: it is NOT one of the other writings tried when a figure is looked for in its quote (TO_CRORE), because that would
// make a figure 100 times too big match a quote about 100 times less - exactly the error the check exists to catch.
export const UNIT_FACTOR = { ...TO_CRORE, INR_hundred: 1e-5 };
const MONTHS = { jan: 1, feb: 2, mar: 3, apr: 4, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, sept: 9, oct: 10, nov: 11, dec: 12 };

// ---------- text matching ----------
export function norm(s) {
  return String(s || '').normalize('NFKC').toLowerCase().replace(/(\d)(st|nd|rd|th)\b/g, '$1').replace(/[^\p{L}\p{N}]+/gu, ' ').trim();
}
// One piece of a quote against the normalised page text: the exact words, or (for four words or more) 80% of its word triples.
function pieceFound(normText, q) {
  if (normText.includes(q)) return true;
  const w = q.split(' ');
  if (w.length < 4) return false;
  // The loose match is for words only. A number of the quote that is not on the page as a whole number means a different number
  // (one digit misread is exactly what the check is there to catch), however many of the other words are right.
  const padded = ` ${normText} `;
  for (const t of w) if (/^\d+$/.test(t) && !padded.includes(` ${t} `)) return false;
  let hit = 0, total = 0;
  for (let i = 0; i + 2 < w.length; i++) {
    total++;
    if (normText.includes(`${w[i]} ${w[i + 1]} ${w[i + 2]}`)) hit++;
  }
  return total > 0 && hit / total >= 0.8;
}
export function quoteFound(normText, quote) {
  const q = norm(quote);
  if (!normText) return false;
  if (q.length >= 8 && pieceFound(normText, q)) return true;
  // Gemini sometimes shortens a quote with "..." or an ellipsis character in the middle. Every piece must then be on the page,
  // in the same order, and at least one piece must be long enough to mean something.
  if (/\.{3,}|\u2026/.test(String(quote || ''))) {
    const parts = String(quote).split(/\.{3,}|\u2026/).map(norm).filter((x) => x.length >= 4);
    if (parts.length >= 2 && parts.some((x) => x.length >= 8)) {
      let from = 0;
      for (const part of parts) {
        const at = normText.indexOf(part, from);
        if (at >= 0) from = at + part.length;
        else if (normText.includes(part) || !(part.length >= 8 && pieceFound(normText, part))) return false; // out of order, or not there
      }
      return true;
    }
  }
  return false;
}

// ---- two more ways a quote can be found on a page (version 1.2.4) ----
// A page, prepared once: the plain text, the text in normal form, and (only when needed) its numbers and words.
export function pageIndex(raw) {
  return { raw: String(raw || ''), n: norm(raw), nums: null, tok: null };
}
// A quote that is only a number ("9529109", "45000000"): Excel cells and table cells. It is found if the page holds the same
// number, however it is written there (4,50,00,000 or 4,500,000 or 45000000.00). At least four digits, so "10" never counts.
export function numericQuoteFound(idx, quote) {
  const q = String(quote == null ? '' : quote).replace(/₹|\brs\b\.?|\binr\b|\/-|%/gi, ' ').trim();
  if (!q || /[^\d.,\s()\-]/.test(q)) return false;
  const want = numberTokens(q.replace(/[()\-]/g, ' ')).filter((n) => n > 0);
  if (!want.length || want.length > 3) return false;
  const digits = (q.match(/\d/g) || []).length;
  if (digits < 4) return false;
  return want.every((n) => pageNums(idx).has(n));
}
// The numbers of a page (a grouped number is one number), also their whole-number forms. Made once per page.
function pageNums(idx) {
  if (!idx.nums) {
    idx.nums = new Set();
    for (const n of numberTokens(idx.raw)) { idx.nums.add(n); if (!Number.isInteger(n)) { idx.nums.add(Math.trunc(n)); idx.nums.add(Math.round(n)); } }
  }
  return idx.nums;
}
// A table row put together by Gemini ("RAHUL GUPTA | 02585172 | Director | 3150000"): the page text often lists the cells in
// another order or with other cells in between. It is found if every word and number of the quote is on the page, close together
// (inside a stretch of about three times the quote's length). A sentence that was only paraphrased never gets in this way:
// this is used for figures only, and only for quotes with at least four different words/numbers, two of them numbers.
const STOP = new Set(['the', 'and', 'for', 'are', 'was', 'has', 'with', 'from', 'that', 'this', 'not', 'rs', 'inr']);
function tableShape(quote) {
  const q = [...new Set(norm(quote).split(' ').filter(Boolean))];
  if (q.length < 4 || q.length > 40) return null;
  const numeric = q.filter((t) => /^\d+$/.test(t));
  if (numeric.length < 2 || !q.some((t) => t.length >= 4 && !STOP.has(t))) return null;
  if (!numeric.some((t) => t.length >= 3)) return null;
  return q;
}
// Could the extra checks of version 1.2.4 change the outcome for this quote? (used to pick the files to read again)
export function couldBeRelaxed(quote) {
  const q = String(quote == null ? '' : quote).replace(/₹|\brs\b\.?|\binr\b|\/-|%/gi, ' ').trim();
  if (q && !/[^\d.,\s()\-]/.test(q) && (q.match(/\d/g) || []).length >= 4) return true;
  return tableShape(quote) !== null;
}
export function tableQuoteFound(idx, quote) {
  const q = tableShape(quote);
  if (!q) return false;
  // the pieces of a grouped number are not numbers of their own ("201" at the end of 17,02,45,201 is not a 201): every number of the
  // quote, as a whole, must be a number of the page
  if (!quoteNumbers(quote).every((n) => pageNums(idx).has(n))) return false;
  if (!idx.tok) {
    const words = idx.n ? idx.n.split(' ') : [];
    const pos = new Map();
    words.forEach((w, i) => { const a = pos.get(w); if (a) a.push(i); else pos.set(w, [i]); });
    idx.tok = { words, pos };
  }
  const { pos } = idx.tok;
  if (!q.every((t) => pos.has(t))) return false;
  const span = 3 * q.length + 12;
  const rare = q.reduce((a, b) => (pos.get(b).length < pos.get(a).length ? b : a));
  for (const at of pos.get(rare)) {
    let all = true;
    for (const t of q) {
      const arr = pos.get(t);
      // is there an occurrence within `span` words of `at`?
      let lo = 0, hi = arr.length - 1, found = false;
      while (lo <= hi) {
        const mid = (lo + hi) >> 1;
        if (arr[mid] < at - span) lo = mid + 1; else if (arr[mid] > at + span) hi = mid - 1; else { found = true; break; }
      }
      if (!found) { all = false; break; }
    }
    if (all) return true;
  }
  return false;
}
// ---- version 1.2.9: table rows with unit tags, and pages whose "text layer" is junk ----
// XBRL statements printed as PDF put a unit tag between the label and every number: "Par value per share [INR/shares] 10 [INR/shares] 10",
// "Percentage of shareholding in company 70.00% 70.00% 30.00% 30.00%". The quote usually drops the tags and names one of the columns.
// It is found when its label words stand one after the other in the page text (tags in square brackets do not count) and every number
// of the quote is one of the cells of that row, i.e. among the numbers that follow the label before the next label begins.
let ROW_TOK = null; // built on first use (GROUPED is defined further down)
const ROW_UNITS = new Set(['inr', 'rs', 'rupees', 'rupee', 'crore', 'crores', 'lakh', 'lakhs', 'pure', 'shares', 'share', 'percent', 'usd', 'aed']);
function rowTokens(text) {
  const out = [];
  ROW_TOK ||= new RegExp(`${GROUPED.source}|\\d+(?:\\.\\d+)?|[\\p{L}][\\p{L}\\p{N}]*`, 'gu');
  for (const m of String(text == null ? '' : text).normalize('NFKC').replace(/\[[^\]\n]{1,24}\]/g, ' ').matchAll(ROW_TOK)) {
    out.push(/^\d/.test(m[0]) ? { n: parseFloat(m[0].replace(/,/g, '')) } : { w: m[0].toLowerCase() });
  }
  return out;
}
function rowPiece(page, piece) {
  const q = rowTokens(piece);
  const lead = q.findIndex((t) => t.n !== undefined);
  if (lead < 2) return false;
  let label = q.slice(0, lead).map((t) => t.w).filter(Boolean);
  while (label.length && /^[ivx]{1,4}$/.test(label[0])) label.shift(); // "(i)", "(ii)" in front of a label
  if (label.length < 2 || label.join('').length < 10) return false;
  const want = q.slice(lead);
  if (want.length > 6 || want.some((t) => t.w !== undefined && !ROW_UNITS.has(t.w))) return false; // words after the numbers: not a plain row
  const nums = want.filter((t) => t.n !== undefined).map((t) => t.n);
  const same = (a, b) => Math.abs(a - b) < 5e-7; // the same printed number (a figure of ten digits that differs in the last one is another number)
  const toks = page.toks;
  for (let i = 0; i + label.length <= toks.length; i++) {
    let ok = true;
    for (let j = 0; j < label.length; j++) if (toks[i + j].w !== label[j]) { ok = false; break; }
    if (!ok) continue;
    const cells = [];
    for (let k = i + label.length; k < toks.length && cells.length < 12; k++) {
      const t = toks[k];
      if (t.n !== undefined) cells.push(t.n);
      else if (!ROW_UNITS.has(t.w)) break; // the next label begins
    }
    if (nums.every((n) => cells.some((c) => same(c, n)))) return true;
  }
  return false;
}
export function rowQuoteFound(idx, quote) {
  if (!idx || !idx.raw) return false;
  const pieces = String(quote == null ? '' : quote).split(/\.{3,}|…/).map((x) => x.trim()).filter(Boolean);
  if (!pieces.length || pieces.length > 4) return false;
  if (!idx.row) idx.row = { toks: rowTokens(idx.raw) };
  return pieces.every((p) => rowPiece(idx.row, p));
}

// Some scanned papers carry a "text layer" made by a poor OCR program ("Signmul't:, Of Wilnc,s 1lis N"mc"). It is long enough to look
// like text, but a quote can never be found in it. Such a page is treated like a scan: it is read again by OCR. A page counts as junk
// when many of its characters are stray symbols, or when it has plenty of words and almost none of them is an ordinary English word.
const COMMON = new Set(('the of and to in for is are was were be been by on at as with from that this which shall may not or any all such under it its their ' +
  'company limited private shares share capital equity name address director directors rupees rs each total number date year page form no ' +
  'amount value fully paid issued authorised subscribed registered office india act article articles memorandum association agree take ' +
  'persons whose names sign signature witness occupation father son daughter wife age annual return financial statement balance sheet ' +
  'profit loss income tax notice order bank loan account interest rate per cent month months day days between dated hereby has have had will').split(/\s+/));
export function garbageLayer(raw) {
  const t = String(raw == null ? '' : raw).normalize('NFKC');
  const flat = t.replace(/\s+/g, '');
  if (flat.length < 40) return false;
  const stray = (flat.match(/[^\p{L}\p{N}.,()%/:;&'’"₹\-@#+*=<>?!\[\]]/gu) || []).length / flat.length;
  const words = (t.match(/\p{L}{2,}/gu) || []).map((w) => w.toLowerCase());
  const odd = (flat.match(/[|~^`{}\\_]/g) || []).length / flat.length;
  if (stray + odd > 0.06) return true;
  if (words.length >= 30) {
    const common = words.filter((w) => COMMON.has(w)).length / words.length;
    if (common < 0.05) return true;
  }
  return false;
}

export function quoteFoundOnPage(idx, quote, loose) {
  return foundPlain(idx, quote, loose) || (!!loose && rowQuoteFound(idx, quote));
}
// How was a quote found? 'text' (as printed, or by the older checks), 'row' (a table row with unit tags, version 1.2.9) or null.
export function foundVia(idx, quote) {
  if (foundPlain(idx, quote, true)) return 'text';
  return rowQuoteFound(idx, quote) ? 'row' : null;
}
function foundPlain(idx, quote, loose) {
  if (!idx || !idx.n) return false;
  const q = norm(quote);
  if (q.length >= 8 && idx.n.includes(q)) return true; // the quote as it stands
  // A quote that matched only loosely (most of its words, or the pieces around "...") still needs every one of its numbers to be a
  // number of the page: "25,10,67,201" is not on a page that says 25,10,67,200 just because "201" ends another number elsewhere.
  if (quoteFound(idx.n, quote) && quoteNumbers(quote).every((n) => pageNums(idx).has(n))) return true;
  return numericQuoteFound(idx, quote) || (!!loose && tableQuoteFound(idx, quote));
}

// ---- pages read by OCR (version 1.2.5) ----
// OCR slips now and then (a letter, a comma that turns into a point), so a quote from a scanned page is checked a little more
// loosely than one from a text layer, but never without evidence: every number in the quote must be on the page (digits only, so
// commas and points do not matter once the number has five digits or more), and most of the quote's words must be there too (a
// word with one wrong letter still counts). A quote whose words are all there but whose number is not, never passes.
const STRIP = /[^\d]/g;
function ocrPageData(idx) {
  if (idx.ocr) return idx.ocr;
  const nums = pageNums(idx);
  const skel = new Set((idx.raw.match(/\d(?:[\d,.]*\d)?/g) || []).map((m) => m.replace(STRIP, '')));
  const vocab = new Set(idx.n ? idx.n.split(' ') : []);
  const byLen = new Map();
  for (const w of vocab) { if (w.length < 5) continue; const a = byLen.get(w.length); if (a) a.push(w); else byLen.set(w.length, [w]); }
  idx.ocr = { nums, skel, vocab, byLen, squash: idx.n.replace(/ /g, '') };
  return idx.ocr;
}
function within(a, b, k) { // is the edit distance of two short words at most k?
  if (Math.abs(a.length - b.length) > k) return false;
  let prev = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const cur = [i];
    let best = i;
    for (let j = 1; j <= b.length; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
      if (cur[j] < best) best = cur[j];
    }
    if (best > k) return false;
    prev = cur;
  }
  return prev[b.length] <= k;
}
function wordOnPage(d, t) {
  if (d.vocab.has(t)) return true;
  if (t.length < 5) return false;
  if (t.length >= 7 && d.squash.includes(t)) return true; // OCR put a space inside the word, or the quote's words run together
  const k = t.length >= 10 ? 2 : t.length >= 6 ? 1 : 0;
  if (!k) return false;
  for (let len = t.length - k; len <= t.length + k; len++) for (const w of d.byLen.get(len) || []) if (within(t, w, k)) return true;
  return false;
}
function numberOnPage(d, chunk) {
  const vals = numberTokens(chunk);
  if (vals.length && vals.every((n) => d.nums.has(n))) return true;
  const digits = chunk.replace(STRIP, '');
  return digits.length >= 5 && d.skel.has(digits);
}
export function ocrQuoteFound(idx, quote) {
  if (!idx || !idx.n) return false;
  if (quoteFoundOnPage(idx, quote, true)) return true;
  const d = ocrPageData(idx);
  const chunks = String(quote == null ? '' : quote).split(/\s+/).filter((c) => /\d/.test(c));
  if (chunks.some((c) => !numberOnPage(d, c))) return false;
  const alpha = [...new Set(norm(quote).split(' ').filter((t) => t.length >= 4 && /\p{L}/u.test(t) && !STOP.has(t)))];
  if (!alpha.length) return chunks.length >= 1 && chunks.some((c) => c.replace(STRIP, '').length >= 4);
  if (!chunks.length && alpha.length < 4) return false; // a short sentence without a number is too little to go on
  const need = Math.ceil(alpha.length * 0.7);
  let hit = 0;
  for (const t of alpha) if (wordOnPage(d, t)) hit++;
  return hit >= need;
}

// Every number that can be read out of a text. A grouped number (1,23,45,678 or 12,345,678) is ONE number: its pieces ("23", "45")
// are never numbers of their own, because otherwise "50,00,000" would also contain a "50" and a figure of 50 crore would be
// "found" in a quote about 5 crore. Outside grouped numbers every run of digits is a number, which is what table rows pasted as
// comma separated cells ("1201770100895458,90000,NAME") need: there a comma does not mean thousands.
// Both ways of grouping are one number: Indian (12,34,56,789) and international (123,456,789). The international form is tried
// first because the Indian pattern would also match its first piece ("123,456") and leave "789" behind (found in version 1.2.6:
// every figure of a statement printed as 284,008,500 was parked as "the number is not inside the quote"). The first group of the
// Indian form may have three digits (e-form text prints 184,46,18,140); 1.2.6 only allowed two and parked those figures.
const GROUPED = /(?<!\d|\d,)(?:\d{1,3}(?:,\d{3})+|\d{1,3}(?:,\d{2})*,\d{3})(?:\.\d+)?(?!\d)/g;
export function numberTokens(text) {
  const out = [];
  const rest = String(text == null ? '' : text).replace(GROUPED, (m) => { out.push(parseFloat(m.replace(/,/g, ''))); return ' '; });
  for (const m of rest.match(/\d+(?:\.\d+)?/g) || []) out.push(parseFloat(m));
  return out.filter((n) => Number.isFinite(n));
}
export function quoteNumbers(quote) {
  return [...new Set(numberTokens(quote))];
}
// Is the figure inside its quote? Same number; or, for money, the same amount written in another unit (the quote says
// Rs. 12,05,00,000 where the figure was given in crore); or a total of two or three amounts that are all in the quote.
// A number printed one digit to a box ("1 0 0 0 0" for 10000, as on the old e-forms) is read as ONE number, but only when the whole run of
// single digits is that number: "7 0 0 0" is 7000, while "7 0 0 0 1 0" (two boxes of figures run together) is never taken to be 7000 or 70001.
export function digitRunNumbers(text) {
  const out = [];
  const re = /(?<![\d.,])(?:\d\s+){1,11}\d(?![\d.,]|\s+\d(?!\d))/g;
  let m;
  const t = String(text == null ? '' : text);
  while ((m = re.exec(t))) {
    const digits = m[0].replace(/\s+/g, '');
    if (!/^0\d/.test(digits)) out.push(parseFloat(digits));
  }
  return out.filter((n) => Number.isFinite(n));
}
export function valueInQuote(value, quote, unit) {
  const nums = [...quoteNumbers(quote), ...digitRunNumbers(quote)];
  const v = Math.abs(value);
  const same = (a, b) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 1e-12); // (1.2.9: was 1e-9, which let a ten-digit figure be one off)
  const r2 = (x) => Math.round(x * 100) / 100;
  if (nums.some((n) => same(n, v) || r2(n) === r2(v))) return true;
  if (unit && unit in UNIT_FACTOR && v > 0) {
    const vc = v * UNIT_FACTOR[unit];
    // A figure given in crore may have been rounded to six decimals (about Rs 5), so it keeps a small allowance. A figure given in plain
    // rupees is exact: one rupee off is another number (1.2.9; before, a figure of 1,84,46,18,141 passed for a quote of 1,84,46,18,140).
    const tol = unit === 'INR' ? Math.max(1e-9, vc * 1e-11) : Math.max(5e-7, vc * 1e-9);
    for (const f of Object.values(TO_CRORE)) if (nums.some((n) => Math.abs(n * f - vc) <= tol)) return true;
    const big = nums.filter((n) => n >= 1000).slice(0, 8);
    for (const f of Object.values(TO_CRORE)) {
      const t = (s) => Math.abs(s * f - vc) <= tol && vc >= 0.01;
      for (let i = 0; i < big.length; i++) for (let j = i + 1; j < big.length; j++) {
        if (t(big[i] + big[j])) return true;
        for (let k = j + 1; k < big.length; k++) if (t(big[i] + big[j] + big[k])) return true;
      }
    }
  }
  return false;
}

// ---------- dates and periods ----------
function validYear(y) { return y >= 1950 && y <= 2040; }
export function normDate(x) {
  if (x == null) return null;
  const s = String(x).trim().replace(/(\d)(st|nd|rd|th)\b/gi, '$1');
  let m;
  if ((m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(s))) {
    const [y, mo, d] = [+m[1], +m[2], +m[3]];
    return validYear(y) && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? s : null;
  }
  if ((m = /^(\d{4})-(\d{2})$/.exec(s))) return validYear(+m[1]) && +m[2] >= 1 && +m[2] <= 12 ? s : null;
  if ((m = /^(\d{4})$/.exec(s))) return validYear(+m[1]) ? s : null;
  if ((m = /^(\d{1,2})[./-](\d{1,2})[./-](\d{4})$/.exec(s))) {
    const [d, mo, y] = [+m[1], +m[2], +m[3]];
    return validYear(y) && mo >= 1 && mo <= 12 && d >= 1 && d <= 31 ? `${y}-${String(mo).padStart(2, '0')}-${String(d).padStart(2, '0')}` : null;
  }
  if ((m = /^(\d{1,2})\s+([A-Za-z]{3,9}),?\s+(\d{4})$/.exec(s))) {
    const mo = MONTHS[m[2].slice(0, 4).toLowerCase()] || MONTHS[m[2].slice(0, 3).toLowerCase()];
    return mo && validYear(+m[3]) ? `${m[3]}-${String(mo).padStart(2, '0')}-${String(+m[1]).padStart(2, '0')}` : null;
  }
  if ((m = /^([A-Za-z]{3,9})\s+(\d{1,2}),?\s+(\d{4})$/.exec(s))) {
    const mo = MONTHS[m[1].slice(0, 4).toLowerCase()] || MONTHS[m[1].slice(0, 3).toLowerCase()];
    return mo && validYear(+m[3]) ? `${m[3]}-${String(mo).padStart(2, '0')}-${String(+m[2]).padStart(2, '0')}` : null;
  }
  return null;
}
export function normPeriod(x) {
  if (x == null) return null;
  const s = String(x).trim();
  let m;
  if ((m = /^FY\s*(\d{4})\s*[-–/]\s*(\d{2,4})$/i.exec(s))) {
    const y = +m[1], yy = String(m[2]).slice(-2);
    return +yy === (y + 1) % 100 && validYear(y) ? `FY${y}-${yy}` : null;
  }
  if ((m = /^FY\s*(\d{2})$/i.exec(s))) {
    const y = 2000 + +m[1];
    return `FY${y - 1}-${String(y).slice(-2)}`;
  }
  if ((m = /^(\d{4})\s*[-–/]\s*(\d{2})$/.exec(s)) && +m[2] === (+m[1] + 1) % 100 && validYear(+m[1])) return `FY${m[1]}-${m[2]}`;
  return normDate(s);
}

// MCA e-forms (XBRL) print the exact period next to every figure: "Revenue [2022-04-01 to 2023-03-31]: 329066203 INR" for a
// year, "ShareholdersFunds [at 2023-03-31]: 272202455 INR" for a date. Versions before 1.2.7 told the model "FY2025-26" as the
// example of a year, and it copied that onto the profit-and-loss figures of old filings. Where the quote itself states the
// period, the quote is the evidence and wins. Only a whole Indian financial year (1 April to 31 March) is used.
export function periodFromQuote(quote) {
  const s = String(quote == null ? '' : quote);
  const marks = s.match(/\[[^\]]*\d{4}-\d{2}-\d{2}[^\]]*\]/g) || [];
  if (marks.length !== 1) return null; // none, or several periods in one quote: nothing safe to say
  let m = /\[\s*(\d{4})-(\d{2})-(\d{2})\s+to\s+(\d{4})-(\d{2})-(\d{2})\s*\]/i.exec(marks[0]);
  if (m) {
    const y = +m[1];
    return m[2] === '04' && m[3] === '01' && +m[4] === y + 1 && m[5] === '03' && m[6] === '31' && validYear(y) ? `FY${y}-${String(y + 1).slice(-2)}` : null;
  }
  m = /\[\s*at\s+(\d{4}-\d{2}-\d{2})\s*\]/i.exec(marks[0]);
  return m ? normDate(m[1]) : null;
}
// The period to store: the one the quote states when it states one of the same kind (a year for a year, a date for a date).
export function fixPeriod(period, quote) {
  const q = periodFromQuote(quote);
  if (!q || !period || q === period) return period;
  const isYear = (x) => /^FY\d{4}-\d{2}$/.test(x);
  return isYear(q) === isYear(period) ? q : period;
}

// ---------- privacy ----------
const PII_ATTR = /(^|_)(pan|aadhaar|aadhar|passport|account_?no|account_?number|phone|mobile|email|address|dl_?no|voter)(_|$)/i;
export function scrub(s) {
  return String(s == null ? '' : s)
    .replace(/\b[A-Z]{5}\d{4}[A-Z]\b/g, '[removed]')
    .replace(/\b\d{4}\s?\d{4}\s?\d{4}\b/g, '[removed]')
    .replace(/[\w.+-]+@[\w-]+\.[\w.-]+/g, '[removed]');
}
const clip = (s, n) => { const t = scrub(s).replace(/\s+/g, ' ').trim(); return t.length > n ? t.slice(0, n - 1) + '…' : t; };

// The group has several companies whose figures must never be mixed. Known names are folded to one spelling;
// any other company name is kept as printed (trimmed).
const ENTITY_ALIASES = [
  [/rays\s+power\s+experts|\brpel\b/i, 'RPEL'],
  [/rays\s+o\s*&?\s*m\s+experts|\broepl\b/i, 'Rays O&M Experts'],
  [/rpe\s+energy\s+reserve\s*[- ]?\s*(2|ii)\b|\brerpl\s*[- ]?\s*2\b/i, 'RPE Energy Reserve 2'],
  [/rpe\s+energy\s+reserve|\brerpl\b/i, 'RPE Energy Reserve'],
  [/rpe\s+technologies/i, 'RPE Technologies'],
  [/rays\s+experts\s+foundation/i, 'Rays Experts Foundation'],
];
// One spelling for the common variants: "Pvt. Ltd." / "Private Limited", ALL CAPITALS / Title Case.
export function tidyCompany(t) {
  let x = t.replace(/\bpvt\.?\s*\.?\s*ltd\.?/gi, 'Private Limited').replace(/\bpvt\.?\s+limited/gi, 'Private Limited')
    .replace(/\bltd\b\.?/gi, 'Limited').replace(/\bllp\b\.?/gi, 'LLP').replace(/\s+/g, ' ').trim();
  if (!/[a-z]/.test(x)) {
    x = x.toLowerCase().replace(/(^|[\s(-])([a-z])/g, (m, a, b) => a + b.toUpperCase())
      .replace(/\bLlp\b/g, 'LLP').replace(/\bOpc\b/g, 'OPC').replace(/\bSpv\b/g, 'SPV');
  }
  return x;
}
export function canonEntity(x) {
  const t = clip(x, 120);
  if (!t) return null;
  // "Rays O&M Experts Pvt Ltd (subsidiary of Rays Power Experts Limited)" is the subsidiary, not RPEL: only the name in front of
  // a bracket or of the words "subsidiary / associate / holding / group" is looked at, and the earliest known name wins.
  const front = t.replace(/\([^)]*\)/g, ' ').replace(/[,;-]?\s*\b(?:a\s+|an\s+)?(?:wholly[- ]owned\s+)?(?:subsidiary|associate|holding|group)\b.*$/i, ' ').replace(/\s+/g, ' ').trim() || t;
  let best = null;
  for (const [re, name] of ENTITY_ALIASES) {
    const m = re.exec(front);
    if (m && (best === null || m.index < best.at)) best = { at: m.index, name };
  }
  if (best) return best.name;
  return tidyCompany(t);
}
// The company part of a figure's key: case, hyphens and full stops do not make a different company.
export const entityKey = (e) => String(e).toLowerCase().replace(/[^a-z0-9&]+/g, ' ').trim();

// ---------- quote verification ----------
export function makeVerifier(prep, win) {
  if (prep.mode === 'image') return () => ({ ok: false, reason: 'image_not_checkable' });
  if (prep.mode === 'text') {
    const idx = pageIndex(win.text || prep.fullText || '');
    return (page, quote, loose) => (quoteFoundOnPage(idx, quote, loose) ? { ok: true, page: 1 } : { ok: false, reason: 'quote_not_found' });
  }
  if (!prep.textLayer || !prep.pageTexts) return () => ({ ok: false, reason: 'no_text_layer' });
  const cache = new Map();
  const index = (p) => {
    if (!cache.has(p)) cache.set(p, pageIndex(prep.pageTexts[p - 1] || ''));
    return cache.get(p);
  };
  const offset = win.from - 1;
  return (page, quote, loose) => {
    const abs = offset + (Number.isInteger(page) && page > 0 ? page : 1);
    const order = [abs, abs - 1, abs + 1];
    for (let p = win.from; p <= win.to; p++) if (!order.includes(p)) order.push(p);
    let sawText = false;
    for (const p of order) {
      if (p < win.from || p > win.to) continue;
      const t = index(p);
      if (t.n) sawText = true;
      if (t.n && quoteFoundOnPage(t, quote, loose)) return { ok: true, page: p };
    }
    return { ok: false, reason: sawText ? 'quote_not_found' : 'no_text_layer' };
  };
}

// ---------- the main check ----------
export function validateAnswer(parsed, { recipe, prep, win }) {
  const rejected = [];
  const p = parsed && typeof parsed === 'object' ? parsed : {};
  const verify = makeVerifier(prep, win);
  const absPage = (page) => (prep.mode === 'pdf' ? (win.from - 1) + (Number.isInteger(page) && page > 0 ? page : 1) : 1);

  const d = p.doc && typeof p.doc === 'object' ? p.doc : {};
  const doc = {
    type: DOC_TYPES.includes(d.type) ? d.type : 'other',
    matches_expected: d.matches_expected !== false,
    title: clip(d.title, 200),
    date: normDate(d.date),
    parties: Array.isArray(d.parties) ? d.parties.slice(0, 12).map((x) => clip(x, 120)).filter(Boolean) : [],
    entity: canonEntity(d.entity),
    period_covered: d.period_covered ? clip(d.period_covered, 80) : null,
    summary: clip(d.summary, 600),
    readable: d.readable !== false,
    note: d.note ? clip(d.note, 300) : null,
  };

  const facts = [];
  for (const f of Array.isArray(p.facts) ? p.facts : []) {
    const def = METRICS[f && f.metric];
    if (!def || !recipe.metrics.includes(f.metric)) { rejected.push({ why: 'metric_not_allowed', item: f }); continue; }
    if (!UNITS.includes(f.unit) || typeof f.value !== 'number' || !Number.isFinite(f.value)) { rejected.push({ why: 'bad_value_or_unit', item: f }); continue; }
    const money = def.kind === 'money', pershare = def.kind === 'pershare';
    const unitOk = money ? f.unit in UNIT_FACTOR : pershare ? f.unit === 'INR' : def.kind === 'percent' ? f.unit === 'percent' : def.kind === 'quantity' ? f.unit === 'other' : ['count', 'shares'].includes(f.unit);
    if (!unitOk) { rejected.push({ why: 'unit_mismatch', item: f }); continue; }
    const period0 = normPeriod(f.period);
    if (!period0) { rejected.push({ why: 'bad_period', item: f }); continue; }
    const period = fixPeriod(period0, f.quote);
    const scope = f.scope ? clip(f.scope, 120).toLowerCase() : null;
    const entity = canonEntity(f.entity) || doc.entity || 'unspecified';
    if (['shares_held', 'holding_percent', 'sanctioned_limit', 'outstanding_amount', 'interest_rate_percent'].includes(f.metric) && !scope) {
      rejected.push({ why: 'scope_required', item: f }); continue;
    }
    let value = f.value, unit = f.unit;
    if (money) { value = Math.round(f.value * UNIT_FACTOR[f.unit] * 1e6) / 1e6; unit = 'INR_crore'; }
    let sane = true;
    if (def.kind === 'percent' && (value < 0 || value > 100)) sane = false;
    if (def.kind === 'count' && (value < 0 || value > 1e11 || !Number.isInteger(value))) sane = false;
    if (money && Math.abs(value) > 1e6) sane = false;
    if (pershare && Math.abs(value) > 1e7) sane = false;
    if (def.kind === 'quantity' && Math.abs(value) > 1e9) sane = false;
    if (!sane) { rejected.push({ why: 'implausible', item: f }); continue; }
    // XBRL e-forms print a share as a fraction of one ("0.7 Pure" = 70 percent): the figure is stored as a percent either way.
    const pure = def.kind === 'percent' && /\bpure\b/i.test(String(f.quote || ''));
    if (pure && value > 0 && value <= 1) value = Math.round(f.value * 100 * 1e6) / 1e6;
    const v = verify(f.page, f.quote, true);
    let status = 'verified', reason = null, page = absPage(f.page);
    if (!v.ok) { status = 'unverified'; reason = v.reason; }
    else {
      page = v.page;
      const inQuote = valueInQuote(f.value, f.quote, money ? f.unit : undefined) || (pure && valueInQuote(f.value / 100, f.quote));
      if (!inQuote) { status = 'unverified'; reason = 'value_not_in_quote'; }
    }
    facts.push({
      kind: 'fact', key: `${f.metric}|${period}|${entityKey(entity)}|${scope || 'unspecified'}`, metric: f.metric, period, entity, scope: scope || 'unspecified',
      value, unit, rawValue: f.value, rawUnit: f.unit, page, quote: clip(f.quote, 300),
      confidence: ['high', 'medium', 'low'].includes(f.confidence) ? f.confidence : 'low', status, reason,
      ...(period !== period0 ? { periodWas: period0 } : {}),
    });
  }
  crossCheck(facts);

  const records = [];
  for (const r of Array.isArray(p.records) ? p.records : []) {
    if (!r || !recipe.records.includes(r.type)) { rejected.push({ why: 'record_type_not_allowed', item: r }); continue; }
    const title = clip(r.title, 200);
    if (!title) { rejected.push({ why: 'no_title', item: r }); continue; }
    const attrs = {};
    for (const a of Array.isArray(r.attrs) ? r.attrs : []) {
      if (!a || !a.name) continue;
      const k = String(a.name).trim().toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_|_$/g, '').slice(0, 40);
      if (!k || PII_ATTR.test(k)) continue; // checked on the cleaned name, so "Phone No" and "phone_no" are both caught
      const val = clip(a.value, 300);
      if (val && !(k in attrs)) attrs[k] = val;
    }
    const date = normDate(r.date);
    const reference = r.reference ? clip(r.reference, 120) : null;
    let amountCrore = null;
    if (typeof r.amount === 'number' && Number.isFinite(r.amount) && r.amount_unit in UNIT_FACTOR) amountCrore = Math.round(r.amount * UNIT_FACTOR[r.amount_unit] * 1e6) / 1e6;
    const v = verify(r.page, r.quote);
    const status = v.ok ? 'verified' : 'unverified';
    const idBase = `${r.type}|${(reference ? norm(reference) : norm(title))}|${date || ''}`;
    records.push({
      kind: 'record', id: sha1(idBase).slice(0, 16), type: r.type, title, parties: (Array.isArray(r.parties) ? r.parties : []).slice(0, 8).map((x) => clip(x, 120)).filter(Boolean),
      reference, date, date_raw: !date && r.date ? clip(r.date, 60) : null, status_text: r.status ? clip(r.status, 120) : null,
      amount: typeof r.amount === 'number' && Number.isFinite(r.amount) ? r.amount : null, amount_unit: r.amount_unit || null, amount_crore: amountCrore,
      attrs, page: v.ok ? v.page : absPage(r.page), quote: clip(r.quote, 300),
      confidence: ['high', 'medium', 'low'].includes(r.confidence) ? r.confidence : 'low', status, reason: v.ok ? null : v.reason,
    });
  }

  const notes = [];
  for (const n of Array.isArray(p.notes) ? p.notes : []) {
    if (!n || typeof n !== 'object') continue;
    const text = clip(n.text, 400);
    if (text.length < 15) { rejected.push({ why: 'note_too_short', item: n }); continue; }
    const v = verify(n.page, n.quote);
    notes.push({
      kind: 'note', id: sha1(norm(text)).slice(0, 16), topic: NOTE_TOPICS.includes(n.topic) ? n.topic : 'other', text,
      page: v.ok ? v.page : absPage(n.page), quote: clip(n.quote, 300),
      confidence: ['high', 'medium', 'low'].includes(n.confidence) ? n.confidence : 'low', status: v.ok ? 'verified' : 'unverified', reason: v.ok ? null : v.reason,
    });
    if (notes.length >= 20) break;
  }

  const flags = [];
  for (const g of Array.isArray(p.flags) ? p.flags : []) {
    if (!g || !g.text) continue;
    flags.push({
      kind: ['deadline', 'red_flag', 'contradiction', 'expired', 'unreadable', 'missing_pages', 'other'].includes(g.kind) ? g.kind : 'other',
      text: clip(g.text, 300), page: Number.isInteger(g.page) ? absPage(g.page) : null, quote: g.quote ? clip(g.quote, 200) : null,
    });
  }
  return { doc, facts, records, notes, flags, rejected };
}

// Arithmetic checks between numbers of the same period and scope (standalone statements only). A mismatch sends them to the inbox.
export function crossCheck(facts) {
  const by = new Map();
  const k = (metric, f) => `${metric}|${f.period}|${f.entity}|${f.scope}`;
  for (const f of facts) by.set(k(f.metric, f), f);
  const near = (a, b) => Math.abs(a - b) <= Math.max(0.05, Math.abs(b) * 0.002); // rounding only
  const bad = (list, why) => list.forEach((f) => { if (f && f.status === 'verified') { f.status = 'unverified'; f.reason = why; } });
  for (const f of facts) {
    // A consolidated statement does not add up the simple way (share of associates, minority interest, group adjustments), so only
    // standalone figures are checked (version 1.2.9; 21 correct consolidated figures were parked by this check).
    if (/consolidat/i.test(String(f.scope || ''))) continue;
    if (f.metric === 'profit_after_tax') {
      const pbt = by.get(k('profit_before_tax', f)), tax = by.get(k('tax_expense', f));
      if (pbt && tax && !near(pbt.value - tax.value, f.value)) bad([f, pbt, tax], 'arithmetic_mismatch');
    }
    if (f.metric === 'net_worth') {
      const sc = by.get(k('share_capital', f)), rs = by.get(k('reserves_and_surplus', f));
      if (sc && rs && !near(sc.value + rs.value, f.value)) bad([f, sc, rs], 'arithmetic_mismatch');
    }
  }
}

// Joins the answers of several windows of one file.
export function mergeResults(list) {
  const first = list.find((x) => x.doc.readable) || list[0];
  const doc = { ...first.doc, readable: list.some((x) => x.doc.readable), matches_expected: list.every((x) => x.doc.matches_expected) };
  const sums = [...new Set(list.filter((x) => x.doc.readable).map((x) => x.doc.summary).filter(Boolean))];
  if (sums.length > 1) doc.summary = sums.join(' ').slice(0, 900);
  if (!doc.entity) doc.entity = (list.find((x) => x.doc.entity) || {}).doc?.entity || null;
  const docNotes = list.map((x) => x.doc.note).filter(Boolean);
  if (docNotes.length) doc.note = [...new Set(docNotes)].join(' | ').slice(0, 300);
  const facts = [], records = [], notes = [], flags = [], rejected = [];
  const fSeen = new Map(), rSeen = new Map(), nSeen = new Map(), gSeen = new Set();
  for (const r of list) {
    for (const f of r.facts) {
      const k = `${f.key}|${f.value}`;
      if (!fSeen.has(k)) { fSeen.set(k, f); facts.push(f); } else if (f.status === 'verified' && fSeen.get(k).status !== 'verified') Object.assign(fSeen.get(k), f);
    }
    for (const x of r.records) {
      if (!rSeen.has(x.id)) { rSeen.set(x.id, x); records.push(x); } else {
        const e = rSeen.get(x.id);
        for (const [k, v] of Object.entries(x.attrs)) if (!(k in e.attrs)) e.attrs[k] = v;
        if (x.status === 'verified' && e.status !== 'verified') Object.assign(e, { status: 'verified', reason: null, page: x.page, quote: x.quote });
      }
    }
    for (const nt of r.notes || []) {
      if (!nSeen.has(nt.id)) { nSeen.set(nt.id, nt); notes.push(nt); } else if (nt.status === 'verified' && nSeen.get(nt.id).status !== 'verified') Object.assign(nSeen.get(nt.id), nt);
    }
    for (const g of r.flags) { const k = `${g.kind}|${g.text}`; if (!gSeen.has(k)) { gSeen.add(k); flags.push(g); } }
    rejected.push(...r.rejected);
  }
  return { doc, facts, records, notes, flags, rejected };
}
