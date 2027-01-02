/* ===== One-week plan, checklist status and Drive link (added 23 Oct 2026) ===== */
var DRIVE_URL = "https://drive.google.com/drive/folders/";
var DRIVE_SERVER = "Google Drive";
var MCP = null;
var SYNC = {busy:false, msg:"", ctl:null};
var SNAPF = SNAP.f.map(function(a){ return {p:a[0], id:a[1], f:a[2], s:a[3], m:a[4]}; });
(function(){
  try {
    if (window.claude && window.claude.use) {
      window.claude.use("mcp").then(function(m){ MCP = m || null; if (cur === "drive") render(false); }).catch(function(){ MCP = null; });
    }
  } catch (e) {}
})();

function ymd(d){ var m=d.getMonth()+1, dd=d.getDate(); return d.getFullYear()+"-"+(m<10?"0":"")+m+"-"+(dd<10?"0":"")+dd; }
function fmtD(s){ var p=String(s).split("-"); var d=new Date(+p[0], +p[1]-1, +p[2]); return d.toLocaleDateString("en-GB",{weekday:"short",day:"numeric",month:"short"}); }
function stCls(st){
  if (st==="Done"||st==="Answered") return "ok";
  if (st==="Drafted - needs review"||st==="Verify") return "info";
  if (st==="Partly drafted"||st==="Partly done"||st==="In progress") return "warn";
  if (st==="Not started"||st==="Blocked"||st==="AT RISK") return "bad";
  return "";
}
function pill(st){ return '<span class="pill '+stCls(st)+'">'+esc(st)+'</span>'; }
function plural(n,w){ return n+" "+w+(n===1?"":"s"); }

/* ---- Drive data: the embedded snapshot, or the last full re-scan done in this browser ---- */
function driveData(){
  var feed = (typeof liveDriveFolders === "function") ? liveDriveFolders() : null, feedTs = feed ? Date.parse(LIVEDR.at) : 0;
  if (S.scan && S.scan.folders && S.scan.folders.length && !(feed && !(S.scan.ts > feedTs))) return {src:"scan", ts:S.scan.ts, folders:S.scan.folders};
  if (feed) return {src:"feed", ts:feedTs, folders:feed};
  return {src:"snapshot", ts:null, folders:SNAPF};
}
function driveFeedOn(){ return driveData().src === "feed"; }
function driveRoots(){
  var dd = driveData(), map = {}, order = [];
  dd.folders.forEach(function(f){
    var root = f.p.split("/")[0], r = map[root];
    if (!r) { r = map[root] = {n:root, id:null, files:0, read:0, folders:0, direct:0, directSubs:0, empties:[], newest:null}; order.push(root); }
    r.files += f.f; r.read += (f.r || 0); r.folders++;
    if (f.p === root) { r.id = f.id; r.direct = f.f; r.directSubs = f.s; }
    else if (f.f === 0 && f.s === 0) r.empties.push(f);
    if (f.m && (!r.newest || f.m > r.newest)) r.newest = f.m;
  });
  order.sort();
  return order.map(function(n){ return map[n]; });
}
function driveTotals(){
  var rs = driveRoots(), t = {files:0, read:0, folders:0, empty:0};
  rs.forEach(function(r){ t.files += r.files; t.read += r.read; t.folders += r.folders - 1; t.empty += r.empties.length; });
  return t;
}
function driveFor(names){
  var rs = driveRoots(), out = {files:0, read:0, empty:0, found:0};
  names.forEach(function(n){ rs.forEach(function(r){ if (r.n === n) { out.files += r.files; out.read += r.read; out.empty += r.empties.length; out.found++; } }); });
  return out;
}
/* One place that builds a folder link. With the folder id it opens the folder; without it (a folder the page has not met yet) it opens a Drive search for the
   folder name instead of a dead "#". The daily read now saves every folder id, so the search link is only a safety net. */
