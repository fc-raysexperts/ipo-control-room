import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/config.js';

test('empty GitHub variables use the built-in values', () => {
  const c = loadConfig({ GEMINI_RPM_TARGET: '', GEMINI_DAILY_CAP: '', GEMINI_TPM_USE: '', INGEST_CONCURRENCY: '', GEMINI_MODEL: '' });
  assert.equal(c.rpm, 9);
  assert.equal(c.dailyCap, 450);
  assert.equal(c.tpmUse, 0.7);
  assert.equal(c.concurrency, 3);
  assert.equal(c.model, 'gemini-3.5-flash-lite');
});

test('a typo or an impossible value in a setting cannot switch a safety limit off', () => {
  const c = loadConfig({ GEMINI_RPM_TARGET: 'ten', GEMINI_TPM_USE: '0', GEMINI_DAILY_CAP: '-5', INGEST_CONCURRENCY: '0', GEMINI_TPM: 'abc', INGEST_MAX_TRIES: '0', RUN_BUDGET_MINUTES: 'x' });
  assert.equal(c.rpm, 9);
  assert.equal(c.tpmUse, 0.7);
  assert.equal(c.dailyCap, 450);
  assert.equal(c.concurrency, 3);
  assert.equal(c.tpm, 250000);
  assert.equal(c.maxTries, 3);
  assert.equal(c.runBudgetMinutes, 150);
  const d = loadConfig({ GEMINI_TPM_USE: '5' });
  assert.equal(d.tpmUse, 0.7, 'more than 100% of the limit is not accepted');
});

test('sensible values are taken as written', () => {
  const c = loadConfig({ GEMINI_RPM_TARGET: ' 8 ', GEMINI_TPM_USE: '0.6', GEMINI_DAILY_CAP: '300', INGEST_CONCURRENCY: '2' });
  assert.equal(c.rpm, 8);
  assert.equal(c.tpmUse, 0.6);
  assert.equal(c.dailyCap, 300);
  assert.equal(c.concurrency, 2);
});
