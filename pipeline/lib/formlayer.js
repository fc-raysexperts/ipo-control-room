// The data layer of an MCA e-form (version 1.2.9).
// An e-form PDF (MGT-7, SH-7, Form SchV, AOC-4 ...) shows its filled-in numbers on screen, but the page text only holds the empty labels.
// The numbers themselves sit in a data layer inside the file (and an AOC-4 carries its XBRL accounts as an attachment). When Gemini read
// such a form from the page pictures, its quotes ("Total Authorised Capital 100", "50000000") are not in the page text, so the figures
// were parked as "quote not found".
//
// A parked figure is now confirmed against the data layer, with these conditions, all of them:
//   1. the quote itself shows the same number as the figure (the number was read off the form, not guessed);
//   2. the data layer holds a field with the same number, in the same unit;
//   3. the number is distinctive: five digits or more, OR a field whose name fits the figure ("...NominalAmt..." for a face value).
// A number that differs by even one digit from the data layer is not confirmed. It stays in the inbox, which is how a turnover
// of 8,03,59,24,884 in the form that was read as 80,35,92,488 is kept out of the figures.
import { xfaDatasets, xmlToText, embeddedFiles, xbrlToText } from './pdf.js';
import { valueInQuote, digitRunNumbers, numberTokens, UNIT_FACTOR } from './validate.js';
import { METRICS } from './recipes.js';

// Field names that fit a figure whose number is too short to be distinctive on its own.
export const FIELD_HINT = {
  face_value_per_share: /nominal|face|par.?val/i,
  holding_percent: /percent|pctg|pct/i,
  shares_held: /noof|numof|shares?held|noshare|holding/i,
  shares_outstanding: /esn\b|noof|numof|number|noshare|totalno/i,
  eps_basic: /basic|eps|earning/i,
  eps_diluted: /dilut|eps|earning/i,
};

// The lines of the data layer: "Form / Field: value", and the lines of an attached XBRL ("Element [period]: value unit").
export async function formLayerLines(buf) {
  const lines = [];
  try {
    const xml = await xfaDatasets(buf);
    if (xml) lines.push(...xmlToText(xml).split('\n'));
  } catch { /* no data layer */ }
  try {
    for (const att of await embeddedFiles(buf)) {
      const head = att.data.subarray(0, 600).toString('utf8');
      if (/<\?xml|<xbrli?:xbrl|<xbrl/i.test(head)) lines.push(...xbrlToText(att.data.toString('utf8')).split('\n'));
    }
  } catch { /* nothing attached */ }
  return lines.filter(Boolean);
}

const fieldOf = (line) => String(line).split(':')[0];

const nums = (t) => [...numberTokens(t), ...digitRunNumbers(t)];
const eq = (a, b) => Math.abs(a - b) <= Math.max(1e-9, Math.abs(b) * 1e-12);
// The number of the field that is the figure's number, or null. EXACT: the checks on the quote allow for a crore figure rounded to six
// decimals (about Rs 5), the data layer does not. Its number must be the number printed in the quote, or the figure itself (in rupees
// for money), to the rupee.
function layerNumber(fact, quote, rest) {
  const lineNums = nums(rest);
  if (!lineNums.length) return null;
  const quoteNums = nums(quote);
  const printed = lineNums.find((l) => quoteNums.some((n) => eq(n, l)));
  if (printed !== undefined) return printed;
  const def = METRICS[fact.metric];
  const money = def && def.kind === 'money' && fact.rawUnit in UNIT_FACTOR;
  const base = money ? fact.rawValue * UNIT_FACTOR[fact.rawUnit] * 1e7 : fact.rawValue; // rupees for money
  const hit = lineNums.find((l) => Math.abs(l - base) <= Math.max(money ? 0.5 : 0, Math.abs(base) * 1e-12));
  return hit === undefined ? null : hit;
}
const digitsOf = (n) => String(Math.round(Math.abs(n))).replace(/^0+/, '').length;

// Does the data layer back this parked figure? Returns the supporting line, or null.
export function layerSupports(fact, lines) {
  if (!fact || fact.kind !== 'fact' || typeof fact.rawValue !== 'number' || !Array.isArray(lines) || !lines.length) return null;
  const def = METRICS[fact.metric];
  if (!def) return null;
  const unit = def.kind === 'money' ? fact.rawUnit : undefined;
  const q = String(fact.quote || '');
  // 1. the quote shows the number
  if (!valueInQuote(fact.rawValue, q, unit)) return null;
  const hint = FIELD_HINT[fact.metric];
  for (const line of lines) {
    // 2. the field holds the same number, exactly
    const n = layerNumber(fact, q, String(line).split(':').slice(1).join(':'));
    if (n === null) continue;
    // 3. distinctive: five digits or more, or a field name that fits the figure
    if (digitsOf(n) >= 5 || (hint && hint.test(fieldOf(line)))) return line;
  }
  return null;
}

export { digitRunNumbers };