function driveHref(id, name){
  return id ? DRIVE_URL + id : "https://drive.google.com/drive/search?q=" + encodeURIComponent('type:folder "' + name + '"');
}
function driveLink(name){
  var rs = driveRoots(), i;
  for (i=0;i<rs.length;i++) if (rs[i].n === name) return driveHref(rs[i].id, name);
  return null;
}

/* ---- This week ---- */
function weekDone(){ return WEEK.filter(function(w){ return S.week[w.id]; }).length; }
function weekOverdue(){ var t = ymd(new Date()); return WEEK.filter(function(w){ return !S.week[w.id] && w.d < t; }).length; }
function weekCard(){
  var done = weekDone(), nxt = WEEK.filter(function(w){ return !S.week[w.id]; })[0], dt = driveTotals();
  return '<div class="sec"><h2>This Week</h2><div class="box">'+
    '<p><b>'+done+' of '+WEEK.length+'</b> tasks done in the plan for Fri 23 to Fri 30 Oct 2026.'+(nxt ? ' Next: <b>'+esc(nxt.t)+'</b> ('+fmtD(nxt.d)+').' : ' Every task is ticked.')+' <button class="lk" data-v="week">Open the plan</button></p>'+
    '<p style="margin:0">Data room: <b>'+dt.files+'</b> files in '+dt.folders+' folders and <b>'+dt.empty+'</b> folders with nothing in them.'+(driveFeedOn() ? liveReadLine() : '')+' <button class="lk" data-v="drive">Open Drive Sync</button></p></div></div>';
}
function vWeek(){
  var done = weekDone(), od = weekOverdue(), today = ymd(new Date()), days = [], byDay = {};
  WEEK.forEach(function(w){ if (!byDay[w.d]) { byDay[w.d] = []; days.push(w.d); } byDay[w.d].push(w); });
  var h = '<h2>This Week</h2><p class="lede">Fri 23 to Fri 30 Oct 2026. Everything the Company controls, in the order to do it. Open a task for the steps, and tick it when the proof exists.</p>'+
    '<div class="stats" style="grid-template-columns:repeat(3,1fr)"><div><strong id="wk-n">'+done+' / '+WEEK.length+'</strong><span>tasks done</span></div>'+
    '<div><strong id="wk-od">'+od+'</strong><span>overdue</span></div><div><strong>30 Oct</strong><span>target filing day</span></div></div>'+
    '<div class="note"><b>The 30 Oct filing is a target.</b> It holds only if the restated Ind AS financials arrive by 28 Oct and a lead manager (BRLM) is signed by 28 Oct. Your own roadmap puts the restatement at about 10 weeks. If either slips, move the dates and keep the rest of the week moving.</div>';
  days.forEach(function(d){
    var list = byDay[d], n = list.filter(function(w){ return S.week[w.id]; }).length;
    h += '<div class="dayh"><h3>'+fmtD(d)+(d===today ? ' <span class="pill warn">Today</span>' : '')+'</h3><span class="pill" data-dc="'+d+'">'+n+' / '+list.length+'</span></div><div class="box">';
    list.forEach(function(w){
      var on = !!S.week[w.id], late = !on && w.d < today;
      h += '<div class="wkt"><div class="chk'+(on?" done":"")+'"><input type="checkbox" id="w-'+w.id+'" data-k="week" data-id="'+w.id+'"'+(on?" checked":"")+'>'+
        '<label for="w-'+w.id+'"><b>'+esc(w.t)+'</b>'+(late?' <span class="pill bad">Overdue</span>':'')+'<small>'+esc(w.who)+'</small></label></div>'+
        '<details class="wkd"><summary>How to do it</summary><p>'+esc(w.how)+'</p><p><b>Proof it is done:</b> '+esc(w.out)+'</p><p style="color:var(--muted)">Linked rows: '+esc(w.ref)+'</p></details></div>';
    });
    h += '</div>';
  });
  h += '<div class="sec"><h2>What decides whether the week holds</h2><div class="box">';
  RISKS.forEach(function(r){ h += '<div class="chk"><label><b>'+esc(r[0])+'</b><small>'+esc(r[1])+'</small></label></div>'; });
  return h + '</div></div>';
}
function weekRefresh(){
  var e = $("#wk-n"); if (e) e.textContent = weekDone()+" / "+WEEK.length;
  e = $("#wk-od"); if (e) e.textContent = weekOverdue();
  var byDay = {}; WEEK.forEach(function(w){ if (!byDay[w.d]) byDay[w.d] = [0,0]; byDay[w.d][1]++; if (S.week[w.id]) byDay[w.d][0]++; });
  $$("[data-dc]").forEach(function(p){ var v = byDay[p.getAttribute("data-dc")]; if (v) p.textContent = v[0]+" / "+v[1]; });
}

