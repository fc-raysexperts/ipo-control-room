// Keeps every Gemini call inside the free limits:
//   - at most `rpm` calls per minute (we aim lower than Google's cap),
//   - at most `tpm * tpmUse` tokens in any rolling 60 seconds,
//   - at most `dailyCap` calls per Pacific-time day (Google's quota day), counted in the shared store so
//     two runs on the same day can never add up to more than the cap.
import { pacificDate, sleep as realSleep } from './util.js';

export class DailyCapReached extends Error {
  constructor(msg = 'Daily call cap reached') { super(msg); this.code = 'DAILY_CAP'; }
}

export class Limiter {
  constructor({ store, rpm = 10, tpm = 250000, tpmUse = 0.8, dailyCap = 450, now = () => Date.now(), sleep = realSleep } = {}) {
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
    this._chain = Promise.resolve();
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

  // Waits for a free slot, then counts the call. Returns a ticket; call ticket.done(actualTokens) afterwards.
  acquire(estTokens = 0, { reserved = true } = {}) {
    const run = async () => {
      await this._rollDay();
      if (this.exhausted || this.used >= this.dailyCap) throw new DailyCapReached();
      const est = Math.min(Math.max(estTokens, 0), this.tokenBudget);
      for (;;) {
        const now = this.now();
        this.window = this.window.filter((w) => now - w.t < 60000);
        const sum = this.window.reduce((a, w) => a + w.tokens, 0);
        const waitRate = this.lastStart + this.interval - now;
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
        const wait = Math.max(waitRate, waitTok, 0);
        if (wait <= 0) break;
        await this.sleep(Math.ceil(wait) + 5);
      }
      const t = this.now();
      this.lastStart = t;
      const entry = { t, tokens: est };
      this.window.push(entry);
      this.used = await this.store.incrby(`quota:${this.day}`, 1);
      if (reserved && this.reserved > 0) this.reserved -= 1;
      return { entry, done: (actual) => { if (actual > 0) entry.tokens = Math.min(actual, this.tokenBudget); } };
    };
    const p = this._chain.then(run, run);
    this._chain = p.catch(() => {});
    return p;
  }
}
