/* LIVE LAYER (added in v17): everything on the page that comes from the daily read of the data room.

   The data room reader (the pipeline folder of this repository) saves its result in live/data.js after every run: window.LIVE_DATA.
   Until that file exists, or when it cannot be loaded, this file does nothing and every tab shows what it showed before.

   What it adds
   - the Data room tab: figures by company and year, written details by DRHP chapter, and the registers (loans, guarantees, approvals ...)
   - live file counts on Drive sync, Checklist status and Start here (the saved snapshot of 23 Oct is used only when there is no feed)
   - "found in the data room" hints on the Documents and data tab, and a button that ticks the items that were found
   - a few figures on the Figures tab, when the data room holds a better source than the page (see LV_FIG_MAP)
   - the Internal tab, last in the list and small: red flags, legal and tax entries, notes about disputes and tax, open items.
     NOTHING of that is shown in any other view. */

var LIVEDR = (window.LIVE_DATA && window.LIVE_DATA.f === 1) ? window.LIVE_DATA : null;
var LVS = {ent: null, q: ""};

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
function lvNum(v, unit){
  if (typeof v !== "number") return esc(String(v));
  var a = Math.abs(v);
  if (unit === "cr") return figFmt(v, a >= 1 ? 2 : (a >= 0.01 ? 4 : 6)).replace(/(\.\d*?)0+$/, "$1").replace(/\.$/, "");
  if (unit === "%") return String(Math.round(v * 100) / 100) + "%";
  if (unit === "rs") return "₹" + figFmt(v, v % 1 ? 2 : 0);
  if (unit === "#") return figFmt(v, 0);
  return figFmt(v, v % 1 ? 2 : 0);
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
function liveDriveFolders(){
  if (!LIVEDR || typeof SNAPF === "undefined") return null;
  if (LV_FOLDERS) return LV_FOLDERS;
  var live = {}, all = {}, snapBy = {}, subs = {}, out = [];
  function addPath(p){ var parts = String(p).split("/"), k, q; for (k = 1; k <= parts.length; k++) { q = parts.slice(0, k).join("/"); if (q) all[q] = true; } }
  LIVEDR.folders.forEach(function(a){ live[a[0]] = a; if (a[0]) addPath(a[0]); });
  SNAPF.forEach(function(f){ snapBy[f.p] = f; addPath(f.p); });
  Object.keys(all).forEach(function(q){ var i = q.lastIndexOf("/"); if (i > 0) { var par = q.slice(0, i); subs[par] = (subs[par] || 0) + 1; } });
  Object.keys(all).sort().forEach(function(q){
    var l = live[q], s = snapBy[q];
    out.push({p: q, id: s ? s.id : null, f: l ? l[1] : 0, r: l ? l[2] : 0, s: subs[q] || 0, m: l ? (l[3] || null) : null});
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

/* ---------- the Data room tab ---------- */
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
  var e = LIVEDR.ent[g.ei] || "(company not named)";
  return e + " · " + (g.cls === "other" ? "loans, holdings and other figures" : g.cls);
}
function lvDefaultGroup(groups){
  var best = null, k, g;
  for (k in groups) {
    g = groups[k];
    var score = g.rows.length + (/rays power experts/i.test(LIVEDR.ent[g.ei] || "") ? (g.cls === "standalone" ? 100000 : 0) : 0);
    if (!best || score > best.score) best = {k: k, score: score};
  }
  return best ? best.k : null;
}
function lvFigCell(r){
  return '<td class="figv" title="' + esc(LIVEDR.rankWords[r[6]] + " · " + lvSrc(r[7], r[8])) + '">' + lvNum(r[4], r[5]) + '</td>';
}
function lvFigures(){
  var groups = lvGroups(), keys = Object.keys(groups);
  if (!keys.length) return '<p class="mini">No figures have been stored yet.</p>';
  keys.sort(function(a, b){ return groups[b].rows.length - groups[a].rows.length; });
  if (!LVS.ent || !groups[LVS.ent]) LVS.ent = lvDefaultGroup(groups);
  var g = groups[LVS.ent], cols = {}, rowMap = {}, rowOrder = [], other = [], h;
  g.rows.forEach(function(r){
    var col = lvPeriodCol(r[1]);
    if (!col) { other.push(r); return; }
    cols[col] = true;
    var rk = r[0] + "|" + (g.cls === "other" ? r[3] : "");
    if (!rowMap[rk]) { rowMap[rk] = {mi: r[0], scope: g.cls === "other" ? r[3] : "", cells: {}}; rowOrder.push(rk); }
    if (!rowMap[rk].cells[col] || r[1].indexOf("FY") === 0) rowMap[rk].cells[col] = r;
  });
  var colList = Object.keys(cols).sort().reverse().slice(0, 12);
  h = '<div class="tools"><label class="lvsel">Company and basis <select id="lvent" class="csel">' + keys.map(function(k){
    return '<option value="' + esc(k) + '"' + (k === LVS.ent ? " selected" : "") + '>' + esc(lvGroupLabel(groups[k])) + ' (' + groups[k].rows.length + ')</option>';
  }).join("") + '</select></label></div>';
  if (rowOrder.length) {
    h += '<div class="box tw"><table class="lvt"><tr><th>Figure</th>' + colList.map(function(c){ return '<th>' + esc(c) + '</th>'; }).join("") + '</tr>';
    rowOrder.sort(function(a, b){ var x = rowMap[a], y = rowMap[b]; return (x.mi - y.mi) || (x.scope < y.scope ? -1 : x.scope > y.scope ? 1 : 0); });
    rowOrder.forEach(function(rk){
      var row = rowMap[rk], name = LIVEDR.metrics[row.mi][1] + (row.scope && row.scope !== "unspecified" ? " — " + lvTitleCase(row.scope) : "");
      h += '<tr><td><b>' + esc(name) + '</b></td>' + colList.map(function(c){ return row.cells[c] ? lvFigCell(row.cells[c]) : '<td class="mini">·</td>'; }).join("") + '</tr>';
    });
    h += '</table></div>';
  }
  if (other.length) {
    other.sort(function(a, b){ return a[1] < b[1] ? 1 : a[1] > b[1] ? -1 : (a[0] - b[0]); });
    var lim = 400;
    h += '<details class="lvd"><summary>Figures stated for a single date (' + other.length + ')</summary><div class="tw"><table class="lvt"><tr><th>Figure</th><th>Date</th><th>Value</th></tr>' +
      other.slice(0, lim).map(function(r){
        var nm = LIVEDR.metrics[r[0]][1] + (g.cls === "other" && r[3] && r[3] !== "unspecified" ? " — " + lvTitleCase(r[3]) : "");
        return '<tr><td>' + esc(nm) + '</td><td>' + esc(/^\d{4}-\d{2}-\d{2}$/.test(r[1]) ? lvDay(r[1]) : r[1]) + '</td>' + lvFigCell(r) + '</tr>';
      }).join("") + '</table></div>' +
      (other.length > lim ? '<p class="mini">The first ' + lim + ' of ' + other.length + ' are listed here.</p>' : "") + '</details>';
  }
  return h + '<p class="mini">Money in ₹ crore, shares in numbers, rates in % a year. Each figure is shown once, from the best source: Zoho Books, then audited accounts, then other official papers, then live sites, then papers provided earlier. Hover over a figure to see the paper and page.</p>';
}
function lvTopics(){
  if (!LIVEDR.topics.length) return '<p class="mini">No written details have been stored yet.</p>';
  return '<div class="tools"><input type="search" id="lvq" placeholder="Search the written details" aria-label="Search the written details" value="' + esc(LVS.q) + '"></div>' +
    '<div id="lvres">' + lvTopicBody() + '</div>';
}
function lvNoteHtml(n){
  return '<li>' + esc(n[0]) + '<small>' + esc(lvSrc(n[1], n[2])) + (n[3] > 1 ? ' · stated in ' + n[3] + ' papers' : '') + '</small></li>';
}
function lvTopicBody(){
  var q = LVS.q.trim().toLowerCase(), h = "";
  if (q.length >= 2) {
    var hits = [];
    LIVEDR.topics.forEach(function(t){ t[4].forEach(function(n){ if (n[0].toLowerCase().indexOf(q) > -1 || (LIVEDR.nm[n[1]] || "").toLowerCase().indexOf(q) > -1) hits.push([t[1], n]); }); });
    h = '<p class="mini">' + hits.length + (hits.length === 1 ? " match" : " matches") + (hits.length > 60 ? ", the first 60 are shown" : "") + '.</p><ul class="lvl">' +
      hits.slice(0, 60).map(function(x){ return '<li><span class="pill">' + esc(x[0]) + '</span> ' + esc(x[1][0]) + '<small>' + esc(lvSrc(x[1][1], x[1][2])) + '</small></li>'; }).join("") + '</ul>';
    return h;
  }
  LIVEDR.topics.forEach(function(t, i){
    h += '<details class="lvd" data-lvt="' + i + '"><summary>' + esc(t[1]) + ' <span class="pill">' + t[3] + '</span> <small class="mini">DRHP: ' + esc(t[2]) + '</small></summary><div class="lvbody"></div></details>';
  });
  return h;
}
function lvFillTopic(d){
  var i = +d.getAttribute("data-lvt"), t = LIVEDR.topics[i], body = d.querySelector(".lvbody");
  if (!t || !body || body.getAttribute("data-done")) return;
  var shown = +body.getAttribute("data-n") || 0, step = 25, next = t[4].slice(shown, shown + step);
  var ul = body.querySelector("ul");
  if (!ul) { body.innerHTML = '<ul class="lvl"></ul><p class="more"></p>'; ul = body.querySelector("ul"); }
  ul.insertAdjacentHTML("beforeend", next.map(lvNoteHtml).join(""));
  shown += next.length; body.setAttribute("data-n", shown);
  var more = body.querySelector(".more");
  more.innerHTML = shown < t[4].length ? '<button class="lk" data-lvnext="' + i + '">Show ' + Math.min(step, t[4].length - shown) + ' more (' + (t[3] - shown) + ' left)</button>' : (t[3] > t[4].length ? '<span class="mini">The first ' + t[4].length + ' of ' + t[3] + ' are listed here.</span>' : "");
}
function lvRegs(){
  if (!LIVEDR.regs.length) return '<p class="mini">No register entries have been stored yet.</p>';
  return LIVEDR.regs.map(function(r, i){
    return '<details class="lvd" data-lvr="' + i + '"><summary>' + esc(r[1]) + ' <span class="pill">' + r[2] + '</span></summary><div class="lvbody tw"></div></details>';
  }).join("");
}
function lvFillReg(d){
  var i = +d.getAttribute("data-lvr"), r = LIVEDR.regs[i], body = d.querySelector(".lvbody");
  if (!r || !body || body.getAttribute("data-done")) return;
  var shown = +body.getAttribute("data-n") || 0, step = 30, next = r[3].slice(shown, shown + step);
  var tb = body.querySelector("tbody");
  if (!tb) { body.innerHTML = '<table class="lvt"><thead><tr><th>Item</th><th>Date</th><th>₹ Cr</th><th>Status</th><th>Details</th><th>Paper</th></tr></thead><tbody></tbody></table><p class="more"></p>'; tb = body.querySelector("tbody"); }
  tb.insertAdjacentHTML("beforeend", next.map(function(x){
    var det = Object.keys(x[5] || {}).slice(0, 4).map(function(k){ return '<span class="mini">' + esc(k.replace(/_/g, " ")) + ':</span> ' + esc(x[5][k]); }).join("<br>");
    return '<tr><td><b>' + esc(x[0]) + '</b>' + (x[4] ? '<br><small>' + esc(x[4]) + '</small>' : "") + '</td><td>' + esc(/^\d{4}-\d{2}-\d{2}$/.test(x[1]) ? lvDay(x[1]) : x[1]) + '</td><td class="figv">' + (x[2] == null ? "" : lvNum(x[2], "cr")) + '</td><td>' + esc(x[3]) + '</td><td>' + det + '</td><td><small>' + esc(lvSrc(x[6], x[7])) + '</small></td></tr>';
  }).join(""));
  shown += next.length; body.setAttribute("data-n", shown);
  var more = body.querySelector(".more");
  more.innerHTML = shown < r[3].length ? '<button class="lk" data-lvnextr="' + i + '">Show ' + Math.min(step, r[3].length - shown) + ' more</button>' : (r[2] > r[3].length ? '<span class="mini">The first ' + r[3].length + ' of ' + r[2] + ' are listed here.</span>' : "");
}
function vLive(){
  var h = '<h2>Data room</h2>';
  if (!LIVEDR) {
    return h + '<p class="lede">This tab fills itself from the daily read of the IPO data room. The first data file has not been published yet. It appears here after the next run of the data room reader (Actions, Data room ingest).</p>';
  }
  var p = LIVEDR.prog, n = LIVEDR.n;
  h += '<p class="lede">What the daily read of the Project Inferno data room has found so far: figures with their year and source, the written details of the papers under the DRHP chapter they belong to, and the registers. It updates by itself after every run. Last change: <b>' + esc(lvWhen(LIVEDR.at)) + '</b>.</p>' +
    '<div class="stats" style="grid-template-columns:repeat(4,minmax(0,1fr))"><div><strong>' + p.doneDirect + ' / ' + p.direct + '</strong><span>data-room files read</span></div><div><strong>' + n.figures + '</strong><span>figures</span></div><div><strong>' + n.notes + '</strong><span>written details</span></div><div><strong>' + n.registers + '</strong><span>register entries</span></div></div>';
  h += '<div class="sec"><h2>Figures</h2>' + lvFigures() + '</div>';
  h += '<div class="sec"><h2>Written details by DRHP chapter</h2><p class="lede">Statements taken from the papers, each checked against the page it came from. Open a chapter to read them; the paper and page are under each line.</p>' + lvTopics() + '</div>';
  h += '<div class="sec"><h2>Registers</h2><p class="lede">Loans, guarantees, charges, approvals, properties, insurance, contracts and people, as read from the papers.</p><div class="box">' + lvRegs() + '</div></div>';
  return h;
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
  if (t && t.id === "lvent") { LVS.ent = t.value; render(false); }
});
document.addEventListener("input", function(e){
  var t = e.target;
  if (t && t.id === "lvq") {
    LVS.q = t.value;
    var box = document.getElementById("lvres");
    if (box) { box.innerHTML = lvTopicBody(); }
  }
});
document.addEventListener("toggle", function(e){
  var d = e.target;
  if (!d || !d.open || !d.getAttribute) return;
  if (d.getAttribute("data-lvt") !== null) lvFillTopic(d);
  else if (d.getAttribute("data-lvr") !== null) lvFillReg(d);
}, true);
document.addEventListener("click", function(e){
  var b = e.target && e.target.closest ? e.target.closest("button[data-lvnext],button[data-lvnextr]") : null;
  if (!b) return;
  var d;
  if (b.getAttribute("data-lvnext") !== null) { d = document.querySelector('details[data-lvt="' + b.getAttribute("data-lvnext") + '"]'); if (d) lvFillTopic(d); }
  else if (b.getAttribute("data-lvnextr") !== null) { d = document.querySelector('details[data-lvr="' + b.getAttribute("data-lvnextr") + '"]'); if (d) lvFillReg(d); }
});
