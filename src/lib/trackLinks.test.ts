import { test, expect } from 'vitest';
import { trackSearchLinks } from './trackLinks';
test('поиск музыки кодирует кириллицу и спецсимволы', () => {
  const [ya, sp, yt] = trackSearchLinks('Кино & ДДТ', 'А / Б + #?');
  const q = 'Кино & ДДТ А / Б + #?';
  expect(new URL(ya.href).searchParams.get('text')).toBe(q);
  expect(sp.href).toBe('https://open.spotify.com/search/' + encodeURIComponent(q));
  expect(new URL(yt.href).searchParams.get('search_query')).toBe(q);
  expect(trackSearchLinks('Кино', '  ')).toEqual(trackSearchLinks('Кино'));
});