/* ---- Checklist status ---- */
var CH_ST = ["Done","Drafted - needs review","Partly drafted","Blocked","Not started"];
function chStat(c){ return S.chst[c.n] || c.st; }
function chTiles(){
  var cnt = {}; CH_ST.forEach(function(s){ cnt[s] = 0; });
  CHAP.forEach(function(c){ cnt[chStat(c)] = (cnt[chStat(c)]||0) + 1; });
  return '<div class="stats" id="chtiles" style="grid-template-columns:repeat(5,minmax(0,1fr))">'+CH_ST.map(function(s){ return '<div><strong>'+cnt[s]+'</strong><span>'+esc(s)+'</span></div>'; }).join("")+'</div>';
}
function vChk(){
  var h = '<h2>Checklist Status</h2><p class="lede">The 34 DRHP chapters from your IPO checklist, checked on Fri 23 Oct 2026 against the 73-page Final DRHP and the Drive data room. Change a status when you close a gap and the counts follow.</p>'+
    chTiles()+
    '<div class="tools"><label>Show <select id="chflt" class="csel"><option value="all">All chapters</option>'+CH_ST.map(function(s){ return '<option>'+esc(s)+'</option>'; }).join("")+'</select></label></div>'+
    '<div class="box tw"><table class="ct"><tr><th>#</th><th>Chapter</th><th>Status</th><th>Where it stands</th><th>Still missing</th><th>Who, by when</th><th>Data room</th></tr>';
  CHAP.forEach(function(c){
    var st = chStat(c), dr = c.roots.length ? c.roots.map(function(n){ var d = driveFor([n]), l = driveLink(n); return (l ? '<a href="'+l+'" target="_blank" rel="noopener">'+esc(n)+'</a>' : esc(n))+'<br><small>'+d.files+' files'+(driveFeedOn() ? ', '+d.read+' read' : '')+(d.empty ? ', '+d.empty+' empty folders' : '')+'</small>'; }).join("<br>") : '<small>No folder for this chapter</small>';
    h += '<tr data-st="'+esc(st)+'" data-n="'+c.n+'"><td>'+c.n+'</td><td><b>'+esc(c.c)+'</b></td><td><span class="pill '+stCls(st)+'" data-sp="'+c.n+'">'+esc(st)+'</span><br>'+
      '<select class="csel" data-cs="'+c.n+'" aria-label="Status of chapter '+c.n+'">'+CH_ST.map(function(s){ return '<option'+(s===st?" selected":"")+'>'+esc(s)+'</option>'; }).join("")+'</select></td>'+
      '<td>'+esc(c.ev)+'</td><td>'+esc(c.miss)+'</td><td>'+esc(c.who)+'<br><small>by '+fmtD(c.due)+'</small></td><td>'+dr+'</td></tr>';
  });
  h += '</table></div>';
  h += '<div class="sec"><h2>Pre-IPO steps</h2><div class="box tw"><table><tr><th>Step</th><th>Date</th><th>Status</th><th>Evidence or what is needed</th></tr>';
  PREIPO.forEach(function(p){ h += '<tr><td>'+esc(p.t)+'</td><td>'+(p.d==="Done" ? "Done" : fmtD(p.d))+'</td><td>'+pill(p.st)+'</td><td>'+esc(p.ev)+'</td></tr>'; });
  h += '</table></div></div>';
  h += '<div class="sec"><h2>Issue timeline, re-dated</h2><p class="lede">Steps the Company and the BRLM control are inside the week. Exchange and SEBI observations run on their own clock, so everything after them is indicative.</p><div class="box tw"><table><tr><th>Step</th><th>Date</th><th>Status</th><th>Note</th></tr>';
  TLINE.forEach(function(t){ h += '<tr><td>'+esc(t.t)+'</td><td>'+fmtD(t.d)+'</td><td>'+pill(t.st)+'</td><td>'+esc(t.note)+'</td></tr>'; });
  h += '</table></div><p class="mini" style="margin-top:8px">The full issue timeline, with every date after allotment, is in the workbook sent with this update.</p></div>';
  return h;
}
function chFilter(){
  var f = $("#chflt"); if (!f) return;
  $$("tr[data-st]").forEach(function(r){ r.hidden = !(f.value === "all" || r.getAttribute("data-st") === f.value); });
}

