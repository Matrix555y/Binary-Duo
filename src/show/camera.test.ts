import { test, expect } from 'vitest';
import { pose, story, scenario, arc } from './camera';
import { composeEvents } from './music';
import { BAR, BARS, arrivals } from './show.config';
import { bands } from '../lib/data';
test('14 тактов, три сигнала на захватах и каталог', () => {
  const events = composeEvents();
  expect(events).toEqual(composeEvents());
  expect(events).toMatchSnapshot();
  expect(story.bars).toBe(14);
  expect(scenario(bands.slice(0, 1)).bars).toBeLessThan(14);
  const signals = events.filter((e) => e.type === 'arrival');
  [story.west, story.east, story.hub].forEach(({ city, bands: list }, i) => {
    expect(list.every((b) => bands.includes(b) && b.cityId === city.id)).toBe(true);
    const t = arrivals[i] * BAR;
    expect(signals[i].t).toBeCloseTo(t, 6);
    const p = pose(t);
    expect(p.center[0]).toBeCloseTo(city.lon);
    expect(p.center[1]).toBeCloseTo(city.lat);
    expect(
      Math.hypot(...pose(t + 0.001).center.map((x, j) => x - p.center[j])) * 1000
    ).toBeLessThan(0.02);
  });
  expect(arc({ lon: 179, lat: 20 }, { lon: -179, lat: 20 }, 0.9).lon).toBeGreaterThan(180);
});
test('камера 240 Гц', () => {
  const max = [0, 0, 0, 0],
    acc = [0, 0, 0, 0];
  let last = pose(0),
    speed = max.slice(),
    jump = 0;
  for (let i = 1; i <= BARS * BAR * 240; i++) {
    const p = pose(i / 240);
    const dx = p.center[0] - last.center[0],
      dy = p.center[1] - last.center[1];
    jump = Math.max(jump, Math.abs(dx));
    const v = [
      Math.hypot(dx * Math.cos((p.center[1] * Math.PI) / 180), dy),
      p.bearing - last.bearing,
      p.pitch - last.pitch,
      p.zoom - last.zoom,
    ].map((x) => x * 240);
    v.forEach((value, k) => {
      max[k] = Math.max(max[k], Math.abs(value));
      acc[k] = Math.max(acc[k], Math.abs(value - speed[k]) * 240);
    });
    speed = v;
    last = p;
  }
  console.log('240 Hz', max, acc, jump);
  expect(jump).toBeLessThan(1);
  max.forEach((v, i) => expect(v).toBeLessThanOrEqual([30, 10, 6, 0.6][i]));
  acc.forEach((v, i) => expect(v).toBeLessThan([12, 5, 4, 0.65][i]));
});
