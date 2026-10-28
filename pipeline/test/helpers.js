// Test helpers: sample files, a fake clock, and small mock servers for Google Drive, Gemini and Upstash.
import http from 'node:http';
import { PDFDocument, PDFName, PDFString, StandardFonts } from 'pdf-lib';
import * as fflate from 'fflate';
import * as XLSX from '@e965/xlsx';

export function fakeClock(startIso = '2026-10-26T08:00:00Z') {
  let t = Date.parse(startIso);
  return {
    now: () => t,
    sleep: async (ms) => { t += ms; await new Promise((r) => setImmediate(r)); },
    advance: (ms) => { t += ms; },
    set: (iso) => { t = Date.parse(iso); },
  };
}

// ---------- sample files ----------
export async function makePdf(pages, { blank = false } = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  for (const lines of pages) {
    const page = doc.addPage([595, 842]);
    if (blank) continue;
    let y = 780;
    for (const line of Array.isArray(lines) ? lines : [lines]) {
      page.drawText(line, { x: 40, y, size: 10, font });
      y -= 16;
    }
  }
  return Buffer.from(await doc.save());
}

export function makeDocx(paragraphs, table) {
  const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');
  const p = paragraphs.map((t) => `<w:p><w:r><w:t>${esc(t)}</w:t></w:r></w:p>`).join('');
  const tbl = table
    ? `<w:tbl>${table.map((row) => `<w:tr>${row.map((c) => `<w:tc><w:p><w:r><w:t>${esc(c)}</w:t></w:r></w:p></w:tc>`).join('')}</w:tr>`).join('')}</w:tbl>`
    : '';
  const enc = (s) => fflate.strToU8(s);
  return Buffer.from(fflate.zipSync({
    '[Content_Types].xml': enc('<?xml version="1.0" encoding="UTF-8"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/></Types>'),
    '_rels/.rels': enc('<?xml version="1.0" encoding="UTF-8"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>'),
    'word/document.xml': enc(`<?xml version="1.0" encoding="UTF-8"?><w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:body>${p}${tbl}</w:body></w:document>`),
  }));
}

export function makeWorkbook(sheets, bookType = 'xlsx', hidden = []) {
  const wb = XLSX.utils.book_new();
  for (const [name, rows] of Object.entries(sheets)) XLSX.utils.book_append_sheet(wb, XLSX.utils.aoa_to_sheet(rows), name);
  if (hidden.length) wb.Workbook = { Sheets: Object.keys(sheets).map((n) => ({ Hidden: hidden.includes(n) ? 1 : 0 })) };
  return Buffer.from(XLSX.write(wb, { type: 'buffer', bookType }));
}

export function makePptx(slides) {
  const enc = (s) => fflate.strToU8(s);
  const files = {};
  slides.forEach((paras, i) => {
    files[`ppt/slides/slide${i + 1}.xml`] = enc(`<p:sld><p:cSld><p:spTree><p:sp><p:txBody>${paras.map((t) => `<a:p><a:r><a:t>${t}</a:t></a:r></a:p>`).join('')}</p:txBody></p:sp></p:spTree></p:cSld></p:sld>`);
  });
  files['[Content_Types].xml'] = enc('<Types/>');
  return Buffer.from(fflate.zipSync(files));
}

export function makeZip(entries) {
  const o = {};
  for (const [name, data] of Object.entries(entries)) o[name] = new Uint8Array(data);
  return Buffer.from(fflate.zipSync(o));
}

// An MCA-style e-form: the pages only say "Please wait...", the filled-in data is in the XFA "datasets" part.
export async function makeXfaPdf(datasetsXml, { attachments = [] } = {}) {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const page = doc.addPage([400, 300]);
  page.drawText('Please wait...', { x: 20, y: 250, size: 14, font });
  page.drawText('If this message is not eventually replaced by the proper contents of the document, your PDF viewer may not be able to display this type of document.', { x: 20, y: 230, size: 5, font });
  const ctx = doc.context;
  const template = ctx.register(ctx.flateStream(Buffer.from('<template xmlns="http://www.xfa.org/schema/xfa-template/3.0/"/>')));
  const datasets = ctx.register(ctx.flateStream(Buffer.from(datasetsXml)));
  const arr = ctx.obj([PDFString.of('template'), template, PDFString.of('datasets'), datasets]);
  doc.catalog.set(PDFName.of('AcroForm'), ctx.register(ctx.obj({ XFA: arr })));
  for (const a of attachments) await doc.attach(a.data, a.name, { mimeType: a.mimeType || 'application/octet-stream' });
  return Buffer.from(await doc.save());
}

// The certified-copy format of the Registrar of Companies: a digitally signed envelope (DER) around a ZIP with the form.
export function makeSignedEnvelope(entries) {
  const der = Buffer.from([0x30, 0x83, 0x0d, 0x9b, 0x33, 0x06, 0x09, 0x2a, 0x86, 0x48, 0x86, 0xf7, 0x0d, 0x01, 0x07, 0x02, 0xa0, 0x83, 0x0d, 0x9b, 0x23, 0x30, 0x83, 0x0d, 0x9b, 0x1e, 0x04, 0x83, 0x0d, 0x91, 0x55]);
  return Buffer.concat([der, makeZip(entries), Buffer.alloc(400, 0x07)]);
}

