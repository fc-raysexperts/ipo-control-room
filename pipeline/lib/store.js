// Storage. Production uses Upstash Redis (free tier, REST). Without credentials it falls back to a
// local JSON file so the worker can be run and tested anywhere.
import fs from 'node:fs';
import path from 'node:path';
import { sleep } from './util.js';

const NS = 'rpel:';

class RedisStore {
  constructor(url, token, fetchImpl = fetch) {
    this.kind = 'upstash';
    this.url = url.replace(/\/$/, '');
    this.token = token;
    this.fetch = fetchImpl;
  }
  async cmd(args) {
    let lastErr;
    for (let i = 0; i < 4; i++) {
      let retryable = true;
      try {
        const r = await this.fetch(this.url, {
          method: 'POST',
          headers: { Authorization: `Bearer ${this.token}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(args),
        });
        const j = await r.json().catch(() => ({}));
        if (r.ok && !j.error) return j.result;
        lastErr = new Error(`Upstash ${args[0]} failed: ${j.error || r.status}`);
        if (r.status < 500 && r.status !== 429) retryable = false; // wrong token, bad command: retrying will not help
      } catch (e) {
        lastErr = e; // network problem: retry
      }
      if (!retryable) throw lastErr;
      await sleep(500 * 2 ** i);
    }
    throw lastErr;
  }
  async get(key) {
    const v = await this.cmd(['GET', NS + key]);
    return v == null ? null : JSON.parse(v);
  }
  async set(key, val) {
    await this.cmd(['SET', NS + key, JSON.stringify(val)]);
  }
  async mget(keys) {
    if (!keys.length) return [];
    const out = [];
    for (let i = 0; i < keys.length; i += 200) {
      const part = await this.cmd(['MGET', ...keys.slice(i, i + 200).map((k) => NS + k)]);
      out.push(...part.map((v) => (v == null ? null : JSON.parse(v))));
    }
    return out;
  }
  async hgetall(key) {
    const r = await this.cmd(['HGETALL', NS + key]);
    const o = {};
    if (Array.isArray(r)) for (let i = 0; i < r.length; i += 2) o[r[i]] = JSON.parse(r[i + 1]);
    else if (r && typeof r === 'object') for (const k of Object.keys(r)) o[k] = JSON.parse(r[k]);
    return o;
  }
  async hset(key, obj) {
    const ks = Object.keys(obj);
    for (let i = 0; i < ks.length; i += 200) {
      const args = ['HSET', NS + key];
      for (const k of ks.slice(i, i + 200)) args.push(k, JSON.stringify(obj[k]));
      if (args.length > 2) await this.cmd(args);
    }
  }
  async hdel(key, fields) {
    if (fields.length) await this.cmd(['HDEL', NS + key, ...fields]);
  }
  async incrby(key, n) {
    return Number(await this.cmd(['INCRBY', NS + key, n]));
  }
  async getNumber(key) {
    const v = await this.cmd(['GET', NS + key]);
    return v == null ? 0 : Number(v);
  }
  async del(key) {
    await this.cmd(['DEL', NS + key]);
  }
}

class FileStore {
  constructor(file) {
    this.kind = 'file';
    this.file = file;
    this.data = { kv: {}, hash: {}, num: {} };
    try {
      this.data = { ...this.data, ...JSON.parse(fs.readFileSync(file, 'utf8')) };
    } catch { /* new store */ }
  }
  _save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = this.file + '.tmp';
    fs.writeFileSync(tmp, JSON.stringify(this.data));
    fs.renameSync(tmp, this.file);
  }
  async get(key) { return key in this.data.kv ? JSON.parse(this.data.kv[key]) : null; }
  async set(key, val) { this.data.kv[key] = JSON.stringify(val); this._save(); }
  async mget(keys) { return Promise.all(keys.map((k) => this.get(k))); }
  async hgetall(key) {
    const h = this.data.hash[key] || {};
    return Object.fromEntries(Object.entries(h).map(([k, v]) => [k, JSON.parse(v)]));
  }
  async hset(key, obj) {
    const h = (this.data.hash[key] ||= {});
    for (const [k, v] of Object.entries(obj)) h[k] = JSON.stringify(v);
    this._save();
  }
  async hdel(key, fields) {
    const h = this.data.hash[key] || {};
    for (const f of fields) delete h[f];
    this._save();
  }
  async incrby(key, n) { this.data.num[key] = (this.data.num[key] || 0) + n; this._save(); return this.data.num[key]; }
  async getNumber(key) { return this.data.num[key] || 0; }
  async del(key) { delete this.data.kv[key]; delete this.data.hash[key]; delete this.data.num[key]; this._save(); }
}

export function createStore(cfg, fetchImpl) {
  if (cfg.redisUrl && cfg.redisToken) return new RedisStore(cfg.redisUrl, cfg.redisToken, fetchImpl);
  return new FileStore(cfg.stateFile);
}
export { RedisStore, FileStore };
