import { expect, test } from 'vitest';
import { renderRatio } from './resolution';
test('плотность зависит от площади карты и возможности устройства', () => {
  expect(renderRatio(375, 340, 3, false)).toBe(3);
  expect(renderRatio(375, 340, 3, true)).toBe(1.75);
  expect(renderRatio(900, 600, 1, false)).toBe(1);
  expect(renderRatio(0, 0, 2, false)).toBe(2);
  expect(renderRatio(2000, 1100, 3, false) ** 2 * 2000 * 1100).toBeLessThanOrEqual(3600000);
});
