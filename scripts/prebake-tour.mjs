// Separate from city directions. Only distances and durations are used in tour cards.
import { setTimeout as pause } from 'node:timers/promises';
import { existsSync, writeFileSync, readFileSync } from 'node:fs';
import cities from '../src/data/cities.json' with { type: 'json' };
const path = 'data/routes/tour.json';
const legs = existsSync(path) ? JSON.parse(readFileSync(path)) : {};
for (const pair of ['moscow-spb', 'spb-moscow', 'moscow-kazan', 'kazan-moscow']) {
  if (legs[pair]) continue;
  const coords = pair
    .split('-')
    .map((id) => cities.find((c) => c.id === id))
    .map((c) => [c.lon, c.lat])
    .join(';');
  await pause(1500);
  const sourceUrl =
    'https://routing.openstreetmap.de/routed-car/route/v1/driving/' +
    coords +
    '?overview=false&steps=false';
  const res = await fetch(sourceUrl, {
    signal: AbortSignal.timeout(8000),
    headers: {
      'User-Agent': 'Zvukorbita/1.0 (https://github.com/Matrix555y/Binary-Duo; tour sample)',
    },
  });
  if (!res.ok) throw Error('OSRM ' + res.status);
  const { distance, duration } = (await res.json()).routes[0];
  if (!Number.isFinite(distance) || !Number.isFinite(duration) || duration <= 0 || distance <= 0)
    throw Error('No journey');
  legs[pair] = { distanceM: distance, durationS: duration, sourceUrl };
  writeFileSync(path, JSON.stringify(legs, null, 2) + '\n');
  console.log(pair, distance, duration);
}
