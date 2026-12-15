import { expect, test } from 'vitest';
import { cities } from './data';
import { keywordSearch } from './search';

test('понимает город в родительном падеже, название и пустой результат', () => {
  const results = keywordSearch('постпанк из Калининграда');
  expect(results.map((b) => b.name)).toContain('Gibel Sada');
  expect(results.every((b) => b.cityId === 'kaliningrad' && b.genre === 'postpunk')).toBe(true);
  expect(keywordSearch('Neriberry')).toHaveLength(1);
  expect(keywordSearch('несуществующееимя')).toHaveLength(0);
});

test('распознаёт дефисный жанр, латинский запрос и город в разных формах', () => {
  const results = keywordSearch('мрачный пост-панк из Санкт-Петербурга');
  expect(results.map((b) => b.name)).toEqual(['LIVINROOM']);
  expect(keywordSearch('post punk spb')).toEqual(keywordSearch('постпанк из Петербурга'));
  const rostov = keywordSearch('хип-хоп из Ростова-на-Дону').map((b) => b.id);
  if (cities.some((city) => city.id === 'rostov')) expect(rostov).toContain('kasta');
  else expect(rostov).toEqual([]);
  expect(keywordSearch('indie Yakutsk').some((b) => b.name === 'Neriberry')).toBe(true);
});
