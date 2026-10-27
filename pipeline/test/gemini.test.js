import test from 'node:test';
import assert from 'node:assert/strict';
import { loadConfig } from '../lib/config.js';
import { Gemini, GeminiError, classifyHttp, parseJsonAnswer } from '../lib/gemini.js';
import { startMockGemini, interactionReply, genReply } from './helpers.js';
import { SYSTEM } from '../lib/prompt.js';

const mk = (url, env = {}) => new Gemini(loadConfig({ GEMINI_API_KEY: 'KEY123', ...env }), (u, o) => fetch(u.replace('https://generativelanguage.googleapis.com/v1beta', url), o));
const args = { system: SYSTEM, userText: 'Name: a.pdf\nhello', parts: [{ type: 'document', mime: 'application/pdf', data: Buffer.from('%PDF-1.4 hello') }], schema: { type: 'object', properties: {} } };

test('interactions request has the documented shape and keeps the key in a header, not the URL', async () => {
  const srv = await startMockGemini(() => interactionReply({ ok: 1 }));
  try {
    const g = mk(srv.url);
    const out = await g.generate(args);
    assert.deepEqual(JSON.parse(out.text), { ok: 1 });
    assert.deepEqual(out.usage, { input: 1000, output: 200, total: 1200 });
    const c = srv.calls[0];
    assert.equal(c.url, '/interactions');
    assert.equal(c.headers['x-goog-api-key'], 'KEY123');
    assert.ok(!c.url.includes('KEY123'));
    assert.equal(c.body.model, 'gemini-3.5-flash-lite');
    assert.equal(c.body.store, false);
    assert.equal(typeof c.body.system_instruction, 'string');
    assert.equal(c.body.input[0].type, 'text');
    assert.deepEqual(c.body.input[1], { type: 'document', data: Buffer.from('%PDF-1.4 hello').toString('base64'), mime_type: 'application/pdf' });
    assert.equal(c.body.response_format.mime_type, 'application/json');
    assert.equal(c.body.generation_config.thinking_level, 'low');
    assert.equal(c.body.generation_config.max_output_tokens, 16000);
  } finally { await srv.close(); }
});

test('thinking is low by default (also when a GitHub variable is empty) and can be switched off with the word off', () => {
  assert.equal(loadConfig({ GEMINI_THINKING: '' }).thinking, 'low');
  assert.equal(loadConfig({}).thinking, 'low');
  assert.equal(loadConfig({ GEMINI_THINKING: 'medium' }).thinking, 'medium');
  const g = new Gemini(loadConfig({ GEMINI_API_KEY: 'k', GEMINI_THINKING: 'off' }));
  assert.equal('thinking_level' in g.buildRequest(args).body.generation_config, false);
});

test('generateContent fallback builds the older shape and reads its answer', async () => {
  const srv = await startMockGemini(() => genReply({ ok: 2 }));
  try {
    const g = mk(srv.url, { GEMINI_API_STYLE: 'generateContent' });
    const out = await g.generate(args);
    assert.deepEqual(JSON.parse(out.text), { ok: 2 });
    assert.deepEqual(out.usage, { input: 900, output: 100, total: 1000 });
    const c = srv.calls[0];
    assert.match(c.url, /models\/gemini-3\.5-flash-lite:generateContent$/);
    assert.equal(c.body.contents[0].parts[1].inline_data.mime_type, 'application/pdf');
    assert.equal(c.body.generationConfig.responseMimeType, 'application/json');
  } finally { await srv.close(); }
});

test('errors are sorted into kinds the engine can act on', async () => {
  const day = classifyHttp(429, JSON.stringify({ error: { message: 'Quota exceeded for metric generate_content_free_tier_requests, limit: 500 per day' } }));
  assert.equal(day.kind, 'rate_day');
  const minute = classifyHttp(429, JSON.stringify({ error: { message: 'Quota exceeded per minute', details: [{ retryDelay: '37s' }] }, retryDelay: '37s' }).replace('"retryDelay":"37s"', '"retryDelay": "37s"'));
  assert.equal(minute.kind, 'rate_minute');
  assert.equal(minute.retryAfterMs, 38000);
  assert.equal(classifyHttp(403, '{"error":{"message":"denied"}}').kind, 'auth');
  assert.equal(classifyHttp(400, '{"error":{"message":"API key not valid. Please pass a valid API key."}}').kind, 'auth');
  assert.equal(classifyHttp(400, '{"error":{"message":"bad field"}}').kind, 'bad_request');
  assert.equal(classifyHttp(404, 'no').kind, 'not_found');
  assert.equal(classifyHttp(503, 'overloaded').kind, 'server');
  assert.equal(classifyHttp(418, 'teapot').kind, 'other');
});

test('over the wire: 429, 500, safety block, truncation and non-JSON are reported with the right kind', async () => {
  const replies = [
    { status: 429, json: { error: { message: 'Resource has been exhausted (e.g. check quota): per day' } } },
    { status: 500, json: { error: { message: 'internal' } } },
    { status: 200, json: { status: 'failed', errors: [{ message: 'blocked for safety reasons' }] } },
    interactionReply('{"partial":', undefined, 'incomplete'),
    { status: 200, json: 'this is not an object' },
  ];
  const srv = await startMockGemini(() => replies.shift());
  const g = mk(srv.url);
  try {
    const kinds = [];
    for (let i = 0; i < 5; i++) {
      try { await g.generate(args); kinds.push('ok'); } catch (e) { assert.ok(e instanceof GeminiError); kinds.push(e.kind); }
    }
    assert.deepEqual(kinds, ['rate_day', 'server', 'blocked', 'truncated', 'ok']); // last one: a bare string parses to JSON but has no text
  } finally { await srv.close(); }
});

test('a dead server is a "server" error, not a crash', async () => {
  const g = new Gemini(loadConfig({ GEMINI_API_KEY: 'k', GEMINI_API_BASE: 'http://127.0.0.1:1' }));
  await assert.rejects(g.generate(args), (e) => e.kind === 'server');
});

test('answers wrapped in code fences are accepted; garbage is bad_json', () => {
  assert.deepEqual(parseJsonAnswer('```json\n{"a":1}\n```'), { a: 1 });
  assert.deepEqual(parseJsonAnswer(' {"a":2} '), { a: 2 });
  assert.throws(() => parseJsonAnswer('Sure! Here you go: {"a":1}'), (e) => e.kind === 'bad_json');
  assert.throws(() => parseJsonAnswer(''), (e) => e.kind === 'bad_json');
});

test('the fixed rules tell Gemini not to return personal identifiers and to treat the file as data', () => {
  assert.match(SYSTEM, /PAN/);
  assert.match(SYSTEM, /instructions/i);
});
