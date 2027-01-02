/* SELECT SECTIONS (added in v22)

   The long tabs show one section at a time, like DRHP data. A "Select Sections" table (4 columns, one cell per section) sits under the
   introduction of the tab; the first section is open when the tab opens, and a click on any cell shows that section and hides the one before.

   How it works: nothing is written twice. Each tab is still written as before, as a heading, an introduction and then blocks that start with
   <div class="sec">. When the tab is drawn, render() in app.js passes the page through secApply() below, which finds those blocks, builds the
   table from their headings and keeps only the chosen block on the page. Anything outside the blocks (the heading, the introduction, stat
   tiles, notes) stays on the page whichever section is chosen.

   To add a section to one of these tabs: write one more <div class="sec"><h2>Title</h2>...</div> block in the tab. It appears in the table
   by itself, with its title as the cell text. To give a cell a shorter text, add the title and the short text to "labels" below.
   To put another tab on this system: add one entry to SEC_TABS with its tab id.

   The DRHP data tab uses the same system (v25): its sections are written with ddSec() in js/views/drhp-data.js and it sets its cell texts in SEC_TABS.drhpd.

   SEARCH THIS TAB (added in v24): a search box sits right under the Select Sections table. Typing looks through every section of the tab at
   once, as well as the introduction and the notes at the end. Each match is shown as a card with the words found highlighted, the section it
   came from and a "Show in section" button that opens that section and flashes the exact line. Nothing is written twice and nothing needs
   adding for a new section: the search reads whatever the tab draws. It matches every word typed (two letters or more, any order, commas in
   numbers ignored). The text searched is each table row (with its column headings), point, note, sub-heading and tile. */

var SEC_TABS = {
  drhpd: {labels: {}},   /* DRHP data: the cell texts are filled in by js/views/drhp-data.js from its DD_CHIPS list */
  peers: {labels: {
    "Bankers: track record and what to probe": "Bankers: track record",
    "Aftermarket record, 8 of 19 deals": "Aftermarket record",
    "Competing issues in the pipeline": "Competing issues",
    "What the filings have in common": "What the filings have in common",
    "How RPEL compares with the closest peer": "RPEL against the closest peer"
  }},
  order: {labels: {
    "Order book figures in use": "Order book figures in use",
    "By park, total price": "By park",
    "MIS targets and outlook": "MIS targets and outlook"
  }},
  facts: {labels: {
    "Top customer and supplier, FY26": "Top customer and supplier",
    "Ownership, Board and advisers": "Ownership and Board",
    "BESS factory (RPE Technologies)": "BESS factory",
    "Debt (Zoho Books, unaudited)": "Debt",
    "Items that could change the story": "Items that could change the story",
    "Ready answers to reuse": "Ready answers",
    "Use of proceeds, draft": "Use of proceeds"
  }},
  audit: {labels: {
    "Profit and loss, FY25 and FY26": "Profit and loss",
    "Revenue by type, FY26": "Revenue by type",
    "Larger cost lines, FY26": "Larger cost lines",
    "Customers and suppliers, FY26": "Customers and suppliers",
    "FY27 so far, 1 April to 21 October 2026": "FY27 so far",
    "Group entities in Zoho Books, 21 October 2026": "Group entities"
  }},
  plan: {labels: {
    "FY27 revenue against the targets in use": "FY27 revenue against targets",
    "Operation and maintenance income": "O&amp;M income",
    "What only management can settle": "Only management can settle"
  }},
  prep: {labels: {
    "Accounting and audit points to prepare": "Accounting and audit points"
  }},
  figs: {labels: {
    "FY27 so far (Zoho Books, standalone, unaudited)": "FY27 so far",
    "FY26 (Zoho Books, standalone)": "FY26 standalone",
    "FY26 consolidated (audited accounts, report of 8 Sep 2026)": "FY26 consolidated",
    "Balance sheet on 21 Oct 2026 (Zoho Books)": "Balance sheet, 21 Oct 2026",
    "Order book (MIS dashboard, 21 Oct 2026)": "Order book",
    "Shares, promoters and the last private round (Final DRHP)": "Shares and promoters",
    "Contingent liabilities (audited accounts, Note 28(i), 31 Mar 2026)": "Contingent liabilities"
  }}
};

var SEC_SEL = {};     /* tab id -> title of the section last chosen on it */
var SEC_NOW = null;   /* what is on the page now: {tab, parts, head, foot, idx, all, ix} */
var SQ = {tab: null, q: "", sec: "all", shown: 30};   /* the search: tab it belongs to, text typed, section filter, cards shown */
var SQ_STEP = 30;
var SEC_ITEM_SEL = "h3, tr, .chk, p, .note, li, .stats > div, .res, .ddb, .ddi";

