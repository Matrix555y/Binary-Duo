import { it, expect } from 'vitest';
import { flight } from './camera';
import routes from '../../data/routes/demo.json';
import type { Point } from './routing.mjs';
it('flies each saved path by time with bounded turns at 60 Hz', () => {
  for (const route of Object.values(routes)) {
    const path = route.geometry.coordinates as Point[];
    const { duration, pose } = flight(path);
    expect(duration).toBeGreaterThanOrEqual(25000);
    expect(duration).toBeLessThanOrEqual(40000);
    expect(pose(0).center).toEqual(path[0]);
    expect(pose(duration).center).toEqual(path.at(-1));
    const half = pose(duration / 2);
    let max = 0;
    for (let t = 0; t < duration; t += 1000 / 60)
      max = Math.max(max, Math.abs(pose(t + 1000 / 60).bearing - pose(t).bearing));
    expect(max).toBeLessThan(8);
    expect(pose(duration / 2)).toEqual(half);
  }
});
