import { bands, byCity, type Band } from '../lib/data';
import { BAR, BARS, arrivals } from './show.config';
import { planTour } from '../lib/tour';
const rad = Math.PI / 180;
type Point = { lon: number; lat: number };
export function arc(a: Point, b: Point, t: number) {
  const vector = (p: Point) => [
    Math.cos(p.lat * rad) * Math.cos(p.lon * rad),
    Math.cos(p.lat * rad) * Math.sin(p.lon * rad),
    Math.sin(p.lat * rad),
  ];
  const x = vector(a),
    y = vector(b);
  const angle = Math.acos(
    Math.max(
      -1,
      Math.min(
        1,
        x.reduce((sum, n, i) => sum + n * y[i], 0)
      )
    )
  );
  if (angle < 1e-7) return a;
  const [u, v, w] = x.map((n, i) => n * Math.sin((1 - t) * angle) + y[i] * Math.sin(t * angle));
  const raw = Math.atan2(v, u) / rad;
  return {
    lon: raw + 360 * Math.round((a.lon - raw) / 360),
    lat: Math.atan2(w, Math.hypot(u, v)) / rad,
  };
}
export function scenario(list: Band[]) {
  const ranking = byCity(list, '');
  const sorted = [...ranking].sort((a, b) => a.city.lon - b.city.lon);
  const west = sorted[0],
    east = sorted[sorted.length - 1],
    hub = ranking[0];
  return {
    west,
    east,
    hub,
    bars: ranking.length < 3 ? Math.max(1, ranking.length) * 4 : BARS,
    route: planTour([west?.city.id, east?.city.id].filter(Boolean)),
  };
}
export const story = scenario(bands);
const home = { lon: 68, lat: 46 };
const [W, E, T] = arrivals;
const waypoints = [
  { bar: 0, ...{ lon: -54, lat: 22 }, lock: true },
  { bar: W, ...story.west.city, lock: true },
  { bar: W + 1, ...story.west.city, lock: true },
  { bar: E, ...story.east.city, lock: true },
  { bar: E + 1, ...story.east.city, lock: true },
  { bar: T, ...story.hub.city, lock: true },
  { bar: BARS, ...home, lock: true },
];
const clamp = (v: number) => Math.max(0, Math.min(1, v));
export const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));
// Shape-preserving Hermite slopes, zero at local extrema and camera locks.
function curve(keys: number[][]) {
  const h = keys.slice(1).map(([time], i) => time - keys[i][0]);
  const d = h.map((dt, i) => (keys[i + 1][1] - keys[i][1]) / dt);
  const m = keys.map((_, i) => {
    if (!i || i === d.length || d[i - 1] * d[i] <= 0) return 0;
    const a = 2 * h[i] + h[i - 1],
      b = h[i] + 2 * h[i - 1];
    return (a + b) / (a / d[i - 1] + b / d[i]);
  });
  return (time: number) => {
    let i = 0;
    while (i < h.length - 1 && time > keys[i + 1][0]) i++;
    const t = clamp((time - keys[i][0]) / h[i]);
    return (
      keys[i][1] +
      (keys[i + 1][1] - keys[i][1]) * smooth(t) +
      h[i] * t * (1 - t) * ((1 - t) * m[i] - t * m[i + 1])
    );
  };
}
const zoom = curve([
  [0, 0.6],
  [2, 1.1],
  [4, 3.55],
  [5, 3.55],
  [6.5, 2],
  [8, 3.55],
  [9, 3.55],
  [12, 1.65],
  [14, 1.15],
]);
const bearing = curve([
  [0, -12],
  [4, 0],
  [6, 22],
  [8, 0],
  [10, -12],
  [12, 0],
  [14, 0],
]);
const pitch = curve([
  [0, 0],
  [4, 8],
  [6.5, 32],
  [9, 8],
  [12, 0],
  [14, 0],
]);
export function pose(t: number) {
  const bar = Math.min(BARS, Math.max(0, t / BAR));
  const i = waypoints.findIndex((k, j) => j > 0 && k.bar >= bar);
  const a = waypoints[i - 1],
    b = waypoints[i];
  const p = arc(a, b, smooth((bar - a.bar) / (b.bar - a.bar)));
  return {
    center: [p.lon, p.lat] as [number, number],
    zoom: zoom(bar),
    pitch: pitch(bar),
    bearing: bearing(bar),
  };
}
