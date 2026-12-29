// Google Drive access with your own account (OAuth refresh token). Read-only.
import { sleep, pool } from './util.js';

const FOLDER = 'application/vnd.google-apps.folder';
const SHORTCUT = 'application/vnd.google-apps.shortcut';
const GOOGLE_EXPORT = {
  'application/vnd.google-apps.document': { mime: 'application/pdf', ext: '.pdf' },
  'application/vnd.google-apps.presentation': { mime: 'application/pdf', ext: '.pdf' },
  'application/vnd.google-apps.spreadsheet': {
    mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', ext: '.xlsx',
  },
};

export class Drive {
  constructor(cfg, fetchImpl = fetch) {
    this.cfg = cfg;
    this.fetch = fetchImpl;
    this.accessToken = null;
    this.expiresAt = 0;
  }

  async token(force = false) {
    if (!force && this.accessToken && Date.now() < this.expiresAt - 60000) return this.accessToken;
    const { driveClientId, driveClientSecret, driveRefreshToken, driveTokenUrl } = this.cfg;
    if (!driveClientId || !driveClientSecret || !driveRefreshToken) {
      throw Object.assign(new Error('Google credentials are missing (GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET / GOOGLE_REFRESH_TOKEN).'), { code: 'NO_CREDENTIALS' });
    }
    const r = await this.fetch(driveTokenUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        client_id: driveClientId, client_secret: driveClientSecret,
        refresh_token: driveRefreshToken, grant_type: 'refresh_token',
      }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok || !j.access_token) {
      const why = j.error_description || j.error || r.status;
      throw Object.assign(new Error(`Google sign-in failed: ${why}. If this says invalid_grant, the refresh token has expired or been revoked; create a new one in the OAuth Playground.`), { code: 'AUTH' });
    }
    this.accessToken = j.access_token;
    this.expiresAt = Date.now() + (j.expires_in || 3600) * 1000;
    return this.accessToken;
  }

  async request(pathAndQuery, { raw = false } = {}) {
    const url = this.cfg.driveApiBase + pathAndQuery;
    let lastErr;
    for (let attempt = 0; attempt < 5; attempt++) {
      let r;
      try {
        r = await this.fetch(url, { headers: { Authorization: `Bearer ${await this.token()}` } });
      } catch (e) {
        lastErr = e;
        await sleep(1000 * 2 ** attempt);
        continue;
      }
      if (r.ok) return raw ? Buffer.from(await r.arrayBuffer()) : r.json();
      if (r.status === 401) { await this.token(true); lastErr = new Error('401'); continue; }
      const body = await r.text().catch(() => '');
      lastErr = Object.assign(new Error(`Drive ${r.status}: ${body.slice(0, 300)}`), { status: r.status });
      if (r.status === 429 || r.status >= 500 || (r.status === 403 && /rate|quota/i.test(body))) {
        await sleep(1000 * 2 ** attempt);
        continue;
      }
      throw lastErr;
    }
    throw lastErr;
  }

  async getFile(id) {
    const fields = encodeURIComponent('id,name,mimeType,size,md5Checksum,modifiedTime,shortcutDetails(targetId,targetMimeType)');
    return this.request(`/drive/v3/files/${id}?fields=${fields}&supportsAllDrives=true`);
  }

  async listChildren(folderId) {
    const out = [];
    let pageToken = '';
    const fields = encodeURIComponent('nextPageToken,files(id,name,mimeType,size,md5Checksum,modifiedTime,shortcutDetails(targetId,targetMimeType))');
    do {
      const q = encodeURIComponent(`'${folderId}' in parents and trashed=false`);
      const j = await this.request(
        `/drive/v3/files?q=${q}&pageSize=1000&fields=${fields}&supportsAllDrives=true&includeItemsFromAllDrives=true${pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''}`);
      out.push(...(j.files || []));
      pageToken = j.nextPageToken || '';
    } while (pageToken);
    return out;
  }

  // Walks the whole tree below rootId. Returns { files, folders, incomplete, folderIds } with paths relative to the root.
  async walk(rootId, { concurrency = 6, onProgress } = {}) {
    const files = [];
    const seenFolders = new Set([rootId]);
    const seenFiles = new Set();
    const incomplete = [];
    const folderIds = {}; // folder path -> Drive id, for every folder reached (the website links each folder with it)
    let queue = [{ id: rootId, path: '' }];
    let folders = 0;
    while (queue.length) {
      const next = [];
      await pool(queue, concurrency, async (f) => {
        if (f.path) folderIds[f.path] = f.id;
        let kids;
        try {
          kids = await this.listChildren(f.id);
        } catch (e) {
          // A folder that cannot be opened (deleted, unshared, shortcut to somewhere without access) must not stop the whole listing.
          // The root folder and sign-in problems are still fatal: without them nothing can be listed at all.
          if (f.id === rootId || e.code === 'AUTH' || e.code === 'NO_CREDENTIALS') throw e;
          incomplete.push(`${f.path || '(top)'}: ${String(e.message || e).slice(0, 120)}`);
          return;
        }
        folders++;
        for (const k of kids) {
          const p = f.path ? `${f.path}/${k.name}` : k.name;
          let item = k;
          let shortcutOf = null;
          if (k.mimeType === SHORTCUT) {
            const t = k.shortcutDetails;
            if (!t || !t.targetId) continue;
            if (t.targetMimeType === FOLDER) {
              if (!seenFolders.has(t.targetId)) { seenFolders.add(t.targetId); next.push({ id: t.targetId, path: p }); }
              continue;
            }
            try { item = await this.getFile(t.targetId); } catch { continue; } // no access to the target
            shortcutOf = k.id;
          }
          if (item.mimeType === FOLDER) {
            if (!seenFolders.has(item.id)) { seenFolders.add(item.id); next.push({ id: item.id, path: p }); }
            continue;
          }
          if (seenFiles.has(item.id)) continue;
          seenFiles.add(item.id);
          files.push({
            id: item.id, name: k.name, path: f.path, mime: item.mimeType,
            size: item.size != null ? Number(item.size) : null,
            md5: item.md5Checksum || null, modified: item.modifiedTime || null, shortcutOf,
          });
        }
        if (onProgress) onProgress({ folders, files: files.length });
      });
      queue = next;
    }
    return { files, folders, incomplete, folderIds };
  }

  // Returns { buf, mime, name } (Google-native files are exported first).
  async download(file) {
    const exp = GOOGLE_EXPORT[file.mime];
    if (exp) {
      const buf = await this.request(`/drive/v3/files/${file.id}/export?mimeType=${encodeURIComponent(exp.mime)}`, { raw: true });
      return { buf, mime: exp.mime, name: file.name.endsWith(exp.ext) ? file.name : file.name + exp.ext };
    }
    const buf = await this.request(`/drive/v3/files/${file.id}?alt=media&supportsAllDrives=true&acknowledgeAbuse=false`, { raw: true });
    return { buf, mime: file.mime, name: file.name };
  }
}
export { FOLDER, SHORTCUT, GOOGLE_EXPORT };
