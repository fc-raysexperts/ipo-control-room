/* Figures engine and the Figures tab (added in v16). Normally you never edit this file; the numbers are in js/data/figures.js.
   fx(text)   swaps every {{key}} in a piece of text for the figure (used each time a tab is drawn)
   FIGN(key)  the figure as a plain number, for calculations
   FIG_LIVE   optional overrides, for example from a live feed later: window.FIG_LIVE = { key: { v: 123.4, asof: '...', src: '...' } } (see README) */
window.FIG_LIVE = window.FIG_LIVE || {};
var FIG_CALC = {}, FIG_USED = null;

function figRound(x, d){ return Number(x.toFixed(d)); }
function figVal(k){
  var f = FIGS[k], o = window.FIG_LIVE[k];
  if (!f) return NaN;
  if (o && typeof o.v === "number") return o.v;
  return figRound(f.f ? f.f(figVal) : f.v, f.d || 0);
}
function figIsLive(k){ var o = window.FIG_LIVE[k]; return !!(o && typeof o.v === "number"); }
function FIGN(k){
  if (!FIGS[k]) { if (window.console) console.warn("Unknown figure: " + k); return NaN; }
  FIG_CALC[k] = true; return figVal(k);
}
/* Indian digit grouping: 1,126.10 and 53,85,500 */
function figFmt(v, d){
  var s = Math.abs(v).toFixed(d), p = s.split("."), n = p[0], r = n;
  if (n.length > 3) {
    r = n.slice(-3); n = n.slice(0, -3);
    while (n.length > 2) { r = n.slice(-2) + "," + r; n = n.slice(0, -2); }
    r = n + "," + r;
  }
  return (v < 0 ? "-" : "") + r + (p[1] ? "." + p[1] : "");
}
function figText(k){ return figFmt(figVal(k), FIGS[k].d || 0); }
function fx(t){
  return String(t).replace(/\{\{(\w+)\}\}/g, function(m, k){
    if (!FIGS[k]) { if (window.console) console.warn("Unknown figure: " + k); return m; }
    return figText(k);
  });
}
/* for a live feed: figApply({ key: { v: 1, asof: "...", src: "..." } }) */
function figApply(o){
  var k; for (k in o) { if (FIGS[k]) window.FIG_LIVE[k] = o[k]; }
  FIG_USED = null; if (typeof render === "function") render(false);
}
function figShown(k){
  var f = FIGS[k], t = figText(k), u = f.unit || "";
  if (u === "₹ Cr") return "₹" + t + " Cr";
  if (u === "₹" || u === "%") return u === "%" ? t + "%" : "₹" + t;
  return t + (u ? " " + u : "");
}
/* which tabs use which figure: counted from the unfilled text of every tab, once */
function figUsage(){
  if (FIG_USED) return FIG_USED;
  FIG_USED = {};
  VIEWS.forEach(function(v){
    if (v[0] === "figs") return;
    var out = "", re = /\{\{(\w+)\}\}/g, m, u;
    try { out = RENDER[v[0]](); } catch (e) { out = ""; }
    while ((m = re.exec(out))) { u = FIG_USED[m[1]] || (FIG_USED[m[1]] = {}); u[v[0]] = (u[v[0]] || 0) + 1; }
  });
  return FIG_USED;
}
function vFigs(){
  var use = figUsage(), keys = Object.keys(FIGS), places = 0, tabs = {}, nlive = 0, h, labels = {};
  VIEWS.forEach(function(v){ labels[v[0]] = v[1]; });
  keys.forEach(function(k){
    var u = use[k]; if (figIsLive(k)) nlive++;
    if (u) Object.keys(u).forEach(function(t){ places += u[t]; tabs[t] = 1; });
  });
  h = '<h2>Figures</h2><p class="lede">Each number that appears on more than one tab is kept here once. Change it in <span class="figk">js/data/figures.js</span> and every tab that shows it follows.</p>' +
   '<div class="stats" style="grid-template-columns:repeat(3,1fr)"><div><strong>' + keys.length + '</strong><span>figures kept in one place</span></div><div><strong>' + places + '</strong><span>places in the text that follow them</span></div><div><strong>' + Object.keys(tabs).length + '</strong><span>tabs that use them</span></div></div>' +
   '<div class="note"><b>How to change a number.</b> Open <span class="figk">js/data/figures.js</span>, change the <span class="figk">v</span> of the figure, save and reload. A worked-out figure (marked below) follows the figures it is calculated from, so edit those. Sentences that quote a percentage, a gap or a multiple worked out from a figure are still typed text: read the note on the figure and check them after a change.' + (nlive ? ' <b>' + nlive + ' figure(s) are currently overridden by a live feed.</b>' : '') + '</div>' +
   '<div class="tools"><input type="search" id="figsearch" placeholder="Search figures" aria-label="Search figures"></div>';
  FIG_GROUPS.forEach(function(g){
    h += '<div class="sec figg"><h2>' + g[1] + '</h2><div class="box tw"><table class="fg"><tr><th>Figure</th><th>Value</th><th>As of</th><th>Source</th><th>Used on</th></tr>';
    keys.forEach(function(k){
      var f = FIGS[k], o = window.FIG_LIVE[k] || {}, u = use[k], chips = [];
      if (f.g !== g[0]) return;
      if (u) Object.keys(u).forEach(function(t){ chips.push('<button class="lk" data-v="' + t + '">' + labels[t] + (u[t] > 1 ? ' (' + u[t] + ')' : '') + '</button>'); });
      if (FIG_CALC[k]) chips.push('<span class="mini">calculations</span>');
      h += '<tr><td>' + f.label + '<br><small><span class="figk">' + k + '</span>' + (f.f ? ' &middot; worked out: ' + f.how : '') + (f.note ? '<br>' + f.note : '') + '</small></td>' +
        '<td class="figv"><b>' + figShown(k) + '</b>' + (figIsLive(k) ? ' <span class="pill info">live</span>' : '') + '</td>' +
        '<td>' + (o.asof || f.asof) + '</td><td>' + (o.src || f.src) + '</td><td>' + (chips.length ? chips.join(' &middot; ') : '<span class="mini">not used yet</span>') + '</td></tr>';
    });
    h += '</table></div></div>';
  });
  return h;
}
function figFilter(){
  var q = (document.getElementById("figsearch").value || "").toLowerCase(), secs = document.querySelectorAll(".figg");
  Array.prototype.forEach.call(secs, function(sec){
    var any = false;
    Array.prototype.forEach.call(sec.querySelectorAll("tr"), function(r, i){
      if (i === 0) return;
      var m = !q || r.textContent.toLowerCase().indexOf(q) >= 0;
      r.hidden = !m; if (m) any = true;
    });
    sec.hidden = !any;
  });
}
document.addEventListener("input", function(e){ if (e.target && e.target.id === "figsearch") figFilter(); });