function secText(h){
  return String(h).replace(/<[^>]*>/g, "").replace(/&amp;/g, "&").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

/* cut a page into: head (before the first section), the sections, and foot (after the last one).
   A section is a <div class="sec"...> block found by matching <div> against </div>, so nested blocks are safe. */
function secSplit(html){
  var re = /<div\b[^>]*>|<\/div\s*>/gi, m, depth = 0, start = -1, last = 0, pieces = [], loose;
  while ((m = re.exec(html))) {
    if (m[0].charAt(1) === "/") {
      if (depth > 0) { depth--; if (depth === 0 && start >= 0) { pieces.push({sec: true, html: html.slice(start, re.lastIndex)}); start = -1; last = re.lastIndex; } }
    } else {
      if (depth === 0 && /^<div\s+class="sec[\s"]/i.test(m[0])) { loose = html.slice(last, m.index); if (loose) pieces.push({sec: false, html: loose}); start = m.index; }
      depth++;
    }
  }
  if (last < html.length) pieces.push({sec: false, html: html.slice(last)});
  var head = "", foot = "", parts = [], i, seen = false;
  for (i = 0; i < pieces.length; i++) {
    if (pieces[i].sec) { seen = true; parts.push({html: pieces[i].html}); }
    else if (!seen) head += pieces[i].html;
    else if (i === pieces.length - 1) foot += pieces[i].html;
    else parts[parts.length - 1].html += pieces[i].html;   /* loose text between two sections belongs to the one before it */
  }
  return {head: head, parts: parts, foot: foot};
}