export const XBRL_XML = `<?xml version="1.0" encoding="UTF-8"?><xbrli:xbrl xmlns:xbrli="http://www.xbrl.org/2003/instance" xmlns:in-gaap="http://example/in-gaap" xmlns:xbrldi="http://xbrl.org/2006/xbrldi" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance">` +
  `<xbrli:context id="D1"><xbrli:entity><xbrli:identifier scheme="s">U40106RJ2011PTC034452</xbrli:identifier></xbrli:entity><xbrli:period><xbrli:startDate>2014-04-01</xbrli:startDate><xbrli:endDate>2015-03-31</xbrli:endDate></xbrli:period></xbrli:context>` +
  `<xbrli:context id="I1"><xbrli:entity><xbrli:identifier scheme="s">U40106RJ2011PTC034452</xbrli:identifier><xbrli:segment><xbrldi:explicitMember dimension="in-gaap:Seg">in-gaap:Parent</xbrldi:explicitMember></xbrli:segment></xbrli:entity><xbrli:period><xbrli:instant>2015-03-31</xbrli:instant></xbrli:period></xbrli:context>` +
  `<in-gaap:RevenueFromOperations contextRef="D1" unitRef="INR" decimals="0">1844618140</in-gaap:RevenueFromOperations>` +
  `<in-gaap:ReservesAndSurplus contextRef="I1" unitRef="INR" decimals="0">196100866.00</in-gaap:ReservesAndSurplus>` +
  `<in-gaap:OtherIncome contextRef="D1" unitRef="INR" decimals="0">0</in-gaap:OtherIncome>` +
  `<in-gaap:DisclosureOfNotesTextBlock contextRef="D1">&lt;div&gt;Long note&lt;/div&gt;</in-gaap:DisclosureOfNotesTextBlock>` +
  `<in-gaap:NilFact contextRef="D1" xsi:nil="true"/></xbrli:xbrl>`;

export const FORM_XML = `<xfa:datasets xmlns:xfa="http://www.xfa.org/schema/xfa-data/1.0/"><xfa:data><frm:FormMGT7_Dtls xmlns:frm="http://www.mit.gov.in/eGov/BackOffice/schema/Form"><frm:FormMGT7>` +
  `<frm:strCompanyName>RAYS POWER EXPERTS PRIVATE LIMITED</frm:strCompanyName><frm:finYrFrom>2014-04-01</frm:finYrFrom><frm:finYrTo>2015-03-31</frm:finYrTo>` +
  `<frm:totNumEquityShareIC>45000000.00000000</frm:totNumEquityShareIC><frm:totAmountPC>45000000.00000000</frm:totAmountPC><frm:strEmpty></frm:strEmpty>` +
  `<frm:strRemark>Shares &amp; debentures held: see list</frm:strRemark><frm:numPrefShareAC>0</frm:numPrefShareAC></frm:FormMGT7></frm:FormMGT7_Dtls></xfa:data></xfa:datasets>`;

// 1x1 PNG
export const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64');

// ---------- mock servers ----------
function readBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => resolve(Buffer.concat(chunks)));
  });
}
function listen(handler) {
  return new Promise((resolve) => {
    const srv = http.createServer(handler);
    srv.listen(0, '127.0.0.1', () => resolve({ srv, url: `http://127.0.0.1:${srv.address().port}`, close: () => new Promise((r) => srv.close(r)) }));
  });
}

