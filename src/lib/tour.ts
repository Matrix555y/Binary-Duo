import { cities } from './data';
type City = (typeof cities)[number];
const rad = Math.PI / 180;
const deg = 1 / rad;
function angle(a: City, b: City) {
  const h =
    Math.sin(((b.lat - a.lat) * rad) / 2) ** 2 +
    Math.cos(a.lat * rad) * Math.cos(b.lat * rad) * Math.sin(((b.lon - a.lon) * rad) / 2) ** 2;
  return 2 * Math.asin(Math.sqrt(Math.min(1, h)));
}
function arc(a: City, b: City, theta: number): number[][] {
  const vector = (c: City) => [
    Math.cos(c.lat * rad) * Math.cos(c.lon * rad),
    Math.cos(c.lat * rad) * Math.sin(c.lon * rad),
    Math.sin(c.lat * rad),
  ];
  const start = vector(a),
    end = vector(b);
  if (theta < 1e-10)
    return [
      [a.lon, a.lat],
      [b.lon, b.lat],
    ];
  return Array.from({ length: 33 }, (_, i) => {
    const t = i / 32,
      left = Math.sin((1 - t) * theta) / Math.sin(theta),
      right = Math.sin(t * theta) / Math.sin(theta);
    const [x, y, z] = start.map((v, k) => left * v + right * end[k]);
    return [Math.atan2(y, x) * deg, Math.atan2(z, Math.hypot(x, y)) * deg];
  });
}
export function planTour(ids: string[]) {
  const remaining = [...new Set(ids)]
    .map((id) => cities.find((c) => c.id === id))
    .filter((c): c is City => Boolean(c));
  const stops: City[] = remaining.splice(0, 1);
  const legs: { km: number; coordinates: number[][] }[] = [];
  while (remaining.length) {
    const from = stops[stops.length - 1];
    remaining.sort((a, b) => angle(from, a) - angle(from, b) || a.id.localeCompare(b.id));
    const next = remaining.shift()!,
      theta = angle(from, next);
    legs.push({ km: theta * 6371, coordinates: arc(from, next, theta) });
    stops.push(next);
  }
  return { stops, legs, km: Math.round(legs.reduce((sum, leg) => sum + leg.km, 0)) };
}
export type Tour = ReturnType<typeof planTour>;
