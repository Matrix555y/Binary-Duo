import { expect, test } from 'vitest';
import { unwrapRing } from './antimeridian';
test('короткий переход через линию перемены дат не пересекает всю Евразию', () => {
  expect(
    unwrapRing([
      [178, 68],
      [-180, 69],
      [-175, 65],
      [178, 68],
    ])
  ).toEqual([
    [178, 68],
    [180, 69],
    [185, 65],
    [178, 68],
  ]);
});
