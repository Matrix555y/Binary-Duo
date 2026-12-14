import { expect, test } from 'vitest';
import { bands, byCity } from './data';
test('рейтинг соответствует группам выбранного жанра и сортируется по убыванию', () => {
  const top = byCity(bands, 'postpunk');
  expect(top.flatMap((x) => x.bands)).toHaveLength(
    bands.filter((b) => b.genre === 'postpunk').length
  );
  expect(top.some((x) => x.city.id === 'kaliningrad')).toBe(true);
  expect(top.every((x, i) => !i || top[i - 1].bands.length >= x.bands.length)).toBe(true);
  expect(byCity(bands, 'unknown')).toEqual([]);
});
