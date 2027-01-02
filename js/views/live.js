/* LIVE LAYER (added in v17): everything on the page that comes from the daily read of the data room.

   The data room reader (the pipeline folder of this repository) saves its result in live/data.js after every run: window.LIVE_DATA.
   Until that file exists, or when it cannot be loaded, this file does nothing and every tab shows what it showed before.

   What it adds
   - the Data room tab (layout redone in v18): three parts chosen with the tiles. Figures by company and year; written details by DRHP chapter, grouped under
     the paper they came from; the registers (loans, guarantees, approvals ...) as cards. Nothing is dropped: everything in the data file can be reached.
   - live file counts on Drive sync, Checklist status and Start here (the saved snapshot of 23 Oct is used only when there is no feed)
   - "found in the data room" hints on the Documents and data tab, and a button that ticks the items that were found
   - a few figures on the Figures tab, when the data room holds a better source than the page (see LV_FIG_MAP)
   - the Internal tab, last in the list and small: red flags, legal and tax entries, notes about disputes and tax, open items.
     NOTHING of that is shown in any other view. */

var LIVEDR = (window.LIVE_DATA && window.LIVE_DATA.f === 1) ? window.LIVE_DATA : null;
var LVS = {sub: "fig", ent: null, years: false, q: "", topic: 0, papers: 8, flat: 40, rq: "", reg: 0, rn: 12, fq: ""};

function lvOn(){ return !!LIVEDR; }
function lvWhen(iso){
  var d = new Date(iso);
  if (isNaN(d.getTime())) return "";
  try { return d.toLocaleString("en-IN", {timeZone: "Asia/Kolkata", day: "numeric", month: "short", year: "numeric", hour: "numeric", minute: "2-digit", hour12: true})+ " IST"; }
  catch (e) { return d.toISOString().slice(0, 16).replace("T", " ") + " UTC"; }
}
function lvDay(s){
  if (!s) return "";
  var p = String(s).split("-");
  if (p.length < 3) return String(s);
  var d = new Date(+p[0], +p[1] - 1, +p[2]);
  return isNaN(d.getTime()) ? String(s) : d.toLocaleDateString("en-GB", {day: "numeric", month: "short", year: "numeric"});
}
function lvSrc(i, page){
  var n = LIVEDR.nm[i] || "";
  return n + (page ? ", p." + page : "");
}
function lvTitleCase(s){ return String(s).replace(/\b([a-z])/g, function(m){ return m.toUpperCase(); }); }
function lvPlural(n, w){ return n + " " + w + (n === 1 ? "" : "s"); }

/* ---------- figures the data room can improve on the Figures tab ----------
   A page figure is replaced only when (1) the data room holds the same figure for the same company, period and scope, (2) the data room
   source is an audited account or better (rank 2 or lower), and (3) the page figure is not already from Zoho Books or the audited accounts.
   The order Zoho Books, audited accounts, other official papers, live sites, papers provided earlier is the one on the Sources tab. */
var LV_FIG_MAP = {
  pat_fy26_cons: {m: "profit_after_tax", per: ["FY2025-26"], scope: "consolidated"}
};
function lvApplyFigures(){
  if (!LIVEDR || typeof FIGS === "undefined") return;
  var k, spec, best;
  function metricOf(r){ return LIVEDR.metrics[r[0]] ? LIVEDR.metrics[r[0]][0] : ""; }
  for (k in LV_FIG_MAP) {
    spec = LV_FIG_MAP[k];
    if (!FIGS[k] || /^(Zoho Books|Audited)/i.test(FIGS[k].src || "")) continue;
    best = null;
    LIVEDR.figs.forEach(function(r){
      if (metricOf(r) !== spec.m || spec.per.indexOf(r[1]) < 0 || r[3] !== spec.scope || r[6] > 2) return;
      if (!/rays power experts/i.test(LIVEDR.ent[r[2]] || "")) return;
      if (!best || r[6] < best[6]) best = r;
    });
    if (best) window.FIG_LIVE[k] = {v: best[4], asof: FIGS[k].asof, src: LIVEDR.rankWords[best[6]] + ", " + lvSrc(best[7], best[8])};
  }
}
lvApplyFigures();

/* ---------- Drive sync, Checklist status, Start here ---------- */
var LV_FOLDERS = null;
/* Drive ids of the folders, used for the links on Drive sync. Order of trust:
   1. LIVEDR.fid: written by the daily read for EVERY folder, empty ones too (data room reader 1.4.1 and later), so a folder created
      tomorrow is linked without any change to this page;
   2. the snapshot of 23 Oct (SNAPF);
   3. LV_BRIDGE_IDS: the top folders added on 9 Nov 2026, so their links work before the first run that saves fid. Safe to leave in. */
