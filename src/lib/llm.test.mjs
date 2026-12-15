import { afterEach, test, vi, expect } from 'vitest';
import { generateJson } from '../../api/_llm.mjs';
const run = () => generateJson({ system: 'system', user: 'query' });
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
test('none не отправляет запросов', async () => {
  vi.stubEnv('LLM_PROVIDER', 'none');
  const fetch = vi.fn();
  vi.stubGlobal('fetch', fetch);
  expect(await run()).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});
test('ошибка авторизации и неверный JSON переключают провайдер', async () => {
  vi.stubEnv('LLM_PROVIDER', 'gigachat');
  vi.stubEnv('LLM_FALLBACKS', 'openrouter,gemini');
  for (const field of ['GIGACHAT_AUTH_KEY', 'OPENROUTER_API_KEY', 'GEMINI_MODEL', 'GEMINI_API_KEY'])
    vi.stubEnv(field, 'fixture');
  vi.stubEnv('OPENROUTER_MODEL', 'fixture:free');
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(new Response(null, { status: 429 }))
    .mockResolvedValueOnce(Response.json({ choices: [{ message: { content: 'bad' } }] }))
    .mockResolvedValueOnce(
      Response.json({ candidates: [{ content: { parts: [{ text: '```json\n["ok"]\n```' }] } }] })
    );
  vi.stubGlobal('fetch', fetch);
  expect(await run()).toEqual(['ok']);
  expect(fetch).toHaveBeenCalledTimes(3);
});
test('токен используется повторно и обновляется до истечения', async () => {
  vi.useFakeTimers();
  vi.stubEnv('LLM_PROVIDER', 'gigachat');
  vi.stubEnv('GIGACHAT_AUTH_KEY', 'fixture');
  let auth = 0;
  vi.stubGlobal('fetch', async (url) => {
    if (url.endsWith('oauth'))
      return Response.json({ access_token: String(++auth), expires_at: Date.now() + 120000 });
    return Response.json({ choices: [{ message: { content: '{}' } }] });
  });
  await Promise.all([run(), run()]);
  expect(auth).toBe(1);
  vi.advanceTimersByTime(61000);
  await run();
  expect(auth).toBe(2);
});
