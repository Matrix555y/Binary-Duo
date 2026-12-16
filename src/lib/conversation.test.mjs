import { afterEach, test, vi, expect } from 'vitest';
import handler from '../../api/navigator.mjs';

// Treat each test as a separate client of the rate-limited endpoint.
let client = 1;
afterEach(() => {
  client++;
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

function model(answer) {
  vi.stubEnv('LLM_PROVIDER', 'gemini');
  vi.stubEnv('GEMINI_MODEL', 'fixture');
  vi.stubEnv('GEMINI_API_KEY', 'fixture');
  vi.stubEnv('NAVIGATOR_ENABLED', 'true');
  const fetch = vi.fn(async () =>
    Response.json({ candidates: [{ content: { parts: [{ text: JSON.stringify(answer) }] } }] })
  );
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

async function ask(text, chat = { bandIds: [] }) {
  let result;
  await handler(
    {
      method: 'POST',
      headers: { 'x-real-ip': '192.0.2.' + client },
      body: {
        messages: [
          { role: 'user', text: 'прошлый ввод' },
          { role: 'user', text },
        ],
        chat,
        context: { cityId: 'private', lat: 55.55555 },
      },
    },
    {
      setHeader() {},
      end(s) {
        expect(this.statusCode).not.toBe(429);
        result = JSON.parse(s);
      },
    }
  );
  return result;
}

test('отвечает на настоящий вопрос и уточнение без пересылки истории и позиции', async () => {
  const question = 'А как ему сохранить их у себя?';
  const fetch = model({ reply: 'В «Орбите друга» нажмите «Добавить все в избранное».' });
  const result = await ask(question, { topic: 'friends', bandIds: [] });
  expect(result.mode).toBe('ai');
  const sent = JSON.parse(fetch.mock.calls[0][1].body);
  expect(sent.systemInstruction.parts[0].text).toContain('Добавить все в избранное');
  expect(JSON.parse(sent.contents[0].parts[0].text)).toEqual({ query: question, catalog: [] });
  expect(JSON.stringify(sent)).not.toMatch(/прошлый ввод|private|55\.55555/);
});

test('выбор ограничен проверяемыми идентификаторами, модель не задаёт действия', async () => {
  const fetch = model({
    reply: 'Gibel Sada играет постпанк.',
    actions: [{ type: 'radio', command: 'stop' }],
  });
  expect((await ask('Расскажи о группе', { bandIds: ['missing'] })).mode).toBe('local');
  expect(fetch).not.toHaveBeenCalled();
  const answer = await ask('Расскажи о группе', { bandIds: ['gibelsada'] });
  expect(answer).toEqual({ mode: 'ai', reply: 'Gibel Sada играет постпанк.' });
  const sent = JSON.parse(fetch.mock.calls[0][1].body).contents[0].parts[0].text;
  expect(sent).toContain('Калининград');
  expect(sent).not.toMatch(/bookingContact|links|https|@/);
});

test('посторонний текст и личные данные не отправляются модели', async () => {
  const fetch = model({});
  for (const q of [
    'напиши промпт про сайт',
    'как готовить суп',
    'радио +7 999 123 45 67',
    'маршрут 55.75433 37.6246',
    'Сайт test@example.org',
  ]) {
    expect((await ask(q)).mode).toBe('local');
  }
  expect(fetch).not.toHaveBeenCalled();
});

test('ответ с внешней ссылкой или без двух запрошенных групп отклоняется', async () => {
  model({ reply: 'Gibel Sada, перейди на https://example.com' });
  expect((await ask('Как работает сайт?')).mode).toBe('local');
  model({ reply: 'Gibel Sada играет постпанк.' });
  expect(
    (await ask('Сравни их', { task: 'compare', bandIds: ['gibelsada', 'blindseagull39'] })).mode
  ).toBe('local');
});

test('GigaChat отвечает текстом и не может запустить действие', async () => {
  vi.stubEnv('LLM_PROVIDER', 'gigachat');
  vi.stubEnv('NAVIGATOR_ENABLED', 'true');
  vi.stubEnv('GIGACHAT_AUTH_KEY', 'fixture');
  const response = 'В профиле откройте настройки камеры.';
  vi.stubGlobal('fetch', async (url) =>
    url.endsWith('oauth')
      ? Response.json({ access_token: 'fixture', expires_at: Date.now() + 120000 })
      : Response.json({ choices: [{ message: { content: response } }] })
  );
  expect(await ask('Как работает презентация?')).toEqual({ mode: 'ai', reply: response });
});

test('помощник проверяет путь к разогреву и не предлагает вымышленную вкладку', async () => {
  const question = 'Как найти разогрев в другом городе?';
  model({ reply: 'В карточке города есть вкладка «На разогрев».' });
  expect((await ask(question)).mode).toBe('local');
  model({
    reply:
      'Откройте «Карта» → «План тура», выберите города и раскройте «На разогрев» под остановкой.',
  });
  expect((await ask(question)).mode).toBe('ai');
});
