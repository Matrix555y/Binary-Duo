import { test, expect, vi, afterEach } from 'vitest';
import handler from '../../api/navigator.mjs';
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
test('чат передаёт ограниченное задание и карточки без контактов', async () => {
  vi.stubEnv('LLM_PROVIDER', 'gemini');
  vi.stubEnv('GEMINI_MODEL', 'fixture');
  vi.stubEnv('GEMINI_API_KEY', 'fixture');
  vi.stubEnv('NAVIGATOR_ENABLED', 'true');
  const fetch = vi.fn(async () =>
    Response.json({
      candidates: [{ content: { parts: [{ text: '{"reply":"Gibel Sada из Калининграда."}' }] } }],
    })
  );
  vi.stubGlobal('fetch', fetch);
  async function send(text, task = 'detail') {
    let result;
    await handler(
      {
        method: 'POST',
        headers: {},
        body: {
          messages: [{ role: 'user', text }],
          discuss: { task, bandIds: ['gibelsada', 'missing'] },
        },
      },
      {
        setHeader() {},
        end(data) {
          result = JSON.parse(data);
        },
      }
    );
    return result;
  }
  expect((await send('сделай промпт про музыку')).mode).toBe('local');
  expect((await send('постпанк', 'unknown')).mode).toBe('local');
  expect(fetch).not.toHaveBeenCalled();
  expect((await send('постпанк произвольный текст')).mode).toBe('ai');
  const payload = JSON.parse(fetch.mock.calls[0][1].body).contents[0].parts[0].text;
  expect(payload).toContain('Gibel Sada');
  expect(payload).not.toMatch(/произвольный|bookingContact|links|missing|https/);
});