function secPickHtml(tab, parts, idx, all){
  var cells = parts.map(function(p, i){
    var on = !all && i === idx;
    return '<td><button type="button" data-sec="' + i + '" class="' + (on ? "on" : "") + '" aria-pressed="' + (on ? "true" : "false") + '">' + p.label + '</button></td>';
  });
  while (cells.length % 4) cells.push('<td class="selnil"></td>');
  var rows = "", i;
  for (i = 0; i < cells.length; i += 4) rows += "<tr>" + cells.slice(i, i + 4).join("") + "</tr>";
  return '<div class="selbox" id="sec-pick"><h3 class="selh">Select Sections</h3><div class="box tw"><table class="selpick">' + rows + '</table></div>' +
    '<p class="seln">Click a section to show it. Only one section is shown at a time.</p></div>';
}
function secBack(){ return '<p class="selback"><button type="button" class="chip" data-secgo="1">&uarr; Select Sections</button></p>'; }
function secSearchHtml(){
  return '<div class="selbox sqbox" id="sec-search"><h3 class="selh">Search this tab</h3>' +
    '<div class="tools"><input type="search" id="secq" placeholder="Search every section of this tab, for example a bank, a project or a date" aria-label="Search this tab" autocomplete="off" value="' + esc(SQ.q).replace(/"/g, "&quot;") + '"></div>' +
    '<p class="seln">Looks through all the sections of this tab at once. Type more than one word to narrow it down.</p></div>';
}

/* ---------- search ---------- */
function secNorm(s){ return String(s).toLowerCase().replace(/(\d),(?=\d)/g, "$1"); }   /* 1,126 and 1126 are the same number */
function secWords(q){ return secNorm(q).split(/\s+/).filter(function(w){ return w.length > 1; }); }
function secHasAll(norm, words){ var i; for (i = 0; i < words.length; i++) if (norm.indexOf(words[i]) < 0) return false; return true; }

/* the text of an element, with a space wherever one block ends and the next begins */
function secTx(el){
  var s = "", c, i, tag, gap = !!(el.classList && (el.classList.contains("res") || el.classList.contains("ddb")));   /* a bar-chart row is a few spans side by side */
  for (i = 0; i < el.childNodes.length; i++) {
    c = el.childNodes[i];
    if (c.nodeType === 3) s += c.nodeValue;
    else if (c.nodeType === 1) {
      tag = c.tagName;
      s += (tag === "BR" ? " " : secTx(c));
      if (gap) s += " ";
      if (/^(TD|TH|P|DIV|LI|LABEL|SMALL|TR|H2|H3|H4)$/.test(tag) || ((tag === "B" || tag === "STRONG") && c.nextSibling && c.nextSibling.nodeType === 1)) s += " ";
    }
  }
  return s.replace(/\s+/g, " ").trim();
}
function secCells(tr){ return Array.prototype.filter.call(tr.children, function(c){ return c.tagName === "TD" || c.tagName === "TH"; }); }
/* a table row reads as: first cell, then "column heading: value" for the rest (a two-column table reads "label: value") */
function secRowText(tr){
  var cells = secCells(tr), table = tr.closest ? tr.closest("table") : null, head = null, hr, i, t, h, parts = [];
  if (table && table.rows && table.rows.length) { hr = table.rows[0]; if (hr !== tr && hr.querySelector("th")) head = secCells(hr); }
  for (i = 0; i < cells.length; i++) {
    t = secTx(cells[i]);
    if (!t) continue;
    h = (head && i > 0 && cells.length > 2 && head[i]) ? secTx(head[i]) : "";
    parts.push(h ? h + (h.indexOf(":") >= 0 ? " \u2013 " : ": ") + t : t);
  }
  return cells.length === 2 && parts.length === 2 ? parts[0] + ": " + parts[1] : parts.join(" \u00b7 ");
}
/* every searchable line inside the given elements, in reading order: {el, kind, text, ctx}. ctx is the sub-heading the line sits under. */
function secCollect(roots){
  var out = [], ctx = "";
  roots.forEach(function(root){
    var all = root.querySelectorAll ? Array.prototype.slice.call(root.querySelectorAll(SEC_ITEM_SEL)) : [];
    if (root.matches && root.matches(SEC_ITEM_SEL)) all.unshift(root);
    all.forEach(function(el){
      var kind = el.tagName === "TR" ? "tr" : (el.tagName === "H3" ? "h3" : "p"), text, unit = !!(el.classList && el.classList.contains("ddi"));   /* a .ddi block (title, text, source) is one line */
      if (el.closest && el.closest(".selback")) return;
      if (!unit && el.closest && el.closest(".ddi")) return;
      if (!unit && el.querySelector(SEC_ITEM_SEL)) return;     /* a container of smaller lines: its parts count instead */
      if (kind === "tr") { if (!el.querySelector("td")) return; text = secRowText(el); } else text = secTx(el);
      if (!text) return;
      if (kind === "h3") ctx = text;
      out.push({el: el, kind: kind, text: text, ctx: kind === "h3" ? "" : ctx});
    });
  });
  return out;
}
function secHeadRoots(){   /* the parts of the page that stay whichever section is open: everything in #main except the picker, the search box, the section and the end notes */
  var main = document.getElementById("main");
  return main ? Array.prototype.filter.call(main.children, function(c){ return !/^(sec-pick|sec-search|secview|secfoot)$/.test(c.id); }) : [];
}
function secBox(html){ var d = document.createElement("div"); d.innerHTML = fx(html); return d; }

function secBuildIndex(n){
  var ix = [], add = function(k, list){ list.forEach(function(it, ii){ it.k = k; it.ii = ii; it.norm = secNorm(it.text); ix.push(it); }); };
  n.parts.forEach(function(p, si){
    ix.push({k: "s" + si, ii: -1, kind: "sec", text: p.title, ctx: "", norm: secNorm(p.title)});
    add("s" + si, secCollect([secBox(p.html)]));
  });
  add("h", secCollect([secBox(n.head)]));
  add("f", secCollect([secBox(n.foot)]));
  n.ix = ix;
  return ix;
}
function secKeyLabel(n, k){
  if (k === "h") return "Top of the tab";
  if (k === "f") return "Notes at the end";
  return n.parts[+k.slice(1)].label;
}

function secReEsc(w){ return w.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"); }
function secHl(text, words){
  var re, out = "", last = 0, m;
  if (!words.length) return esc(text);
  try {
    re = new RegExp("(" + words.map(function(w){ return /^[\d.]+$/.test(w) ? w.split("").map(secReEsc).join(",?") : secReEsc(w); }).join("|") + ")", "gi");
  } catch (x) { return esc(text); }
  while ((m = re.exec(text))) {
    if (!m[0].length) { re.lastIndex++; continue; }
    out += esc(text.slice(last, m.index)) + "<mark>" + esc(m[0]) + "</mark>";
    last = m.index + m[0].length;
  }
  return out + esc(text.slice(last));
}
function secSnip(text, words){   /* a long line is cut to a window around the first word found */
  var MAX = 380, low, i, at = -1, a, b;
  if (text.length <= MAX) return text;
  low = text.toLowerCase();
  for (i = 0; i < words.length; i++) { a = low.indexOf(words[i]); if (a >= 0 && (at < 0 || a < at)) at = a; }
  a = Math.max(0, (at < 0 ? 0 : at) - 120); b = Math.min(text.length, a + MAX);
  return (a > 0 ? "\u2026 " : "") + text.slice(a, b).trim() + (b < text.length ? " \u2026" : "");
}

function secResultsHtml(n){
  var words = secWords(SQ.q), phrase = secNorm(SQ.q).replace(/\s+/g, " ").trim(), hits = [], counts = {}, keys = [], nsec = 0, list, h, i, left, shown;
  if (!words.length) return '<p class="mini sqhint">Type at least two letters or digits. The search looks through every section of this tab.</p>';
  if (!n.ix) secBuildIndex(n);
  n.ix.forEach(function(it, pos){
    if (!secHasAll(it.norm, words)) return;
    it.pos = pos; it.score = (words.length > 1 && it.norm.indexOf(phrase) >= 0) ? 1 : 0;   /* the words next to each other, in order, come first */
    hits.push(it); counts[it.k] = (counts[it.k] || 0) + 1;
  });
  hits.sort(function(a, b){ return (b.score - a.score) || (a.pos - b.pos); });
  n.parts.forEach(function(p, si){ if (counts["s" + si]) keys.push("s" + si); });
  if (counts.h) keys.push("h");
  if (counts.f) keys.push("f");
  nsec = keys.length;
  if (SQ.sec !== "all" && !counts[SQ.sec]) SQ.sec = "all";
  list = SQ.sec === "all" ? hits : hits.filter(function(it){ return it.k === SQ.sec; });
  h = '<div class="sqhead"><h3>Search results</h3><span class="mini" role="status">' + hits.length + (hits.length === 1 ? " match" : " matches") + (hits.length ? " in " + nsec + (nsec === 1 ? " section" : " sections") : "") + '</span>' +
    '<button type="button" class="chip" data-sqclear="1">Clear search</button></div>';
  if (!hits.length) return h + '<p class="mini">Nothing on this tab matches \u201c' + esc(SQ.q.trim()) + '\u201d. Try fewer words or a different spelling.</p>';
  h += '<div class="sqsecs" role="group" aria-label="Sections with matches"><button type="button" class="sqchip' + (SQ.sec === "all" ? " on" : "") + '" data-sqsec="all">All sections <em>' + hits.length + '</em></button>';
  keys.forEach(function(k){ h += '<button type="button" class="sqchip' + (SQ.sec === k ? " on" : "") + '" data-sqsec="' + k + '">' + secKeyLabel(n, k) + ' <em>' + counts[k] + '</em></button>'; });
  h += '</div>';
  shown = list.slice(0, SQ.shown);
  shown.forEach(function(it){
    h += '<div class="sqcard"><div class="sqtop"><span class="pill">' + secKeyLabel(n, it.k) + '</span>' + (it.ctx ? '<span class="mini sqctx">' + esc(it.ctx) + '</span>' : '') + '</div>' +
      '<p>' + secHl(secSnip(it.text, words), words) + '</p>' +
      '<div class="sqact"><button type="button" class="lk" data-sqgo="' + it.k + ':' + it.ii + '">' + (it.k.charAt(0) === "s" ? "Show in section" : "Show on the page") + '</button></div></div>';
  });
  left = list.length - shown.length;
  if (left > 0) h += '<p><button type="button" class="btn alt" data-sqmore="1">Show ' + Math.min(SQ_STEP, left) + ' more (' + left + ' left)</button></p>';
  return h;
}

/* ---------- drawing and choosing ---------- */
function secApply(tab, html){
  var cfg = SEC_TABS[tab], sp, idx = 0, at, lede, typed, view;
  if (SQ.tab !== tab) { SQ.tab = tab; SQ.q = ""; SQ.sec = "all"; SQ.shown = SQ_STEP; }   /* a search belongs to the tab it was typed on */
  SEC_NOW = null;
  if (!cfg) return html;
  sp = secSplit(html);
  if (sp.parts.length < 2) return html;
  sp.parts.forEach(function(p, n){
    var hm = /<h[23][^>]*>([\s\S]*?)<\/h[23]>/i.exec(p.html);
    p.title = hm ? secText(hm[1]) : "Section " + (n + 1);
    p.label = cfg.labels[p.title] || esc(p.title);
    if (SEC_SEL[tab] === p.title) idx = n;
  });
  typed = !!SQ.q.trim();
  SEC_NOW = {tab: tab, parts: sp.parts, head: sp.head, foot: sp.foot, idx: idx, all: typed, ix: null};
  view = typed ? secResultsHtml(SEC_NOW) : sp.parts[idx].html + secBack();
  /* the table goes right under the introduction: after the first <p class="lede">, or at the end of the heading part; the search box follows it */
  lede = /<p class="lede"[^>]*>[\s\S]*?<\/p>/i.exec(sp.head);
  at = lede ? lede.index + lede[0].length : sp.head.length;
  return sp.head.slice(0, at) + secPickHtml(tab, sp.parts, idx, typed) + secSearchHtml() + sp.head.slice(at) +
    '<div id="secview">' + view + '</div><div id="secfoot"' + (typed ? " hidden" : "") + '>' + sp.foot + '</div>';
}

function secPaint(all){
  var n = SEC_NOW, v = document.getElementById("secview"), ft = document.getElementById("secfoot"), i, bs, on;
  if (!n || !v) return;
  n.all = !!all;
  if (all) v.innerHTML = secResultsHtml(n);
  else v.innerHTML = fx(n.parts[n.idx].html) + secBack();
  if (ft) ft.hidden = !!all;
  bs = document.querySelectorAll(".selpick [data-sec]");
  for (i = 0; i < bs.length; i++) {
    on = !all && +bs[i].getAttribute("data-sec") === n.idx;
    bs[i].classList.toggle("on", on);
    bs[i].setAttribute("aria-pressed", on ? "true" : "false");
  }
}
function secClearSearch(){
  var box = document.getElementById("secq");
  SQ.q = ""; SQ.sec = "all"; SQ.shown = SQ_STEP;
  if (box && box.value) box.value = "";
}
function secShow(idx){
  var n = SEC_NOW, p;
  if (!n || !n.parts[idx]) return;
  n.idx = idx;
  SEC_SEL[n.tab] = n.parts[idx].title;
  secClearSearch();
  secPaint(false);
  p = document.getElementById("sec-pick");
  if (p && p.getBoundingClientRect().top < 0) { try { p.scrollIntoView({block: "start"}); } catch (x) { if (p.scrollIntoView) p.scrollIntoView(); } }
}
function secFlash(el){
  var dt;
  if (!el) return;
  for (dt = el.closest ? el.closest("details") : null; dt; dt = dt.parentElement ? dt.parentElement.closest("details") : null) dt.open = true;   /* a line inside a closed fold-out is opened first */
  el.classList.add("sqflash");
  setTimeout(function(){ try { el.scrollIntoView({behavior: "smooth", block: "center"}); } catch (x) { if (el.scrollIntoView) el.scrollIntoView(); } }, 40);
  setTimeout(function(){ el.classList.remove("sqflash"); }, 2700);
}
/* open the line a result card points to: "s3:5" is line 5 of section 3 (-1 is the section itself), "h" and "f" the top and the end of the tab */
function secGo(ref){
  var n = SEC_NOW, k = ref.split(":")[0], ii = +ref.split(":")[1], roots, list, el = null;
  if (!n) return;
  if (k.charAt(0) === "s") secShow(+k.slice(1)); else { secClearSearch(); secPaint(false); }
  roots = k.charAt(0) === "s" ? [document.getElementById("secview")] : (k === "h" ? secHeadRoots() : [document.getElementById("secfoot")]);
  if (ii < 0) el = document.querySelector("#secview h2");
  else { list = secCollect(roots.filter(Boolean)); el = list[ii] ? list[ii].el : null; }
  secFlash(el);
}

document.addEventListener("click", function(e){
  var t = e.target && e.target.closest ? e.target.closest("[data-sec],[data-secgo],[data-sqsec],[data-sqmore],[data-sqclear],[data-sqgo]") : null, p, box;
  if (!t || !SEC_NOW) return;
  if (t.getAttribute("data-sec") !== null) { secShow(+t.getAttribute("data-sec")); return; }
  if (t.getAttribute("data-sqsec") !== null) { SQ.sec = t.getAttribute("data-sqsec"); SQ.shown = SQ_STEP; secPaint(true); return; }
  if (t.getAttribute("data-sqmore") !== null) { SQ.shown += SQ_STEP; secPaint(true); return; }
  if (t.getAttribute("data-sqclear") !== null) { secClearSearch(); secPaint(false); box = document.getElementById("secq"); if (box && box.focus) box.focus(); return; }
  if (t.getAttribute("data-sqgo") !== null) { secGo(t.getAttribute("data-sqgo")); return; }
  p = document.getElementById("sec-pick");
  if (p) { try { p.scrollIntoView({behavior: "smooth", block: "start"}); } catch (x) { if (p.scrollIntoView) p.scrollIntoView(); } }
});
/* while something is typed in the search box, the section area shows the matches; clear the box to come back to the chosen section */
document.addEventListener("input", function(e){
  if (!SEC_NOW || !e.target || e.target.id !== "secq") return;
  SQ.q = e.target.value; SQ.sec = "all"; SQ.shown = SQ_STEP;
  secPaint(!!SQ.q.trim());
});
