import { expect, test } from 'vitest';
import { bands, byCity } from './data';
test('фильтр по жанру и сортировка по числу групп', () => {
  expect(byCity(bands, '')[0].city.id).toBe('yakutsk');
  expect(byCity(bands, 'folk')).toHaveLength(1);
});
