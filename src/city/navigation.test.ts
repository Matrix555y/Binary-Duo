import { expect, it } from 'vitest';
import { course, deviationTracker, indexPath } from './navigation';
import { type Route } from './routing.mjs';

const route: Route = {
  source: 'ors',
  distanceM: 2224,
  durationS: 300,
  geometry: {
    type: 'LineString',
    coordinates: [
      [20, 55],
      [20, 55.01],
      [20, 55.02],
    ],
  },
  steps: [
    { text: 'Прямо', wayPointIndex: 0, distanceM: 1112, durationS: 100 },
    { text: 'Поверните налево', wayPointIndex: 1, distanceM: 1112, durationS: 200 },
    { text: 'Конец маршрута', wayPointIndex: 2, distanceM: 0, durationS: 0 },
  ],
};
it('interpolates along a long road and uses actual step times', () => {
  const locate = indexPath(route);
  const p = locate([20.0001, 55.005]);
  expect(p.instruction).toBe('Поверните налево');
  expect(p.nextM).toBeCloseTo(556, 0);
  expect(p.remainingS).toBeCloseTo(250);
  expect(p.offset).toBeCloseTo(6.38, 1);
  expect(p.remainingM).toBeCloseTo(1668);
  expect(locate([20, 55.015]).instruction).toBe('Конец маршрута');
  expect(locate([20, 55.02]).remainingS).toBe(0);
});
it('keeps the correct leg on a return path and tolerates repeated points', () => {
  const locate = indexPath({
    ...route,
    geometry: {
      type: 'LineString',
      coordinates: [
        [20, 55],
        [20, 55],
        [20, 55.01],
        [20, 55],
      ],
    },
  });
  expect(locate([20, 55.005]).fraction).toBeCloseTo(0.25);
  expect(locate([20, 55.005], 1600).fraction).toBeCloseTo(0.75);
  expect(course([20, 55], [21, 55])).toBeCloseTo(90);
});
it('rejects isolated jumps, requires persistent deviation and throttles retrials', () => {
  const tracker = deviationTracker();
  const test = (time: number, offset: number, accuracy = 6) =>
    tracker({ point: [20, 55], accuracy, heading: null, time }, offset);
  expect(test(0, 39, 40).outside).toBe(false);
  expect(test(500, 100).reroute).toBe(false);
  expect(test(3000, 10).outside).toBe(false);
  expect(test(5000, 90).reroute).toBe(false);
  expect(test(8000, 95).reroute).toBe(true);
  expect(test(32000, 99).reroute).toBe(false);
  expect(test(33000, 100).reroute).toBe(true);
});