// nodes: { id, name, mime, data?, children?, shortcutTo?, modified, md5? }
export async function startMockDrive(rootId, nodes, { pageSize = 3 } = {}) {
  const log = { downloads: [], lists: 0, tokens: 0 };
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const meta = (n) => ({
    id: n.shortcutTo ? n.id : n.id, name: n.name, mimeType: n.shortcutTo ? 'application/vnd.google-apps.shortcut' : n.mime,
    size: n.data ? String(n.data.length) : undefined, md5Checksum: n.md5 || (n.data ? 'md5-' + n.data.length + '-' + (n.version || 1) : undefined),
    modifiedTime: n.modified || '2025-01-01T00:00:00Z',
    shortcutDetails: n.shortcutTo ? { targetId: n.shortcutTo, targetMimeType: byId.get(n.shortcutTo).mime } : undefined,
  });
  const s = await listen(async (req, res) => {
    const u = new URL(req.url, 'http://x');
    const send = (code, obj, raw) => { res.writeHead(code, { 'Content-Type': raw ? 'application/octet-stream' : 'application/json' }); res.end(raw ? obj : JSON.stringify(obj)); };
    if (req.method === 'POST' && u.pathname === '/token') {
      const body = new URLSearchParams((await readBody(req)).toString());
      if (body.get('refresh_token') !== 'RT' || body.get('grant_type') !== 'refresh_token') return send(400, { error: 'invalid_grant', error_description: 'Bad refresh token' });
      log.tokens++;
      return send(200, { access_token: 'tok' + log.tokens, expires_in: 3600 });
    }
    if (!/^Bearer tok/.test(req.headers.authorization || '')) return send(401, { error: { message: 'no auth' } });
    if (u.pathname === '/drive/v3/files') {
      log.lists++;
      const q = u.searchParams.get('q') || '';
      const parent = /'([^']+)' in parents/.exec(q)[1];
      const kids = nodes.filter((n) => n.parent === parent);
      const start = u.searchParams.get('pageToken') ? parseInt(u.searchParams.get('pageToken'), 10) : 0;
      const page = kids.slice(start, start + pageSize);
      return send(200, { files: page.map(meta), nextPageToken: start + pageSize < kids.length ? String(start + pageSize) : undefined });
    }
    let m = /^\/drive\/v3\/files\/([^/]+)\/export$/.exec(u.pathname);
    if (m) { const n = byId.get(m[1]); log.downloads.push('export:' + n.name); return send(200, n.exportData, true); }
    m = /^\/drive\/v3\/files\/([^/]+)$/.exec(u.pathname);
    if (m) {
      const n = byId.get(m[1]);
      if (!n) return send(404, { error: { message: 'not found' } });
      if (u.searchParams.get('alt') === 'media') { log.downloads.push(n.name); return send(200, n.data, true); }
      return send(200, { ...meta({ ...n, shortcutTo: undefined }) });
    }
    send(404, { error: { message: 'unknown ' + u.pathname } });
  });
  return { ...s, log, nodes: byId };
}

// handler(req) -> {status, json} | undefined for default. req = { body, name, userText, count, kind }
export async function startMockGemini(handler) {
  const calls = [];
  const s = await listen(async (req, res) => {
    const body = JSON.parse((await readBody(req)).toString() || '{}');
    const style = req.url.includes(':generateContent') ? 'generateContent' : 'interactions';
    const userText = style === 'interactions' ? body.input[0].text : body.contents[0].parts[0].text;
    const name = (/^Name: (.*)$/m.exec(userText) || [])[1];
    const call = { n: calls.length + 1, style, name, userText, body, headers: req.headers, url: req.url };
    calls.push(call);
    const out = (await handler(call)) || { status: 200, json: {} };
    res.writeHead(out.status || 200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(out.json));
  });
  return { ...s, calls };
}

export function interactionReply(answer, usage = { total_input_tokens: 1000, total_output_tokens: 200, total_tokens: 1200 }, status = 'completed') {
  return { status: 200, json: { id: 'v1_x', object: 'interaction', status, steps: [{ type: 'model_output', content: [{ type: 'text', text: typeof answer === 'string' ? answer : JSON.stringify(answer) }] }], usage } };
}
export function genReply(answer) {
  return { status: 200, json: { candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] }, finishReason: 'STOP' }], usageMetadata: { promptTokenCount: 900, candidatesTokenCount: 100, totalTokenCount: 1000 } } };
}

// Minimal Upstash-style REST server (POST / with ["CMD", ...args]).
export async function startMockRedis(token = 'T') {
  const kv = new Map(), hs = new Map(), log = [];
  const s = await listen(async (req, res) => {
    const send = (code, obj) => { res.writeHead(code, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(obj)); };
    if (req.headers.authorization !== `Bearer ${token}`) return send(401, { error: 'Unauthorized' });
    const cmd = JSON.parse((await readBody(req)).toString());
    log.push(cmd);
    const [c, ...a] = cmd;
    switch (c.toUpperCase()) {
      case 'SET': kv.set(a[0], String(a[1])); return send(200, { result: 'OK' });
      case 'GET': return send(200, { result: kv.has(a[0]) ? kv.get(a[0]) : null });
      case 'MGET': return send(200, { result: a.map((k) => (kv.has(k) ? kv.get(k) : null)) });
      case 'DEL': kv.delete(a[0]); hs.delete(a[0]); return send(200, { result: 1 });
      case 'INCRBY': { const v = Number(kv.get(a[0]) || 0) + Number(a[1]); kv.set(a[0], String(v)); return send(200, { result: v }); }
      case 'HSET': { const h = hs.get(a[0]) || new Map(); for (let i = 1; i < a.length; i += 2) h.set(a[i], a[i + 1]); hs.set(a[0], h); return send(200, { result: (a.length - 1) / 2 }); }
      case 'HDEL': { const h = hs.get(a[0]); a.slice(1).forEach((f) => h && h.delete(f)); return send(200, { result: 1 }); }
      case 'HGETALL': { const h = hs.get(a[0]); const flat = []; if (h) for (const [k, v] of h) flat.push(k, v); return send(200, { result: flat }); }
      default: return send(400, { error: 'ERR unknown command ' + c });
    }
  });
  return { ...s, kv, hs, log };
}
