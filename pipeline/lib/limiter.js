// Keeps every Gemini call inside the free limits:
//   - at most `rpm` calls START per minute (we aim lower than Google's cap),
//   - at most `tpm * tpmUse` tokens in any rolling 60 seconds,
//   - at most `dailyCap` calls per Pacific-time day (Google's quota day), counted in the shared store so
//     two runs on the same day can never add up to more than the cap.
// Since 1.2.2 the token guard also learns from reality: after every call the real input size (from Google's answer)
// is compared with our estimate, and later estimates are scaled up if we were too low (never down). A "429 too many
// requests" from Google pauses every worker (not just the one that got it) and makes the pace gentler for the rest of the run.
import { pacificDate, sleep as realSleep } from './util.js';

export class DailyCapReached extends Error {
  constructor(msg = 'Daily call cap reached') { super(msg); this.code = 'DAILY_CAP'; }
}

export class Limiter {
  constructor({ store, rpm = 10, tpm = 250000, tpmUse = 0.7, dailyCap = 450, now = () => Date.now(), sleep = realSleep } = {}) {
    this.store = store;
    this.interval = 60000 / rpm;
    this.tokenBudget = Math.floor(tpm * tpmUse);
    this.dailyCap = dailyCap;
    this.now = now;
    this.sleep = sleep;
    this.lastStart = -Infinity;
    this.window = []; // {t, tokens}
    this.day = null;
    this.used = 0;
    this.reserved = 0;
    this.exhausted = false; // set when Google itself says the daily quota is gone
    this.baseInterval = this.interval;
    this.baseBudget = this.tokenBudget;
    this.scale = 1; // real input tokens / our estimate, learned during the run; never below 1
    this.maxScale = 4;
    this.pausedUntil = 0; // set by backoff(): nobody starts a call before this time
    this.slowdowns = 0;
    this.peakTokens = 0; // busiest rolling 60 s as we counted it (real numbers once a call has finished)
    this.peakStarts = 0; // most calls started inside one rolling 60 s
    this._chain = Promise.resolve();
  }

  // Google said "too many requests": every worker waits, and the rest of the run goes a little slower and lighter.
  backoff(ms) {
    this.pausedUntil = Math.max(this.pausedUntil, this.now() + Math.max(0, ms));
  }
  slowDown() {
    this.slowdowns++;
    this.interval = Math.min(this.baseInterval * 3, this.interval * 1.25);
    this.tokenBudget = Math.max(Math.floor(this.baseBudget * 0.5), Math.floor(this.tokenBudget * 0.85));
  }

  _estimate(raw) {
    return Math.min(Math.ceil(Math.max(raw, 0) * this.scale), this.tokenBudget);
  }
  _learn(raw, input) {
    if (!(input > 0) || !(raw >= 1000)) return;
    const ratio = input / raw;
    if (ratio >= this.scale) this.scale = Math.min(this.maxScale, ratio); // too low: correct at once
    else this.scale = Math.max(1, this.scale - (this.scale - ratio) * 0.1); // too high: come down slowly
  }
  _notePeak(now) {
    const live = this.window.filter((w) => now - w.t < 60000);
    this.peakTokens = Math.max(this.peakTokens, live.reduce((a, w) => a + w.tokens, 0));
    this.peakStarts = Math.max(this.peakStarts, live.length);
  }
  stats() {
    return { peakTokens: this.peakTokens, peakStarts: this.peakStarts, scale: Math.round(this.scale * 100) / 100, slowdowns: this.slowdowns };
  }

  async init() {
    await this._rollDay();
    return this;
  }

  async _rollDay() {
    const d = pacificDate(this.now());
    if (d !== this.day) {
      this.day = d;
      this.used = await this.store.getNumber(`quota:${d}`);
      this.exhausted = false;
    }
  }

  // Call before looking at remaining(): if Google's day has changed since the last call, today's count is reloaded.
  async refresh() {
    await this._rollDay();
  }

  remaining() {
    return this.exhausted ? 0 : Math.max(0, this.dailyCap - this.used - this.reserved);
  }

  // A file needing `n` calls is only started when all `n` fit in today's budget.
  tryReserve(n) {
    if (this.exhausted || this.used + this.reserved + n > this.dailyCap) return false;
    this.reserved += n;
    return true;
  }
  release(n) {
    this.reserved = Math.max(0, this.reserved - n);
  }
  markExhausted() {
    this.exhausted = true;
  }

  // Waits for a free slot, then counts the call. Returns a ticket; call ticket.done(actualTotalTokens, actualInputTokens) afterwards.
  acquire(estTokens = 0, { reserved = true } = {}) {
    const run = async () => {
      await this._rollDay();
      if (this.exhausted || this.used >= this.dailyCap) throw new DailyCapReached();
      const raw = Math.max(estTokens, 0);
      let est = this._estimate(raw);
      for (;;) {
        const now = this.now();
        est = this._estimate(raw); // may have grown while we waited
        this.window = this.window.filter((w) => now - w.t < 60000);
        const sum = this.window.reduce((a, w) => a + w.tokens, 0);
        const waitRate = this.lastStart + this.interval - now;
        const waitPause = this.pausedUntil - now;
        let waitTok = 0;
        if (sum + est > this.tokenBudget && this.window.length) {
          // wait until enough old entries have left the 60 s window
          let s = sum;
          for (const w of this.window) {
            s -= w.tokens;
            waitTok = w.t + 60000 - now;
            if (s + est <= this.tokenBudget) break;
          }
        }
        const wait = Math.max(waitRate, waitTok, waitPause, 0);
        if (wait <= 0) break;
        await this.sleep(Math.ceil(wait) + 5);
      }
      const t = this.now();
      this.lastStart = t;
      const entry = { t, tokens: est };
      this.window.push(entry);
      this._notePeak(t);
      this.used = await this.store.incrby(`quota:${this.day}`, 1);
      if (reserved && this.reserved > 0) this.reserved -= 1;
      return {
        entry,
        done: (actual, input) => {
          if (actual > 0) entry.tokens = Math.min(actual, this.tokenBudget);
          this._learn(raw, input);
          this._notePeak(this.now());
        },
      };
    };
    const p = this._chain.then(run, run);
    this._chain = p.catch(() => {});
    return p;
  }
}