var LV_BRIDGE_IDS = {
  "RPEL DRHP - Final": "10Q_SGM4H-2pKFJQuo0IdPQUsD1fnPQPd",
  "RPEL Due Diligence Drafts": "1jwH4bXXCCZzi3v1gjTcbdAWvZTWDbAbp",
  "RPEL IPO Data Room": "1bCRhSnF7qhyPubzM_hMutKehfwpb5dxE",
  "RPEL Industry Report (Draft)": "1Xs4-P8m-f5KtlKH5_0cCkJiY4H7WAeS1",
  "RPEL Restated Financial Information": "1yL7WQ6Q15rSY-IrVmBm-9TvlIz-F7YAk"
};
function liveDriveFolders(){
  if (!LIVEDR || typeof SNAPF === "undefined") return null;
  if (LV_FOLDERS) return LV_FOLDERS;
  var live = {}, all = {}, snapBy = {}, subs = {}, out = [], fid = LIVEDR.fid || {};
  function addPath(p){ var parts = String(p).split("/"), k, q; for (k = 1; k <= parts.length; k++) { q = parts.slice(0, k).join("/"); if (q) all[q] = true; } }
  LIVEDR.folders.forEach(function(a){ live[a[0]] = a; if (a[0]) addPath(a[0]); });
  SNAPF.forEach(function(f){ snapBy[f.p] = f; addPath(f.p); });
  Object.keys(fid).forEach(addPath); /* folders that exist but hold no file yet still get a row, and count as empty */
  Object.keys(all).forEach(function(q){ var i = q.lastIndexOf("/"); if (i > 0) { var par = q.slice(0, i); subs[par] = (subs[par] || 0) + 1; } });
  Object.keys(all).sort().forEach(function(q){
    var l = live[q], s = snapBy[q];
    out.push({p: q, id: fid[q] || (s ? s.id : null) || LV_BRIDGE_IDS[q] || null, f: l ? l[1] : 0, r: l ? l[2] : 0, s: subs[q] || 0, m: l ? (l[3] || null) : null});
  });
  LV_FOLDERS = out;
  return out;
}
function liveFeedNote(){
  if (!LIVEDR) return "";
  var p = LIVEDR.prog;
  return "The counts come from the daily read of the data room (latest change " + lvWhen(LIVEDR.at) + "): " + p.direct + " files, " + p.doneDirect + " of them read so far" +
    (p.failed ? ", " + p.failed + " that could not be read" : "") + (p.waiting ? ", " + p.waiting + " waiting" : "") + ".";
}
function liveReadLine(){
  if (!LIVEDR) return "";
  var p = LIVEDR.prog;
  return " <b>" + p.doneDirect + "</b> of them are read and analysed.";
}

/* ---------- Documents and data: hints from the files that were found ---------- */
var LV_IDX = null;
function lvIndex(){
  if (LV_IDX || !LIVEDR) return LV_IDX;
  LV_IDX = LIVEDR.idx.map(function(r){
    return {n: r[0], kind: r[0] + " | " + (LIVEDR.typ[r[2]] || ""), dir: LIVEDR.pth[r[1]] || "", own: /rays|rpel/i.test(r[0])};
  });
  return LV_IDX;
}
var LV_HINTS = null;
function lvHints(){
  if (LV_HINTS || !LIVEDR || typeof DOCS_RULES === "undefined") return LV_HINTS;
  var idx = lvIndex(), k, rule, cut, ra, rb, hits;
  LV_HINTS = {};
  for (k in DOCS_RULES) {
    rule = DOCS_RULES[k]; cut = rule.lastIndexOf("@");
    try {
      ra = (cut < 0 ? rule : rule.slice(0, cut)) ? new RegExp(cut < 0 ? rule : rule.slice(0, cut), "i") : null;
      rb = cut >= 0 && rule.slice(cut + 1) ? new RegExp(rule.slice(cut + 1), "i") : null;
    } catch (e) { continue; }
    hits = idx.filter(function(x){ return (ra && ra.test(x.kind)) || (rb && rb.test(x.dir)); });
    if (hits.length) {
      hits.sort(function(a, b){ return (b.own ? 1 : 0) - (a.own ? 1 : 0); });
      LV_HINTS[k] = {n: hits.length, ex: hits.slice(0, 3).map(function(x){ return x.n; })};
    }
  }
  return LV_HINTS;
}
function lvDocFound(ci, ii){
  var h = lvHints(), x = h && h[ci + "-" + ii];
  if (!x) return "";
  return '<small class="lvfound" title="' + esc(x.ex.join("  |  ")) + '">Found in the data room: ' + lvLimit(x.n) + ' (e.g. ' + esc(x.ex[0]) + ')</small>';
}
function lvLimit(n){ return n >= 50 ? "50 or more papers" : lvPlural(n, "paper"); }
function lvDocTools(){
  var h = lvHints();
  if (!h) return "";
  var n = 0, k; for (k in h) if (!S.docs[k]) n++;
  return '<div class="note"><b>Found in the data room.</b> The daily read matched the file names, folders and kinds of paper of the data room against this checklist, so a line under an item means a paper with that name or kind exists. ' +
    'It is a hint, not a check of the content, and papers about cases and notices are not offered here. <button class="lk" id="lvtick"' + (n ? "" : " disabled") + '>' + (n ? "Tick the " + n + " items not yet ticked that were found" : "Every item that was found is already ticked") + '</button></div>';
}
document.addEventListener("click", function(e){
  if (e.target && e.target.id === "lvtick" && lvHints()) {
    var k, h = lvHints();
    for (k in h) S.docs[k] = true;
    save(); render(false);
  }
});

/* ---------- the Data room tab ----------
   Three sub-tabs (Figures, Written details, Registers) chosen with the tiles at the top, so only one part is on the page at a time.
   Written details and Registers: the list of chapters (or register types) on the left, the content of the chosen one on the right.
   Written details are grouped under the paper they were read from; register entries are cards. Nothing is dropped: everything the
   data file holds is reachable, 8 papers or 12 cards at a time. */
