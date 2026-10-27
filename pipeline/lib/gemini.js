// Talks to Gemini over plain HTTPS. Google's current documentation uses the "interactions" endpoint;
// the older "generateContent" endpoint is kept as a switch (GEMINI_API_STYLE) in case it is needed.
// One call = one file (or one window of a very long file). Nothing is ever bundled.

export class GeminiError extends Error {
  constructor(message, kind, extra = {}) {
    super(message);
    this.kind = kind; // rate_day | rate_minute | server | auth | not_found | bad_request | blocked | truncated | bad_json | other
    Object.assign(this, extra);
  }
}

export function classifyHttp(status, text) {
  let body = null;
  try { body = JSON.parse(text); } catch { /* not json */ }
  const msg = String((body && body.error && body.error.message) || text || `HTTP ${status}`).slice(0, 600);
  if (status === 429) {
    const day = /per ?day|daily|requests_per_day/i.test(text);
    const m = /"retryDelay"\s*:\s*"(\d+(?:\.\d+)?)s"/.exec(text) || /retry in (\d+(?:\.\d+)?)s/i.exec(text);
    return new GeminiError(msg, day ? 'rate_day' : 'rate_minute', { status, retryAfterMs: m ? Math.ceil(parseFloat(m[1]) * 1000) + 1000 : null });
  }
  if (status === 401 || status === 403 || /API key not valid|API_KEY_INVALID/i.test(text)) return new GeminiError(msg, 'auth', { status });
  if (status === 404) return new GeminiError(msg, 'not_found', { status });
  if (status === 400) return new GeminiError(msg, 'bad_request', { status });
  if (status === 408 || status >= 500) return new GeminiError(msg, 'server', { status });
  return new GeminiError(msg, 'other', { status });
}

const b64 = (buf) => Buffer.from(buf).toString('base64');

export class Gemini {
  constructor(cfg, fetchImpl = fetch) {
    this.cfg = cfg;
    this.fetch = fetchImpl;
  }

  buildRequest({ system, userText, parts, schema }, overrides = {}) {
    const cfg = { ...this.cfg, ...overrides };
    const headers = { 'Content-Type': 'application/json', 'x-goog-api-key': cfg.geminiKey };
    if (cfg.apiStyle === 'generateContent') {
      const gc = {
        temperature: 0,
        responseMimeType: 'application/json',
        responseJsonSchema: schema,
        maxOutputTokens: cfg.maxOutputTokens,
      };
      if (cfg.thinking) gc.thinkingConfig = { thinkingLevel: cfg.thinking };
      return {
        url: `${cfg.apiBase}/models/${cfg.model}:generateContent`, headers,
        body: {
          systemInstruction: { parts: [{ text: system }] },
          contents: [{ role: 'user', parts: [{ text: userText }, ...parts.map((p) => (p.type === 'text' ? { text: p.text } : { inline_data: { mime_type: p.mime, data: b64(p.data) } }))] }],
          generationConfig: gc,
        },
      };
    }
    const gen = { max_output_tokens: cfg.maxOutputTokens };
    if (cfg.thinking) gen.thinking_level = cfg.thinking;
    return {
      url: `${cfg.apiBase}/interactions`, headers,
      body: {
        model: cfg.model,
        system_instruction: system,
        input: [{ type: 'text', text: userText }, ...parts.map((p) => (p.type === 'text' ? { type: 'text', text: p.text } : { type: p.type, data: b64(p.data), mime_type: p.mime }))],
        response_format: { type: 'text', mime_type: 'application/json', schema },
        generation_config: gen,
        store: false, // do not keep a copy of the file on Google's side
      },
    };
  }

  parse(j) {
    if (this.cfg.apiStyle === 'generateContent') {
      const c = j.candidates && j.candidates[0];
      if (!c) {
        const why = j.promptFeedback && j.promptFeedback.blockReason;
        throw new GeminiError(`No answer returned${why ? ` (blocked: ${why})` : ''}`, why ? 'blocked' : 'other');
      }
      const finish = c.finishReason;
      if (['SAFETY', 'RECITATION', 'PROHIBITED_CONTENT', 'BLOCKLIST', 'SPII'].includes(finish)) throw new GeminiError(`Blocked by Gemini (${finish})`, 'blocked');
      const text = ((c.content && c.content.parts) || []).map((p) => p.text || '').join('');
      const u = j.usageMetadata || {};
      const usage = { input: u.promptTokenCount || 0, output: (u.candidatesTokenCount || 0) + (u.thoughtsTokenCount || 0), total: u.totalTokenCount || 0 };
      if (finish === 'MAX_TOKENS') throw new GeminiError('Answer was cut off (output limit)', 'truncated', { usage });
      return { text, usage, finish };
    }
    const status = j.status;
    if (status === 'failed' || status === 'cancelled') {
      const e = (j.errors && j.errors[0]) || {};
      throw new GeminiError(`Interaction ${status}: ${e.message || e.code || ''}`.trim(), /safety|block|prohibit/i.test(JSON.stringify(e)) ? 'blocked' : 'server');
    }
    const steps = j.steps || j.outputs || [];
    const texts = [];
    for (const s of steps) {
      if (s.type === 'model_output') for (const c of s.content || []) if (c.type === 'text') texts.push(c.text);
      if (s.type === 'text' && s.text) texts.push(s.text);
    }
    const u = j.usage || {};
    const usage = {
      input: u.total_input_tokens || 0,
      output: (u.total_output_tokens || 0) + (u.total_thought_tokens || 0),
      total: u.total_tokens || (u.total_input_tokens || 0) + (u.total_output_tokens || 0),
    };
    if (status === 'incomplete') throw new GeminiError('Answer was cut off (output limit)', 'truncated', { usage });
    return { text: texts.join(''), usage, finish: status };
  }

  async generate(args, overrides = {}) {
    const { url, headers, body } = this.buildRequest(args, overrides);
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 300000);
    let r, text;
    try {
      r = await this.fetch(url, { method: 'POST', headers, body: JSON.stringify(body), signal: ctl.signal });
      text = await r.text();
    } catch (e) {
      throw new GeminiError(`Network problem talking to Gemini: ${e.message}`, 'server');
    } finally {
      clearTimeout(timer);
    }
    if (!r.ok) throw classifyHttp(r.status, text);
    let j;
    try { j = JSON.parse(text); } catch { throw new GeminiError('Gemini returned something that is not JSON', 'server'); }
    return this.parse(j);
  }
}

export function parseJsonAnswer(text) {
  let t = String(text || '').trim();
  if (t.startsWith('```')) t = t.replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '');
  try {
    return JSON.parse(t);
  } catch {
    throw new GeminiError('Answer was not valid JSON', 'bad_json');
  }
}
