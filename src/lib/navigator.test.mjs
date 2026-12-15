import { test, expect } from 'vitest';
import { validate } from '../../api/navigator.mjs';
test('валидатор очищает ссылки и проверяет действия', () => {
  const plan = validate({
    reply: '[Город](https://site.test) www.test.ru',
    actions: [
      { type: 'set_genre', genre: 'x' },
      { type: 'show_concerts', days: 1 },
      { type: 'show_bands', bandIds: ['missing', 'neriberry'] },
      { type: 'fly_to_city', cityIds: ['fake', 'kazan'] },
      { type: 'open_band', bandId: 'invalid' },
      null,
      { type: 'set_genre', genre: 'punk' },
    ],
  });
  expect(plan.reply).toBe('Город');
  expect(plan.actions).toEqual([
    { type: 'show_bands', bandIds: ['neriberry'] },
    { type: 'fly_to_city', cityIds: ['kazan'] },
  ]);
  expect(validate({ reply: 'https://test.ru', actions: [] })).toEqual({ mode: 'local' });
});
