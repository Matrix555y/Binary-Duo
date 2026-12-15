import { expect, test } from 'vitest';
import { bands } from './data';
import { planTour, cityScore, suggestTour } from './tour';
test('старт сохраняется, ближайший город идёт первым, дуги соединяют остановки', () => {
  const route = planTour(['moscow', 'yakutsk', 'spb', 'spb', 'missing']);
  expect(route.stops.map((c) => c.id)).toEqual(['moscow', 'spb', 'yakutsk']);
  expect(route.legs[0].km).toBeGreaterThan(620);
  expect(route.legs[0].km).toBeLessThan(650);
  expect(route.legs[0].coordinates[0][0]).toBeCloseTo(route.stops[0].lon);
  expect(route.legs[0].coordinates.at(-1)?.[1]).toBeCloseTo(route.stops[1].lat);
  expect(planTour([])).toEqual({ stops: [], legs: [], km: 0 });
});
test('подбор фиксирует концы, не повторяет города и учитывает жанр', () => {
  const request = {
    start: 'kazan',
    finish: 'novosibirsk',
    genre: 'punk',
    count: 5,
    days: 14,
  } as const;
  const now = Date.parse('2026-12-15T00:00Z');
  const result = suggestTour(request, bands, now);
  expect(suggestTour(request, bands, now)).toEqual(result);
  expect(result.stops[0].id).toBe('kazan');
  expect(result.stops.at(-1)?.id).toBe('novosibirsk');
  expect(new Set(result.stops).size).toBe(5);
  expect(cityScore('moscow', 'punk', bands)).toBeGreaterThan(cityScore('moscow', 'punk', []));
  expect(suggestTour(request, []).stops).toEqual([]);
});
