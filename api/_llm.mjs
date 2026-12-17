import { randomUUID } from 'node:crypto';

import { Agent } from 'undici';
import { readFileSync } from 'node:fs';
import { rootCertificates } from 'node:tls';

const gigaAgent = new Agent({
  connect: {
    ca: [...rootCertificates, readFileSync(new URL('./russian-root.pem', import.meta.url), 'utf8')],
  },
});
let token;
let pending = 0;
let tail = Promise.resolve();
async function request(url, body, signal, headers = {}) {
  const scoped = ['ngw.devices.sberbank.ru', 'api.giga.chat'].includes(new URL(url).hostname);
  const response = await fetch(url, {
    ...(scoped ? { dispatcher: gigaAgent, redirect: 'error' } : {}),
    method: 'POST',
    signal,
    headers: { 'Content-Type': 'application/json', ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
  if (!response.ok) throw Error('HTTP ' + response.status);
  return response.json();
}

async function giga(messages, signal) {
  const key = process.env.GIGACHAT_AUTH_KEY;
  if (!key || pending >= 3) return null;
  pending++;
  const task = tail.then(async () => {
    signal.throwIfAborted();
    if (!token || token.expires_at <= Date.now() + 60000) {
      token = await request(
        'https://ngw.devices.sberbank.ru:9443/api/v2/oauth',
        'scope=GIGACHAT_API_PERS',
        signal,
        {
          'Content-Type': 'application/x-www-form-urlencoded',
          RqUID: randomUUID(),
          Authorization: 'Basic ' + key,
        }
      );
      if (!token?.access_token || !Number.isFinite(token.expires_at)) {
        token = null;
        return null;
      }
    }
    try {
      const result = await request(
        'https://api.giga.chat/v1/chat/completions',
        { model: process.env.GIGACHAT_MODEL || 'GigaChat-2-Pro', messages, max_tokens: 850 },
        signal,
        { Authorization: 'Bearer ' + token.access_token }
      );
      return result.choices?.[0]?.message?.content;
    } catch (error) {
      token = null;
      throw error;
    }
  });
  tail = task
    .catch(() => {})
    .finally(() => {
      pending--;
    });
  let rejectTimeout;
  const timeout = new Promise((_, reject) => {
    rejectTimeout = () => reject(signal.reason);
    signal.addEventListener('abort', rejectTimeout, { once: true });
  });
  try {
    return await Promise.race([task, timeout]);
  } finally {
    signal.removeEventListener('abort', rejectTimeout);
  }
}

async function complete(provider, system, user, signal) {
  const messages = [
    { role: 'system', content: system },
    { role: 'user', content: user },
  ];
  if (provider === 'gigachat') return giga(messages, signal);
  if (provider === 'openrouter') {
    const model = process.env.OPENROUTER_MODEL;
    const key = process.env.OPENROUTER_API_KEY;
    if (!key || !model?.endsWith(':free')) return null;
    const result = await request(
      'https://openrouter.ai/api/v1/chat/completions',
      { messages, model, max_tokens: 850 },
      signal,
      { Authorization: 'Bearer ' + key }
    );
    return result.choices?.[0]?.message?.content;
  }
  if (provider === 'gemini') {
    const model = process.env.GEMINI_MODEL;
    const key = process.env.GEMINI_API_KEY;
    if (!key || !model || !/^[\w.-]+$/.test(model)) return null;
    const result = await request(
      'https://generativelanguage.googleapis.com/v1beta/models/' + model + ':generateContent',
      {
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ parts: [{ text: user }] }],
        generationConfig: { responseMimeType: 'application/json', maxOutputTokens: 850 },
      },
      signal,
      { 'x-goog-api-key': key }
    );
    return result.candidates?.[0]?.content?.parts?.findLast((p) => typeof p.text === 'string')
      ?.text;
  }
  return null;
}

export async function generateJson({ system, user, timeoutMs = 8000, chat = false }) {
  const primary =
    process.env.LLM_PROVIDER || (process.env.GIGACHAT_AUTH_KEY ? 'gigachat' : 'gemini');
  if (primary === 'none') return null;
  const chain = [
    ...new Set([
      primary,
      ...(process.env.LLM_FALLBACKS || '')
        .split(',')
        .map((p) => p.trim())
        .filter(Boolean),
    ]),
  ];
  const end = Date.now() + timeoutMs;
  for (const [index, provider] of chain.entries()) {
    const budget = Math.floor((end - Date.now()) / (chain.length - index));
    if (budget < 1) break;
    try {
      const plain = chat && provider === 'gigachat';
      const prompt = !chat
        ? system
        : system +
          (plain
            ? '\nОтветь пользователю обычным текстом без разметки и JSON.'
            : '\nВерни только валидный JSON {"reply":"ответ пользователю"}.');
      const text = await complete(provider, prompt, user, AbortSignal.timeout(budget));
      if (typeof text !== 'string') continue;
      if (plain && text.trim() && !text.trim().startsWith('{')) return { reply: text.trim() };
      const value = JSON.parse(
        text
          .trim()
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/, '')
      );
      if (value && typeof value === 'object') return value;
    } catch {
      /* Try the next configured provider within the original time limit. */
    }
  }
  return null;
}
