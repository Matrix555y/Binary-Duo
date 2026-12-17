import { existsSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { setTimeout as pause } from 'node:timers/promises';
import { routeKey, validRoute, validRequest, profiles, directions } from '../src/city/routing.mjs';
const read = (file) => JSON.parse(readFileSync(file, 'utf8'));
const cities = read('src/data/cities.json'),
  events = read('src/data/concerts.json'),
  venues = read('data/venues.json');
const path = 'data/routes/demo.json';
mkdirSync('data/routes', { recursive: true });
const saved = existsSync(path) ? read(path) : {};
const demo = process.argv.includes('--osm-demo');
if (!demo && !process.env.ORS_API_KEY) throw Error('BLOCKED: ORS_API_KEY отсутствует');

// Limited to these public landmarks. Never called by the website.
async function osm(profile, coordinates) {
  const vehicle = ['foot', 'bike', 'car'][profiles.indexOf(profile)];
  const url =
    'https://routing.openstreetmap.de/routed-' +
    vehicle +
    '/route/v1/driving/' +
    coordinates.join(';') +
    '?overview=full&steps=true&geometries=geojson';
  const r = await fetch(url, {
    headers: {
      'User-Agent': 'Zvukorbita/1.0 (https://github.com/Matrix555y/Binary-Duo; demo routes)',
    },
    signal: AbortSignal.timeout(8000),
  });
  if (!r.ok) throw Error('OSRM HTTP ' + r.status);
  const { routes } = await r.json();
  const { distance, duration, geometry, legs } = routes[0];
  const points = geometry.coordinates;
  let cursor = 0;
  const steps = legs[0].steps.map((s) => {
    const m = s.maneuver;
    const i = points.findIndex(
      (p, i) => i >= cursor && p[0] === m.location[0] && p[1] === m.location[1]
    );
    if (i < 0) throw Error('Missing waypoint');
    cursor = i;
    const turn = {
      'slight right': 'Плавно направо',
      'sharp right': 'Резко направо',
      right: 'Поверните направо',
      left: 'Поверните налево',
      'slight left': 'Плавно налево',
      'sharp left': 'Резко налево',
      uturn: 'Развернитесь',
      straight: 'Прямо',
    };
    let text = turn[m.modifier] || 'Продолжайте движение';
    if (m.type === 'depart') text = 'Начните движение';
    if (m.type === 'roundabout' || m.type === 'rotary')
      text = 'На круге' + (m.exit ? ' выберите съезд № ' + m.exit : '');
    if (m.type === 'exit roundabout' || m.type === 'exit rotary') text = 'Съезд с круга';
    if (s.name) text += ' · ' + s.name;
    if (m.type === 'arrive') text = 'Конец маршрута у площадки';
    return { text, distanceM: s.distance, durationS: s.duration, wayPointIndex: i };
  });
  return { geometry, distanceM: distance, durationS: duration, steps, provider: 'OSRM' };
}
for (const id of read('data/demo-routes.json')) {
  const event = events.find((e) => e.id === id);
  const city = cities.find((c) => c.id === event.cityId);
  const venue = venues.find(
    (v) => v.cityId === city.id && event.venue.split(' · ')[0] === v.name && v.confidence === 'high'
  );
  const coordinates = [[city.lon, city.lat], venue.coordinates];
  for (const profile of profiles) {
    if (!validRequest({ profile, coordinates })) throw Error('Invalid demo');
    const k = routeKey(profile, coordinates);
    if (saved[k] && (demo || saved[k].provider === 'ORS')) continue;
    await pause(demo ? 1400 : 1650);
    try {
      const route = demo
        ? await osm(profile, coordinates)
        : { ...(await directions(profile, coordinates, process.env.ORS_API_KEY)), provider: 'ORS' };
      if (!validRoute(route) || !route.steps.length || !route.distanceM) throw Error();
      saved[k] = { ...route, source: 'prebaked' };
      writeFileSync(path, JSON.stringify(saved) + '\n');
      console.log(id, profile, route.distanceM, route.steps.length);
    } catch {
      console.error('Не получен маршрут', id, profile);
      process.exitCode = 1;
    }
  }
}
