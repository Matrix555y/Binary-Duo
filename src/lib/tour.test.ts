import { expect, test } from 'vitest';
import { planTour } from './tour';
test('старт сохраняется, ближайший город идёт первым, дуги соединяют остановки', () => {
  const route = planTour(['moscow', 'yakutsk', 'spb', 'spb', 'missing']);
  expect(route.stops.map((c) => c.id)).toEqual(['moscow', 'spb', 'yakutsk']);
  expect(route.legs[0].km).toBeGreaterThan(620);
  expect(route.legs[0].km).toBeLessThan(650);
  expect(route.legs[0].coordinates[0][0]).toBeCloseTo(route.stops[0].lon);
  expect(route.legs[0].coordinates.at(-1)?.[1]).toBeCloseTo(route.stops[1].lat);
  expect(planTour([])).toEqual({ stops: [], legs: [], km: 0 });
});