var LV_FIG_GROUPS = [
  ["Profit and loss", ["revenue_from_operations", "other_income", "total_income", "total_expenses", "cost_of_materials_consumed", "employee_benefit_expense", "other_expenses", "ebitda", "depreciation_amortisation", "finance_costs", "profit_before_tax", "tax_expense", "profit_after_tax", "eps_basic", "eps_diluted"]],
  ["Equity and liabilities", ["share_capital", "reserves_and_surplus", "net_worth", "long_term_borrowings", "short_term_borrowings", "total_borrowings", "trade_payables", "current_liabilities"]],
  ["Assets", ["fixed_assets_net", "capital_work_in_progress", "inventories", "trade_receivables", "cash_and_bank_balances", "current_assets", "total_assets"]],
  ["Cash flow", ["cash_flow_operations", "cash_flow_investing", "cash_flow_financing"]],
  ["Share capital", ["authorised_share_capital", "paid_up_share_capital", "shares_outstanding", "face_value_per_share", "issue_price_per_share", "shares_held", "holding_percent"]],
  ["Business", ["order_book_value", "installed_capacity_mw", "employee_count", "bank_guarantees_outstanding", "contingent_liabilities_total"]],
  ["Valuation", ["equity_value", "enterprise_value", "value_per_share"]],
  ["Loans and facilities", ["sanctioned_limit", "outstanding_amount", "interest_rate_percent"]]
];
function lvAttr(t){ return esc(t).replace(/"/g, "&quot;"); }
function lvEl(id){ return document.getElementById(id); }
function lvShort(e){ return String(e).replace(/\bPrivate Limited\b/i, "Pvt Ltd").replace(/\bLimited\b/i, "Ltd"); }
function lvFigGroupOf(mid){
  var i;
  for (i = 0; i < LV_FIG_GROUPS.length; i++) if (LV_FIG_GROUPS[i][1].indexOf(mid) > -1) return i;
  return LV_FIG_GROUPS.length;
}
function lvPeriodCol(p){
  var m;
  if (/^FY\d{4}-\d{2}$/.test(p)) return p;
  if ((m = /^(\d{4})-03-31$/.exec(p))) { var y = +m[1]; return "FY" + (y - 1) + "-" + String(y).slice(-2); }
  return null;
}
function lvScopeClass(s){ return s === "standalone" ? "standalone" : s === "consolidated" ? "consolidated" : "other"; }
function lvGroups(){
  var g = {};
  LIVEDR.figs.forEach(function(r){
    var cls = lvScopeClass(r[3]), key = r[2] + "|" + cls;
    (g[key] || (g[key] = {ei: r[2], cls: cls, rows: []})).rows.push(r);
  });
  return g;
}
function lvGroupLabel(g){
  var e = lvShort(LIVEDR.ent[g.ei] || "(company not named)");
  return e + " · " + (g.cls === "other" ? "loans, holdings and other" : g.cls);
}
function lvDefaultGroup(groups){
  var best = null, k, g, score;
  for (k in groups) {
    g = groups[k];
    score = g.rows.length + (/rays power experts/i.test(LIVEDR.ent[g.ei] || "") && g.cls === "standalone" ? 100000 : 0);
    if (!best || score > best.score) best = {k: k, score: score};
  }
  return best ? best.k : null;
}
/* the same shape for every figure: 2 decimals for money (4 for very small amounts so nothing reads as 0.00), the exact value on hover */
function lvFmt(v, unit){
  if (typeof v !== "number") return esc(String(v));
  var a = Math.abs(v), t;
  if (unit === "cr") t = figFmt(v, a >= 0.1 || a === 0 ? 2 : 4);
  else if (unit === "%") t = String(Math.round(a * 100) / 100) + "%";
  else if (unit === "rs") t = "₹" + figFmt(v, a % 1 ? 2 : 0);
  else if (unit === "#") t = figFmt(v, 0);
  else t = figFmt(v, a % 1 ? 2 : 0);
  return v < 0 ? "−" + t.replace(/^-/, "") : t.replace(/^-/, "");
}
function lvNum(v, unit){ return lvFmt(v, unit); }
function lvExact(v, unit){ return typeof v === "number" ? String(v) + (unit === "cr" ? " crore" : unit === "%" ? " %" : "") : String(v); }
function lvNorm(s){ return String(s).toLowerCase().replace(/(\d),(?=\d)/g, "$1"); }   /* 1,126 and 1126 are the same number */
function lvFigWords(q){ return lvNorm(q).split(/\s+/).filter(function(w){ return w.length > 1; }); }
function lvHasN(hay, words){ var i; for (i = 0; i < words.length; i++) if (hay.indexOf(words[i]) < 0) return false; return true; }
function lvFigCell(r, words){
  var tip = "Exact value: " + lvExact(r[4], r[5]) + "\n" + LIVEDR.rankWords[r[6]] + " · " + lvSrc(r[7], r[8]), t = lvFmt(r[4], r[5]);
  var hit = words && words.some(function(w){ return /\d/.test(w) && lvNorm(t).indexOf(w) > -1; });
  return '<td class="figv' + (r[6] >= 4 ? ' lo' : '') + (r[4] < 0 ? ' neg' : '') + '" title="' + lvAttr(tip) + '">' + (hit ? '<mark>' + t + '</mark>' : t) + '</td>';
}
function lvChips(keys, groups, counts, words){
  /* v22: one box titled "Select Firm Name". Row 1: the four firms with the most figures. Row 2: the drop-down "More Companies" holding every other firm.
     v25: while something is typed in the figures search, the number on each button is the number of matching figures. */
  var top = keys.slice(0, 4), rest = keys.slice(4), inRest = rest.indexOf(LVS.ent) > -1, searching = words.length > 0;
  var h = '<div class="lvbox" id="lvfirms"><h3 class="lvboxh">Select Firm Name</h3><div class="lvfirms" role="group" aria-label="Company and basis">';
  top.forEach(function(k){
    var n = counts.c[k];
    h += '<button class="lvchip' + (k === LVS.ent ? ' on' : '') + (searching && !n ? ' zero' : '') + '" data-lvent="' + lvAttr(k) + '" aria-pressed="' + (k === LVS.ent ? 'true' : 'false') + '">' + esc(lvGroupLabel(groups[k])) + ' <span>' + n + (searching ? (n === 1 ? ' match' : ' matches') : '') + '</span></button>';
  });
  h += '</div>';
  if (rest.length) {
    h += '<div class="lvmore' + (inRest ? ' on' : '') + '"><select id="lvent" class="csel" aria-label="More Companies"><option value="" disabled' + (inRest ? '' : ' selected') + '>More Companies</option>' + rest.map(function(k){
      return '<option value="' + lvAttr(k) + '"' + (k === LVS.ent ? ' selected' : '') + '>' + esc(lvGroupLabel(groups[k])) + ' (' + counts.c[k] + (searching ? (counts.c[k] === 1 ? ' match' : ' matches') : '') + ')</option>';
    }).join("") + '</select></div>';
  }
  return h + '</div>';
}

/* what one company's figures look like: year columns, one line for each figure and scope, and the figures stated for a single date */
function lvFigModel(g){
  var cols = {}, rowMap = {}, other = [];
  g.rows.forEach(function(r){
    var col = lvPeriodCol(r[1]);
    if (!col) { other.push(r); return; }
    cols[col] = true;
    var rk = r[0] + "|" + (g.cls === "other" ? r[3] : "");
    if (!rowMap[rk]) rowMap[rk] = {mi: r[0], scope: g.cls === "other" ? r[3] : "", cells: {}};
    if (!rowMap[rk].cells[col] || r[1].indexOf("FY") === 0) rowMap[rk].cells[col] = r;
  });
  return {cols: Object.keys(cols).sort().reverse(), rowMap: rowMap, other: other};
}
function lvRowName(row){ return LIVEDR.metrics[row.mi][1] + (row.scope && row.scope !== "unspecified" ? " — " + lvTitleCase(row.scope) : ""); }
function lvRowGroup(row){ var gi = lvFigGroupOf(LIVEDR.metrics[row.mi][0]); return {gi: gi, name: gi < LV_FIG_GROUPS.length ? LV_FIG_GROUPS[gi][0] : "Other figures"}; }
/* everything the figures search looks at for one line: its group, its name, the years it has and the values in them */
function lvRowText(row){
  var parts = [lvRowGroup(row).name, lvRowName(row), String(LIVEDR.metrics[row.mi][0]).replace(/_/g, " ")];
  Object.keys(row.cells).forEach(function(c){ var r = row.cells[c]; parts.push(c, lvFmt(r[4], r[5]), String(r[4])); });
  return lvNorm(parts.join(" "));
}
function lvOtherText(r, g){
  return lvNorm(LIVEDR.metrics[r[0]][1] + " " + String(LIVEDR.metrics[r[0]][0]).replace(/_/g, " ") + " " + (g.cls === "other" && r[3] && r[3] !== "unspecified" ? r[3] : "") + " " + r[1] + " " +
    (/^\d{4}-\d{2}-\d{2}$/.test(r[1]) ? lvDay(r[1]) : "") + " " + lvFmt(r[4], r[5]) + " " + r[4]);
}
function lvFigState(){
  var groups = lvGroups(), keys = Object.keys(groups), words = lvFigWords(LVS.fq), counts = {c: {}, all: 0}, best = null;
  keys.sort(function(a, b){ return groups[b].rows.length - groups[a].rows.length; });
  if (keys.length && (!LVS.ent || !groups[LVS.ent])) LVS.ent = lvDefaultGroup(groups);
  keys.forEach(function(k){
    var g = groups[k], n = 0, m;
    if (!words.length) n = g.rows.length;
    else {
      m = lvFigModel(g);
      Object.keys(m.rowMap).forEach(function(rk){ var row = m.rowMap[rk]; if (lvHasN(lvRowText(row), words)) n += Object.keys(row.cells).length; });
      m.other.forEach(function(r){ if (lvHasN(lvOtherText(r, g), words)) n++; });
    }
    counts.c[k] = n; counts.all += n;
    if (k !== LVS.ent && n && (!best || n > counts.c[best])) best = k;
  });
  return {groups: groups, keys: keys, words: words, counts: counts, best: best};
}
function lvFigPane(st){
  var g = st.groups[LVS.ent], words = st.words, searching = words.length > 0, m = lvFigModel(g), h = "", other = m.other, perGroup = {}, rows = 0, total = 0, n0 = st.counts.c[LVS.ent], elseN = st.counts.all - n0;
  var colList = m.cols.slice(0, (LVS.years || searching) ? 12 : 6);   /* a search looks at every year the company has, up to 12 */
  Object.keys(m.rowMap).forEach(function(rk){
    var row = m.rowMap[rk];
    if (!colList.some(function(c){ return row.cells[c]; })) return;
    total++;
    if (searching && !lvHasN(lvRowText(row), words)) return;
    var gr = lvRowGroup(row);
    (perGroup[gr.gi] || (perGroup[gr.gi] = [])).push(row); rows++;
  });
  if (searching) {
    other = other.filter(function(r){ return lvHasN(lvOtherText(r, g), words); });
    h += '<div class="lvphead"><h3>' + esc(lvGroupLabel(g)) + '</h3><span class="mini lvcount">' + rows + ' of ' + total + ' lines' + (other.length ? ' and ' + lvPlural(other.length, "single-date figure") : '') + ' match \u201c' + esc(LVS.fq.trim()) + '\u201d</span></div>';
    if (!n0 && st.best) h += '<p class="lvelse">Nothing for this company matches. <button class="lk" data-lvent="' + lvAttr(st.best) + '">' + lvPlural(st.counts.c[st.best], "match").replace(/matchs$/, "matches") + ' in ' + esc(lvGroupLabel(st.groups[st.best])) + '. Show that company</button></p>';
    else if (!n0) h += '<p class="mini">No company has a figure that matches \u201c' + esc(LVS.fq.trim()) + '\u201d.</p>';
    else if (elseN > 0) h += '<p class="lvelse">' + lvPlural(elseN, "more match").replace(/matchs$/, "matches").replace(/^1 more matches$/, "1 more match") + ' in other companies. The numbers on the company buttons show where.</p>';
  }
  if (rows) {
    h += '<div class="box tw lvfigbox"><table class="lvt lvfig"><thead><tr><th>Figure, ₹ crore unless stated</th>' + colList.map(function(c){ return '<th>' + lvHl(c, words) + '</th>'; }).join("") + '</tr></thead><tbody>';
    Object.keys(perGroup).map(Number).sort(function(a, b){ return a - b; }).forEach(function(gi){
      h += '<tr class="lvg"><th colspan="' + (colList.length + 1) + '">' + lvHl(lvRowGroup(perGroup[gi][0]).name, words) + '</th></tr>';
      perGroup[gi].sort(function(a, b){ return (a.mi - b.mi) || (a.scope < b.scope ? -1 : a.scope > b.scope ? 1 : 0); }).forEach(function(row){
        h += '<tr><th scope="row">' + lvHl(lvRowName(row), words) + '</th>' + colList.map(function(c){ return row.cells[c] ? lvFigCell(row.cells[c], words) : '<td class="nil">–</td>'; }).join("") + '</tr>';
      });
    });
    h += '</tbody></table></div>';
    if (!searching && m.cols.length > 6) h += '<p class="lvyears"><button class="btn alt" data-lvyears="1">' + (LVS.years ? 'Show the latest 6 years only' : 'Show all ' + Math.min(m.cols.length, 12) + ' years') + '</button></p>';
  } else if (!other.length && !searching) h += '<p class="mini">No figures with a financial year for this company.</p>';
  if (other.length) {
    other.sort(function(a, b){ return a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : (a[0] - b[0]); });
    var lim = 400;
    h += '<details class="lvd"' + (searching ? ' open' : '') + '><summary>Figures stated for a single date <span class="pill">' + other.length + '</span></summary><div class="tw"><table class="lvt"><thead><tr><th>Figure</th><th>Date</th><th>Value</th></tr></thead><tbody>' +
      other.slice(0, lim).map(function(r){
        var nm = LIVEDR.metrics[r[0]][1] + (g.cls === "other" && r[3] && r[3] !== "unspecified" ? " — " + lvTitleCase(r[3]) : "");
        return '<tr><th scope="row">' + lvHl(nm, words) + '</th><td>' + lvHl(/^\d{4}-\d{2}-\d{2}$/.test(r[1]) ? lvDay(r[1]) : r[1], words) + '</td>' + lvFigCell(r, words) + '</tr>';
      }).join("") + '</tbody></table></div>' +
      (other.length > lim ? '<p class="mini">The first ' + lim + ' of ' + other.length + ' are listed here.</p>' : "") + '</details>';
  }
  return h + '<p class="mini lvfoot">Each figure is shown once, from the best source: Zoho Books, then audited accounts, then other official papers, then live sites, then papers provided earlier. Hover over a figure for its exact value, paper and page. Figures in lighter type come from live sites or papers provided earlier.</p>';
}
function lvFigures(){
  var st = lvFigState();
  if (!st.keys.length) return '<p class="mini">No figures have been stored yet.</p>';
  return '<div id="lvfirmbox">' + lvChips(st.keys, st.groups, st.counts, st.words) + '</div>' +
    '<div class="tools"><input type="search" id="lvfq" placeholder="Search the figures, for example revenue or a year" aria-label="Search the figures" value="' + lvAttr(LVS.fq) + '"></div>' +
    '<div id="lvfigpane">' + lvFigPane(st) + '</div>';
}
function lvPaintFig(){   /* the search box itself stays, so typing is not interrupted */
  var st = lvFigState(), a = lvEl("lvfirmbox"), b = lvEl("lvfigpane");
  if (!st.keys.length) return;
  if (a) a.innerHTML = lvChips(st.keys, st.groups, st.counts, st.words);
  if (b) b.innerHTML = lvFigPane(st);
}

/* ---- search helpers ---- */
function lvWords(q){ return String(q || "").toLowerCase().split(/\s+/).filter(function(w){ return w.length > 1; }); }
function lvHas(hay, words){ var i; hay = hay.toLowerCase(); for (i = 0; i < words.length; i++) if (hay.indexOf(words[i]) < 0) return false; return true; }
function lvHl(text, words){
  var out = esc(text), ws = words.filter(function(w){ return !/^(amp|lt|gt|quot)$/.test(w); });
  if (!ws.length) return out;
  try { return out.replace(new RegExp("(" + ws.map(function(w){ return esc(w).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }).join("|") + ")", "gi"), "<mark>$1</mark>"); }
  catch (e) { return out; }
}
function lvNoteMatches(n, words){ return !words.length || lvHas(n[0] + " " + (LIVEDR.nm[n[1]] || ""), words); }

/* ---- Written details ---- */
function lvTxtCounts(){
  var words = lvWords(LVS.q), c = [], all = 0;
  LIVEDR.topics.forEach(function(t, i){
    var n = words.length ? t[4].filter(function(x){ return lvNoteMatches(x, words); }).length : t[3];
    c.push(n); all += n;
  });
  return {c: c, all: all, words: words};
}
function lvTxtSide(){
  var k = lvTxtCounts(), h = "";
  if (k.words.length) h += '<button class="lvitem' + (LVS.topic === -1 ? ' on' : '') + '" data-lvtopic="-1"><span>All chapters</span><em>' + k.all + '</em></button>';
  LIVEDR.topics.forEach(function(t, i){
    h += '<button class="lvitem' + (LVS.topic === i ? ' on' : '') + (k.words.length && !k.c[i] ? ' zero' : '') + '" data-lvtopic="' + i + '"><span>' + esc(t[1]) + '</span><em>' + k.c[i] + '</em></button>';
  });
  return h;
}
function lvStatement(n, words, showPaper){
  return '<div class="lvrow"><p>' + lvHl(n[0], words) + '</p><span class="lvmeta">' + (n[2] ? '<span class="lvpg">p. ' + esc(n[2]) + '</span>' : '') +
    (n[3] > 1 ? '<span class="lvalso">also in ' + (n[3] - 1) + ' more</span>' : '') + (showPaper ? '<span class="lvfrom">' + esc(LIVEDR.nm[n[1]] || "Unnamed paper") + '</span>' : '') + '</span></div>';
}
function lvTxtPane(){
  var k = lvTxtCounts(), words = k.words, h = "", t, notes, groups = {}, order = [], shown, left;
  if (LVS.topic === -1 && !words.length) LVS.topic = 0;
  if (LVS.topic === -1) {
    var flat = [];
    LIVEDR.topics.forEach(function(tt){ tt[4].forEach(function(n){ if (lvNoteMatches(n, words)) flat.push([tt, n]); }); });
    h = '<div class="lvphead"><h3>All chapters</h3><span class="mini">' + lvPlural(flat.length, "match").replace(/matchs?$/, flat.length === 1 ? "match" : "matches") + '</span></div>';
    flat.slice(0, LVS.flat).forEach(function(x){ h += '<div class="lvcard lvflat"><span class="pill">' + esc(x[0][1]) + '</span>' + lvStatement(x[1], words, true) + '</div>'; });
    if (flat.length > LVS.flat) h += '<p><button class="btn alt" data-lvmore="flat">Show ' + Math.min(40, flat.length - LVS.flat) + ' more (' + (flat.length - LVS.flat) + ' left)</button></p>';
    return h;
  }
  t = LIVEDR.topics[LVS.topic];
  if (!t) return "";
  notes = t[4].filter(function(n){ return lvNoteMatches(n, words); });
  notes.forEach(function(n){
    var key = n[1];
    if (!groups[key]) { groups[key] = []; order.push(key); }
    groups[key].push(n);
  });
  order.sort(function(a, b){ return (groups[b].length - groups[a].length) || ((LIVEDR.nm[a] || "") < (LIVEDR.nm[b] || "") ? -1 : 1); });
  h = '<div class="lvphead"><h3>' + esc(t[1]) + '</h3><span class="mini">DRHP: ' + esc(t[2]) + '</span><span class="mini lvcount">' + (words.length ? notes.length + ' of ' : '') + t[3] + ' statements from ' + lvPlural(order.length, "paper") + '</span></div>';
  if (words.length && k.all > k.c[LVS.topic]) h += '<p class="lvelse"><button class="lk" data-lvtopic="-1">' + (k.all - k.c[LVS.topic]) + ' more matches in other chapters. Search all chapters</button></p>';
  if (!order.length) return h + '<p class="mini">Nothing in this chapter matches “' + esc(LVS.q) + '”.</p>';
  shown = order.slice(0, LVS.papers);
  shown.forEach(function(key){
    var list = groups[key];
    h += '<section class="lvpaper"><header><b>' + esc(LIVEDR.nm[key] || "Unnamed paper") + '</b><span class="pill">' + lvPlural(list.length, "statement") + '</span></header>' +
      list.map(function(n){ return lvStatement(n, words, false); }).join("") + '</section>';
  });
  left = order.length - shown.length;
  if (left > 0) h += '<p><button class="btn alt" data-lvmore="papers">Show ' + Math.min(8, left) + ' more papers (' + left + ' left)</button></p>';
  if (!words.length && t[3] > t[4].length) h += '<p class="mini">The first ' + t[4].length + ' of ' + t[3] + ' statements are listed here.</p>';
  return h;
}
function lvTxt(){
  if (!LIVEDR.topics.length) return '<p class="mini">No written details have been stored yet.</p>';
  if (LVS.topic === null || LVS.topic === undefined) LVS.topic = 0;
  return '<p class="lede lvlede">Statements taken from the papers, each checked against the page it came from. Choose a chapter from the list; the statements are grouped under the paper they were read from, with the page.</p>' +
    '<div class="tools"><input type="search" id="lvq" placeholder="Search all written details, for example a bank, a project or a date" aria-label="Search the written details" value="' + lvAttr(LVS.q) + '"></div>' +
    '<div class="lvsplit" id="lvsplit"><div class="lvside" id="lvside" role="group" aria-label="DRHP chapters">' + lvTxtSide() + '</div><div class="lvpane" id="lvpane">' + lvTxtPane() + '</div></div>';
}

/* ---- Registers ---- */
function lvRegText(x){
  var a = x[5] || {}, parts = [x[0], x[1], /^\d{4}-\d{2}-\d{2}$/.test(x[1]) ? lvDay(x[1]) : "", x[3], x[4], x[2] == null ? "" : lvFmt(x[2], "cr") + " " + x[2], LIVEDR.nm[x[6]] || ""];
  Object.keys(a).forEach(function(k){ parts.push(a[k]); });
  return parts.join(" ");
}
function lvRegCounts(){
  var words = lvWords(LVS.rq), c = [];
  LIVEDR.regs.forEach(function(r){ c.push(words.length ? r[3].filter(function(x){ return lvHas(lvRegText(x), words); }).length : r[2]); });
  return {c: c, words: words};
}
function lvRegSide(){
  var k = lvRegCounts(), h = "";
  LIVEDR.regs.forEach(function(r, i){
    h += '<button class="lvitem' + (LVS.reg === i ? ' on' : '') + (k.words.length && !k.c[i] ? ' zero' : '') + '" data-lvreg="' + i + '"><span>' + esc(r[1]) + '</span><em>' + k.c[i] + '</em></button>';
  });
  return h;
}
function lvCard(x, words){
  var a = x[5] || {}, keys = Object.keys(a).slice(0, 6), date = /^\d{4}-\d{2}-\d{2}$/.test(x[1]) ? lvDay(x[1]) : x[1], st = x[3] || "";
  var h = '<article class="lvcard"><h4>' + lvHl(x[0], words) + '</h4><div class="lvtags">';
  if (date) h += '<span class="pill">' + esc(date) + '</span>';
  if (st) h += '<span class="pill' + (/in force|valid|active|current|subsisting|operational|renewed|live/i.test(st) ? ' ok' : '') + '">' + lvHl(st, words) + '</span>';
  if (x[2] != null) h += '<span class="pill info">₹ ' + lvFmt(x[2], "cr") + ' Cr</span>';
  h += '</div>';
  if (x[4]) h += '<p class="lvparties">' + lvHl(x[4], words) + '</p>';
  if (keys.length) h += '<dl class="lvdl">' + keys.map(function(k){ return '<dt>' + esc(k.replace(/_/g, " ")) + '</dt><dd>' + lvHl(a[k], words) + '</dd>'; }).join("") + '</dl>';
  return h + '<small class="lvsrc">' + esc(lvSrc(x[6], x[7])) + '</small></article>';
}
function lvRegPane(){
  var r = LIVEDR.regs[LVS.reg], words = lvWords(LVS.rq), list, h;
  if (!r) return "";
  list = r[3].filter(function(x){ return !words.length || lvHas(lvRegText(x), words); });
  h = '<div class="lvphead"><h3>' + esc(r[1]) + '</h3><span class="mini lvcount">' + (words.length ? list.length + ' of ' : '') + r[2] + ' entries</span></div>';
  if (!list.length) return h + '<p class="mini">Nothing in this register matches “' + esc(LVS.rq) + '”.</p>';
  h += '<div class="lvgrid">' + list.slice(0, LVS.rn).map(function(x){ return lvCard(x, words); }).join("") + '</div>';
  if (list.length > LVS.rn) h += '<p><button class="btn alt" data-lvmore="reg">Show ' + Math.min(12, list.length - LVS.rn) + ' more (' + (list.length - LVS.rn) + ' left)</button></p>';
  if (!words.length && r[2] > r[3].length) h += '<p class="mini">The first ' + r[3].length + ' of ' + r[2] + ' are listed here.</p>';
  return h;
}
function lvRegs(){
  if (!LIVEDR.regs.length) return '<p class="mini">No register entries have been stored yet.</p>';
  if (LVS.reg === null || LVS.reg === undefined || !LIVEDR.regs[LVS.reg]) LVS.reg = 0;
  return '<p class="lede lvlede">Loans, guarantees, charges, approvals, properties, insurance, contracts and people, as read from the papers. Choose a register from the list; each entry is a card.</p>' +
    '<div class="tools"><input type="search" id="lvrq" placeholder="Search the registers, for example a lender, an amount or a date" aria-label="Search the registers" value="' + lvAttr(LVS.rq) + '"></div>' +
    '<div class="lvsplit" id="lvsplit"><div class="lvside" id="lvside" role="group" aria-label="Registers">' + lvRegSide() + '</div><div class="lvpane" id="lvpane">' + lvRegPane() + '</div></div>';
}

/* ---- the tab ---- */
function lvRoot(){
  var p = LIVEDR.prog, n = LIVEDR.n;
  function tile(sub, num, label){ return '<button class="lvtile' + (LVS.sub === sub ? ' on' : '') + '" data-lvsub="' + sub + '" aria-pressed="' + (LVS.sub === sub) + '"><strong>' + num + '</strong><span>' + label + '</span></button>'; }
  var h = '<div class="lvbox" id="lvtype"><h3 class="lvboxh">Select Data type</h3><div class="lvtiles"><div class="lvtile static"><strong>' + p.doneDirect + ' <small>/ ' + p.direct + '</small></strong><span>data-room files read</span></div>' +
    tile("fig", n.figures, "figures") + tile("txt", n.notes, "written details") + tile("reg", n.registers, "register entries") + '</div></div>';
  return h + '<div class="lvbody2">' + (LVS.sub === "txt" ? lvTxt() : LVS.sub === "reg" ? lvRegs() : lvFigures()) + '</div>';
}
function vLive(){
  var h = '<h2>Data Room</h2>';
  if (!LIVEDR) {
    return h + '<p class="lede">This tab fills itself from the daily read of the IPO data room. The first data file has not been published yet. It appears here after the next run of the data room reader (Actions, Data room ingest).</p>';
  }
  return h + '<p class="lede">What the daily read of the Project Inferno data room has found so far. It updates by itself after every run. Last change: <b>' + esc(lvWhen(LIVEDR.at)) + '</b>. Choose a part below.</p><div id="lvroot">' + lvRoot() + '</div>';
}
function lvPaint(){ var r = lvEl("lvroot"); if (r) r.innerHTML = lvRoot(); }
function lvPaintPane(){
  var s = lvEl("lvside"), p = lvEl("lvpane");
  if (s) s.innerHTML = LVS.sub === "txt" ? lvTxtSide() : lvRegSide();
  if (p) p.innerHTML = LVS.sub === "txt" ? lvTxtPane() : lvRegPane();
}
function lvToTop(){
  var e = lvEl("lvsplit");
  if (e && e.getBoundingClientRect().top < 0) e.scrollIntoView({block: "start"});
}

/* ---------- the Internal tab (last in the list, small) ---------- */
function vInternal(){
  var h = '<div class="lvint"><h2>Internal</h2><p class="mini">Not for presentation. This page holds what the daily read of the data room flagged, with the legal and tax entries and the open items. It is not used by any other tab.</p>';
  if (!LIVEDR) return h + '<p class="mini">Nothing has been published yet.</p></div>';
  var x = LIVEDR.internal, i, byKind = {};
  h += '<div class="sec" style="margin-top:18px"><h3>Flags (' + x.flags.length + ')</h3>';
  if (!x.flags.length) h += '<p class="mini">None.</p>';
  x.flags.forEach(function(f){ (byKind[f[0]] || (byKind[f[0]] = [])).push(f); });
  Object.keys(byKind).forEach(function(k){
    h += '<details><summary>' + esc(k) + ' (' + byKind[k].length + ')</summary><ul>' + byKind[k].map(function(f){
      return '<li>' + esc(f[1]) + '<br><span class="mini">' + esc(f[2]) + (f[4] ? ', p.' + f[4] : "") + ' · ' + esc(f[3]) + '</span></li>';
    }).join("") + '</ul></details>';
  });
  h += '</div>';
  if (x.legal.length) {
    h += '<div class="sec"><h3>Legal and tax entries (' + x.legal.length + ')</h3><details><summary>Show</summary><div class="tw"><table class="lvt"><tr><th>Kind</th><th>Item</th><th>Date</th><th>₹ Cr</th><th>Status</th><th>Paper</th></tr>' +
      x.legal.map(function(r){ return '<tr><td>' + esc(r[0]) + '</td><td>' + esc(r[1]) + (r[5] ? '<br><small>' + esc(r[5]) + '</small>' : "") + '</td><td>' + esc(r[2]) + '</td><td class="figv">' + (r[3] == null ? "" : lvNum(r[3], "cr")) + '</td><td>' + esc(r[4]) + '</td><td><small>' + esc(lvSrc(r[7], r[8])) + '</small></td></tr>'; }).join("") +
      '</table></div></details></div>';
  }
  if (x.notes.length) {
    h += '<div class="sec"><h3>Notes about disputes, tax and risk (' + x.notes.length + ')</h3><details><summary>Show</summary><ul>' + x.notes.map(function(n){
      return '<li><span class="pill">' + esc(n[0]) + '</span> ' + esc(n[1]) + '<br><span class="mini">' + esc(lvSrc(n[2], n[3])) + '</span></li>';
    }).join("") + '</ul></details></div>';
  }
  h += '<div class="sec"><h3>Open items (' + x.openTotal + ')</h3><ul>' + x.open.map(function(o){ return '<li>' + o[1] + ' × ' + esc(o[0]) + '</li>'; }).join("") + '</ul></div></div>';
  return h;
}

/* ---------- events ---------- */
document.addEventListener("change", function(e){
  var t = e.target;
  if (t && t.id === "lvent" && t.value) { LVS.ent = t.value; lvPaint(); }
});
document.addEventListener("input", function(e){
  var t = e.target;
  if (!t) return;
  if (t.id === "lvq") { LVS.q = t.value; LVS.papers = 8; LVS.flat = 40; if (!lvWords(LVS.q).length && LVS.topic === -1) LVS.topic = 0; lvPaintPane(); }
  else if (t.id === "lvrq") { LVS.rq = t.value; LVS.rn = 12; lvPaintPane(); }
  else if (t.id === "lvfq") { LVS.fq = t.value; lvPaintFig(); }
});
document.addEventListener("click", function(e){
  var b = e.target && e.target.closest ? e.target.closest("[data-lvsub],[data-lvent],[data-lvyears],[data-lvtopic],[data-lvreg],[data-lvmore]") : null;
  if (!b) return;
  if (b.getAttribute("data-lvsub") !== null) { LVS.sub = b.getAttribute("data-lvsub"); LVS.papers = 8; LVS.flat = 40; LVS.rn = 12; lvPaint(); }
  else if (b.getAttribute("data-lvent") !== null) { LVS.ent = b.getAttribute("data-lvent"); lvPaint(); }
  else if (b.getAttribute("data-lvyears") !== null) { LVS.years = !LVS.years; lvPaint(); }
  else if (b.getAttribute("data-lvtopic") !== null) { LVS.topic = +b.getAttribute("data-lvtopic"); LVS.papers = 8; LVS.flat = 40; lvPaintPane(); lvToTop(); }
  else if (b.getAttribute("data-lvreg") !== null) { LVS.reg = +b.getAttribute("data-lvreg"); LVS.rn = 12; lvPaintPane(); lvToTop(); }
  else if (b.getAttribute("data-lvmore") !== null) {
    var w = b.getAttribute("data-lvmore");
    if (w === "papers") LVS.papers += 8; else if (w === "flat") LVS.flat += 40; else LVS.rn += 12;
    lvPaintPane();
  }
});
