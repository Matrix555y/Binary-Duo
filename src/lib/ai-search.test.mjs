import { afterEach, expect, test, vi } from 'vitest';
import { search } from '../../api/ai-search.mjs';
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});
test('без модели возвращает управление локальному поиску', async () => {
  vi.stubEnv('GEMINI_MODEL', '');
  expect(await search('панк')).toEqual({ mode: 'local' });
});
test('очищает ответ модели от чужих id и повторов', async () => {
  vi.stubEnv('LLM_PROVIDER', 'gemini');
  vi.stubEnv('GEMINI_MODEL', 'fixture');
  vi.stubEnv('GEMINI_API_KEY', 'fixture');
  vi.stubGlobal('fetch', async () =>
    Response.json({
      candidates: [{ content: { parts: [{ text: '["neriberry","missing","neriberry"]' }] } }],
    })
  );
  expect((await search('инди')).ids).toEqual(['neriberry']);
});
