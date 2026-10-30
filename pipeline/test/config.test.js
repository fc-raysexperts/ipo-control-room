import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/config.js';

test('empty GitHub variables use the built-in values', () => {
  const c = loadConfig({ GEMINI_RPM_TARGET: '', GEMINI_DAILY_CAP: '', GEMINI_TPM_USE: '', INGEST_CONCURRENCY: '', GEMINI_MODEL: '' });
  assert.equal(c.rpm, 11);
  assert.equal(c.dailyCap, 475);
  assert.equal(c.tpmUse, 0.8);
  assert.equal(c.concurrency, 4);
  assert.equal(c.model, 'gemini-3.5-flash-lite');
});

test('a typo or an impossible value in a setting cannot switch a safety limit off', () => {
  const c = loadConfig({ GEMINI_RPM_TARGET: 'ten', GEMINI_TPM_USE: '0', GEMINI_DAILY_CAP: '-5', INGEST_CONCURRENCY: '0', GEMINI_TPM: 'abc', INGEST_MAX_TRIES: '0', RUN_BUDGET_MINUTES: 'x' });
  assert.equal(c.rpm, 11);
  assert.equal(c.tpmUse, 0.8);
  assert.equal(c.dailyCap, 475);
  assert.equal(c.concurrency, 4);
  assert.equal(c.tpm, 250000);
  assert.equal(c.maxTries, 3);
  assert.equal(c.runBudgetMinutes, 150);
  const d = loadConfig({ GEMINI_TPM_USE: '5' });
  assert.equal(d.tpmUse, 0.8, 'more than 100% of the limit is not accepted');
});

test('sensible values are taken as written', () => {
  const c = loadConfig({ GEMINI_RPM_TARGET: ' 8 ', GEMINI_TPM_USE: '0.6', GEMINI_DAILY_CAP: '300', INGEST_CONCURRENCY: '2' });
  assert.equal(c.rpm, 8);
  assert.equal(c.tpmUse, 0.6);
  assert.equal(c.dailyCap, 300);
  assert.equal(c.concurrency, 2);
});

test('scanned-page check settings: on by default, installed by the job on GitHub only, bad values fall back', () => {
  const d = loadConfig({});
  assert.equal(d.ocr, true); assert.equal(d.ocrMinutes, 25); assert.equal(d.ocrDpi, 300); assert.equal(d.ocrInstall, false);
  assert.equal(loadConfig({ GITHUB_ACTIONS: 'true' }).ocrInstall, true, 'on the GitHub machine the programs are installed when needed');
  assert.equal(loadConfig({ GITHUB_ACTIONS: 'true', OCR_INSTALL: '0' }).ocrInstall, false);
  assert.equal(loadConfig({ OCR_INSTALL: '1' }).ocrInstall, true);
  assert.equal(loadConfig({ OCR_CHECK: 'off' }).ocr, false);
  assert.equal(loadConfig({ OCR_CHECK: ' OFF ' }).ocr, false);
  assert.equal(loadConfig({ OCR_CHECK: '' }).ocr, true, 'an empty GitHub variable means "not set"');
  const bad = loadConfig({ OCR_MINUTES: 'x', OCR_DPI: '5' });
  assert.equal(bad.ocrMinutes, 25); assert.equal(bad.ocrDpi, 300);
  assert.equal(loadConfig({ OCR_MINUTES: '40', OCR_DPI: '200' }).ocrMinutes, 40);
});

test('the built-in pace stays inside Google\'s free limits (15 calls and 250,000 tokens a minute, 500 a day)', () => {
  const c = loadConfig({});
  // Google counts a call when it finishes: calls started in a minute plus calls still running can all land in one minute
  assert.ok(c.rpm + c.concurrency <= 15, `${c.rpm} started + ${c.concurrency} running must stay at 15 or less`);
  assert.ok(Math.floor(c.tpm * c.tpmUse) <= 200000, 'our token estimate may use 200,000 of the 250,000 at most');
  assert.ok(c.dailyCap <= c.rpd - 25, 'at least 25 calls of the 500 a day stay free for retries');
});

test('every setting that the README offers as a GitHub variable is passed on by the workflow', async () => {
  const { readFileSync } = await import('node:fs');
  const yml = readFileSync(new URL('../../.github/workflows/ingest.yml', import.meta.url), 'utf8');
  for (const name of ['GEMINI_RPM_TARGET', 'GEMINI_TPM_USE', 'GEMINI_DAILY_CAP', 'INGEST_CONCURRENCY']) {
    assert.match(yml, new RegExp(`${name}: \\$\\{\\{ vars\\.${name} \\}\\}`), `${name} must be passed from the GitHub variable`);
  }
});
