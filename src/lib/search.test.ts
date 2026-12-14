import { expect, test } from 'vitest';
import { keywordSearch } from './search';
test('понимает город в родительном падеже, название и пустой результат', () => {
  const results = keywordSearch('постпанк из Калининграда');
  expect(results.map((b) => b.name)).toContain('Gibel Sada');
  expect(results.every((b) => b.cityId === 'kaliningrad' && b.genre === 'postpunk')).toBe(true);
  expect(keywordSearch('Neriberry')).toHaveLength(1);
  expect(keywordSearch('несуществующееимя')).toHaveLength(0);
});