/* ---- Drive sync ---- */
var FATAL = {needs_reauth:1, server_not_connected:1, selection_required:1, server_not_found:1, not_in_manifest:1, consent_required:1, blocked_by_policy:1, approval_required:1, not_granted:1, capability_disabled:1, capability_removed:1, user_changed:1};
function errText(err){
  var c = err && err.code;
  if (c==="needs_reauth"||c==="server_not_connected"||c==="selection_required"||c==="server_not_found") return "Google Drive is not connected for you. Add or reconnect it in claude.ai under Settings, then Connectors, and press the button again.";
  if (c==="not_in_manifest"||c==="consent_required") return "This page was not allowed to use Google Drive. Allow it when asked, then press the button again.";
  if (c==="blocked_by_policy") return "Your organisation blocks this Drive action for the page.";
  if (c==="approval_required") return "Drive needs your approval. Press the button again and choose Allow.";
  if (c==="not_granted"||c==="capability_disabled"||c==="capability_removed") return "Live sync is not available in this view. Open the page inside Claude.";
  if (c==="server_unavailable"||c==="upstream_error"||c==="rate_limited") return "Google Drive did not answer. Wait a minute and try again.";
  if (c==="cancelled") return "Stopped.";
  if (c==="tool_error") return "Drive reported a problem: "+String(err.message||"").slice(0,160);
  return "Sync failed"+(c ? " ("+c+")" : "")+".";
}
function listChildren(id, signal){
  var out = [], seen = {}, tok = null, pages = 0;
  function page(retried){
    var input = {query:"parentId = '"+id+"'", pageSize:100, excludeContentSnippets:true};
    if (tok) input.pageToken = tok;
    return MCP.callTool(DRIVE_SERVER, "search_files", input, {signal:signal}).then(function(r){
      var p = r && r.payload;
      if (p === undefined || p === null) { var tb = r && r.content && r.content[0]; p = (tb && typeof tb.text === "string") ? tb.text : {}; }
      if (typeof p === "string") {
        var ps = p.replace(/^\s+|\s+$/g, "");
        if (!ps) { p = {}; }
        else { try { p = JSON.parse(ps); } catch (e) { throw {code:"tool_error", message:"Unexpected answer from Drive: " + ps.slice(0, 80)}; } }
      }
      p = p || {};
      (p.files || []).forEach(function(f){ if (!seen[f.id]) { seen[f.id] = 1; out.push(f); } });
      tok = p.nextPageToken || null; pages++;
      return (tok && pages < 60) ? page(false) : out;
    }, function(err){
      if (err && err.retryable && !retried) return new Promise(function(res){ setTimeout(res, 1200 + Math.random()*800); }).then(function(){ return page(true); });
      throw err;
    });
  }
  return page(false);
}
function pool(items, n, work, stopFlag){
  return new Promise(function(resolve, reject){
    var i = 0, active = 0, failed = false;
    function pump(){
      if (failed) return;
      if (i >= items.length && active === 0) return resolve();
      while (active < n && i < items.length && !(stopFlag && stopFlag())) {
        (function(it){
          active++;
          work(it).then(function(){ active--; pump(); }, function(e){ if (!failed) { failed = true; reject(e); } });
        })(items[i++]);
      }
      if (stopFlag && stopFlag() && active === 0) resolve();
    }
    pump();
  });
}
function setSync(msg, busy){ SYNC.msg = msg; if (busy !== undefined) SYNC.busy = busy; var e = $("#drstat"); if (e) e.innerHTML = syncBox(); }
function syncBox(){
  var live = S.live ? '<p class="mini" style="margin:6px 0 0">Last quick check: '+new Date(S.live.ts).toLocaleString("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})+'. '+liveSummary()+'</p>' : '';
  var src = driveData().src;
  var scan = src === "scan" ? '<p class="mini" style="margin:6px 0 0">Counts below come from the full re-scan of '+new Date(S.scan.ts).toLocaleString("en-GB",{day:"numeric",month:"short",hour:"2-digit",minute:"2-digit"})+'.</p>' :
    src === "feed" ? '<p class="mini" style="margin:6px 0 0">'+liveFeedNote()+'</p>' : '<p class="mini" style="margin:6px 0 0">Counts below are the snapshot taken on Fri 23 Oct 2026.</p>';
  return (SYNC.msg ? '<p style="margin:0 0 6px"><b>'+esc(SYNC.msg)+'</b></p>' : '')+scan+live;
}
function liveSummary(){
  if (!S.live) return "";
  var n = 0, ch = 0, id;
  for (id in S.live.emp) { if (S.live.emp[id][0] + S.live.emp[id][1] > 0) n++; }
  var rs = driveRoots();
  rs.forEach(function(r){ var v = r.id && S.live.roots[r.id]; if (v && (v[0] !== r.direct || v[1] !== r.directSubs)) ch++; });
  return n+" of "+plural(S.live.nEmp,"empty folder")+" now hold something. "+plural(ch,"top-level folder")+" changed.";
}
function runQuick(){
  if (!MCP || SYNC.busy) return;
  var dd = driveData(), targets = dd.folders.filter(function(f){ return f.p.indexOf("/") === -1 || (f.f === 0 && f.s === 0); });
  var emp = {}, roots = {}, done = 0, nEmp = targets.filter(function(f){ return f.p.indexOf("/") !== -1; }).length;
  SYNC.ctl = (typeof AbortController !== "undefined") ? new AbortController() : null;
  setSync("Checking "+targets.length+" folders...", true);
  pool(targets, 5, function(f){
    return listChildren(f.id, SYNC.ctl && SYNC.ctl.signal).then(function(items){
      var files = 0, subs = 0;
      items.forEach(function(x){ if (x.mimeType === "application/vnd.google-apps.folder") subs++; else files++; });
      if (f.p.indexOf("/") === -1) roots[f.id] = [files, subs]; else emp[f.id] = [files, subs];
      done++; if (done % 5 === 0) setSync("Checked "+done+" of "+targets.length+" folders...", true);
    });
  }, function(){ return SYNC.ctl && SYNC.ctl.signal.aborted; }).then(function(){
    if (SYNC.ctl && SYNC.ctl.signal.aborted) { setSync("Stopped.", false); return; }
    S.live = {ts:Date.now(), emp:emp, roots:roots, nEmp:nEmp}; save(); SYNC.msg = "Quick check finished."; SYNC.busy = false; render(false);
  }, function(err){ setSync(errText(err), false); });
}
function runFull(){
  if (!MCP || SYNC.busy) return;
  var found = [], queue = [], active = 0, failed = false, fin = false, total = 0;
  SYNC.ctl = (typeof AbortController !== "undefined") ? new AbortController() : null;
  setSync("Scanning the data room...", true);
  function stopped(){ return SYNC.ctl && SYNC.ctl.signal.aborted; }
  function finish(err){
    if (fin) return; fin = true;
    if (err) { setSync(errText(err), false); return; }
    if (stopped()) { setSync("Stopped. Nothing was saved.", false); return; }
    S.scan = {ts:Date.now(), folders:found}; S.live = null; save(); SYNC.msg = "Full re-scan finished: "+found.length+" folders."; SYNC.busy = false; render(false);
  }
  function step(){
    if (failed || fin) return;
    if (stopped()) { if (active === 0) finish(); return; }
    while (active < 6 && queue.length) {
      (function(job){
        active++;
        listChildren(job.id, SYNC.ctl && SYNC.ctl.signal).then(function(items){
          var files = 0, subs = 0, newest = null;
          items.forEach(function(x){
            if (x.mimeType === "application/vnd.google-apps.folder") {
              subs++; queue.push({p:job.p ? job.p+"/"+x.title : x.title, id:x.id});
            } else { files++; var m = (x.modifiedTime||"").slice(0,10); if (m && (!newest || m > newest)) newest = m; }
          });
          if (job.p) { found.push({p:job.p, id:job.id, f:files, s:subs, m:newest}); total++; }
          if (total % 8 === 0) setSync("Scanned "+total+" folders...", true);
          active--; step();
        }, function(err){ failed = true; active--; finish(err); });
      })(queue.shift());
    }
    if (active === 0 && !queue.length) finish();
  }
  queue.push({p:"", id:SNAP.root}); step();
}
function vDrive(){
  var dt = driveTotals(), rs = driveRoots();
  var h = '<h2>Drive Sync</h2><p class="lede">This page is linked to your IPO data room, <b>Project Inferno - Offer Document Folders</b>. It shows what is uploaded for each DRHP chapter and which folders are still empty.</p>'+
    '<div class="stats" style="grid-template-columns:repeat('+(driveFeedOn() ? 4 : 3)+',1fr)"><div><strong>'+dt.files+'</strong><span>files in the data room</span></div>'+(driveFeedOn() ? '<div><strong>'+dt.read+'</strong><span>read and analysed</span></div>' : '')+'<div><strong>'+dt.folders+'</strong><span>sub-folders</span></div><div><strong>'+dt.empty+'</strong><span>sub-folders with nothing in them</span></div></div>'+
    '<div class="box" style="margin-top:16px"><div class="tools" style="margin-top:0">'+
    '<a class="btn" href="'+DRIVE_URL+SNAP.root+'" target="_blank" rel="noopener">Open the data room</a>'+
    (MCP ? '<button class="btn alt" id="drquick"'+(SYNC.busy?" disabled":"")+'>Quick check</button><button class="btn alt" id="drfull"'+(SYNC.busy?" disabled":"")+'>Full re-scan</button>'+(SYNC.busy ? '<button class="btn alt" id="drstop">Stop</button>' : '') : '')+
    '</div>'+(MCP ? '<p class="mini" style="margin:0 0 8px">Quick check looks inside every empty folder and at the top level of each chapter folder, so you see new uploads in under a minute. Full re-scan recounts every folder and takes a few minutes. Both only read file names, dates and counts.</p>' :
    '<p class="mini" style="margin:0 0 8px">Live sync needs Google Drive to be connected to this page. It works when you open the page inside Claude with Google Drive added under Settings, then Connectors. '+(driveFeedOn() ? 'Until then the counts follow the daily read of the data room.' : 'Until then you are looking at the snapshot of Fri 23 Oct 2026.')+'</p>')+
    '<div id="drstat">'+syncBox()+'</div></div>'+
    '<div class="sec"><h2>Folders</h2><div class="box tw"><table><tr><th>Data-room folder</th><th>Files</th>'+(driveFeedOn() ? '<th>Read</th>' : '')+'<th>Sub-folders</th><th>Empty</th><th>Newest file</th><th>DRHP chapters</th></tr>';
  rs.forEach(function(r){
    var chs = CHAP.filter(function(c){ return c.roots.indexOf(r.n) > -1; }).map(function(c){ return c.n; });
    var lv = S.live && r.id ? S.live.roots[r.id] : null, chg = lv && (lv[0] !== r.direct || lv[1] !== r.directSubs);
    h += '<tr><td><a href="'+driveHref(r.id, r.n)+'" target="_blank" rel="noopener"><b>'+esc(r.n)+'</b></a>'+(chg ? '<br><span class="pill warn">Top level changed since the count</span>' : '')+'</td><td>'+r.files+'</td>'+(driveFeedOn() ? '<td>'+r.read+'</td>' : '')+'<td>'+(r.folders-1)+'</td><td>'+r.empties.length+'</td><td>'+(r.newest ? esc(r.newest) : "")+'</td><td>'+(chs.length ? chs.join(", ") : "Several")+'</td></tr>';
  });
  h += '</table></div></div><div class="sec"><h2>Empty folders: documents still to upload</h2><div class="box">';
  var any = false;
  rs.forEach(function(r){
    if (!r.empties.length) return; any = true;
    h += '<details open><summary>'+esc(r.n)+' <span class="pill" style="margin-left:6px">'+r.empties.length+' empty</span></summary><ul>';
    r.empties.forEach(function(f){
      var lv = S.live && S.live.emp[f.id], now = lv && (lv[0] + lv[1] > 0);
      h += '<li><a href="'+driveHref(f.id, f.p.split("/").pop())+'" target="_blank" rel="noopener">'+esc(f.p.split("/").slice(1).join(" / "))+'</a>'+(now ? ' <span class="pill ok">now has '+plural(lv[0],"file")+(lv[1] ? ' and '+plural(lv[1],"folder") : "")+'</span>' : "")+'</li>';
    });
    h += '</ul></details>';
  });
  if (!any) h += '<p style="margin:0">No empty folders.</p>';
  h += '</div></div><div class="note">This is a count of names and dates. It does not open any file, so a folder with files can still be missing the right document. The DRHP chapter statuses on the Checklist Status tab are the ones to rely on.</div>';
  return h;
}
function driveStatPill(names){
  var d = driveFor(names);
  if (!d.found) return "";
  return '<span class="pill" title="From the linked Drive data room">Drive: '+d.files+' files'+(driveFeedOn() ? ', '+d.read+' read' : '')+(d.empty ? ', '+d.empty+' empty folders' : '')+'</span> ';
}

document.addEventListener("click", function(e){
  var id = e.target && e.target.id;
  if (id === "drquick") runQuick();
  else if (id === "drfull") runFull();
  else if (id === "drstop" && SYNC.ctl) { SYNC.ctl.abort(); }
});
document.addEventListener("change", function(e){
  var t = e.target;
  if (t.matches("input[data-k='week']")) { setTimeout(weekRefresh, 0); }
  if (t.matches("select[data-cs]")) {
    var n = t.getAttribute("data-cs"); S.chst[n] = t.value; save();
    var row = t.closest("tr"); row.setAttribute("data-st", t.value);
    var sp = row.querySelector("[data-sp]"); sp.className = "pill "+stCls(t.value); sp.textContent = t.value;
    var tiles = $("#chtiles"); if (tiles) tiles.outerHTML = chTiles();
    chFilter();
  }
  if (t.id === "chflt") chFilter();
});
