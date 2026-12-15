import { expect, test } from 'vitest';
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
  expect(keywordSearch('хип-хоп из Ростова-на-Дону').map((b) => b.id)).toContain('kasta');
  expect(keywordSearch('indie Yakutsk').some((b) => b.name === 'Neriberry')).toBe(true);
});
