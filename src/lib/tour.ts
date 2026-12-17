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
import { bands, type Band } from './data';
import { compatibility } from './genres';
import { upcomingConcerts, type ConcertPeriod } from './concerts';

export interface TourRequest {
  start: string;
  finish?: string;
  genre: string;
  count: number;
  days: ConcertPeriod;
}
export function support(cityId: string, genre: string, source: Band[] = bands) {
  return source
    .filter((b) => b.cityId === cityId && compatibility(genre, b.genre) > 0)
    .sort(
      (a, b) =>
        compatibility(genre, b.genre) - compatibility(genre, a.genre) ||
        Number(!!b.bookingContact) - Number(!!a.bookingContact) ||
        a.id.localeCompare(b.id)
    )
    .slice(0, 3);
}
export function cityScore(cityId: string, genre: string, source: Band[]) {
  return source
    .filter((b) => b.cityId === cityId)
    .reduce((sum, b) => sum + compatibility(genre, b.genre), 0);
}
export function orderedTour(ids: string[]): Tour {
  const stops = [...new Set(ids)]
    .map((id) => cities.find((c) => c.id === id))
    .filter((c): c is City => !!c);
  const legs = stops.slice(1).map((city, i) => {
    const theta = angle(stops[i], city);
    return { km: 6371 * theta, coordinates: arc(stops[i], city, theta) };
  });
  return { stops, legs, km: Math.round(legs.reduce((s, l) => s + l.km, 0)) };
}
export function suggestTour(request: TourRequest, source: Band[] = bands, now = Date.now()): Tour {
  const { genre, count, days } = request;
  const start = cities.find((c) => c.id === request.start);
  const finish = cities.find((c) => c.id === request.finish);
  if (
    !start ||
    !source.length ||
    start === finish ||
    !Number.isInteger(count) ||
    count < 3 ||
    count > 8 ||
    (request.finish && !finish)
  )
    return orderedTour([]);
  const shows = upcomingConcerts(now, days);
  const ranked = cities
    .filter((c) => c !== start && c !== finish)
    .map((city) => {
      const music = cityScore(city.id, genre, source);
      const concerts = shows.find((x) => x.city.id === city.id)?.events.length || 0;
      const extra = angle(start, city) + (finish ? angle(city, finish) - angle(start, finish) : 0);
      return { city, music, score: Math.min(music, 3) + Math.min(concerts, 3) * 0.14 - extra * 6 };
    })
    .sort(
      (a, b) =>
        Number(b.music > 0) - Number(a.music > 0) ||
        b.score - a.score ||
        a.city.id.localeCompare(b.city.id)
    );
  const chosen = ranked.slice(0, count - 1 - Number(!!finish)).map((r) => r.city);
  let best = Infinity;
  let result: City[] = [];
  function visit(path: City[], remaining: City[], length: number) {
    if (length >= best) return;
    const from = path[path.length - 1];
    if (!remaining.length) {
      const total = length + (finish ? angle(from, finish) : 0);
      if (total < best) {
        best = total;
        result = finish ? [...path, finish] : path;
      }
      return;
    }
    for (const next of remaining)
      visit(
        [...path, next],
        remaining.filter((c) => c !== next),
        length + angle(from, next)
      );
  }
  visit([start], chosen, 0);
  return orderedTour(result.map((c) => c.id));
}
