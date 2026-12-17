// One-time import only. See https://operations.osmfoundation.org/policies/nominatim/
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { setTimeout as pause } from 'node:timers/promises';
import { parse } from 'csv-parse/sync';
const csv = (name) => parse(readFileSync('data/' + name + '.csv'), { columns: true, bom: true });
const cities = csv('cities');
const path = 'data/venues.json';
const rows = existsSync(path) ? JSON.parse(readFileSync(path)) : [];
const norm = (s) =>
  s
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^а-яa-z0-9]/g, '');
const aliases = {
  'Дом музыки': 'Московский международный дом музыки',
  'Калининградская областная филармония':
    'Калининградская областная филармония им. Е.Ф. Светланова',
  'Свердловская филармония': 'Свердловская государственная академическая филармония',
  'БКЗ «Октябрьский»': 'Большой концертный зал Октябрьский',
  'ГБКЗ имени Салиха Сайдашева': 'Государственный Большой концертный зал имени Салиха Сайдашева',
  Зарядье: 'Концертный зал Зарядье',
};
for (const { cityId, venue } of csv('concerts')) {
  const name = venue.split(' · ')[0];
  if (rows.some((r) => r.cityId === cityId && r.name === name)) continue;
  const city = cities.find((c) => c.id === cityId);
  const q = (aliases[name] || name) + ', ' + city.name;
  const url = new URL(
    '/search',
    process.env.NOMINATIM_URL || 'https://nominatim.openstreetmap.org'
  );
  url.search = new URLSearchParams({
    q,
    format: 'jsonv2',
    countrycodes: 'ru',
    limit: 5,
    'accept-language': 'ru',
    namedetails: 1,
  });
  await pause(1200);
  const r = await fetch(url, {
    headers: {
      'User-Agent':
        'Zvukorbita/1.0 (https://github.com/Matrix555y/Binary-Duo; concert venue import)',
    },
    signal: AbortSignal.timeout(15000),
  });
  if (!r.ok) throw Error('Geocoder HTTP ' + r.status);
  const matches = (await r.json()).filter(
    (m) => Math.abs(m.lat - city.lat) < 0.16 && Math.abs(m.lon - city.lon) < 0.29
  );
  console.log(
    cityId,
    name,
    matches.map((m) => [m.name, m.type, m.osm_id, m.lon, m.lat])
  );
  const exact = matches.filter(
    (m) =>
      [
        'theatre',
        'music_venue',
        'arts_centre',
        'concert_hall',
        'stadium',
        'philharmonic',
        'place_of_worship',
        'nightclub',
        'bar',
        'cathedral',
      ].includes(m.type) &&
      [m.name, ...Object.values(m.namedetails || {})].some(
        (s) => s && [norm(name), norm(aliases[name] || name)].includes(norm(s))
      )
  );
  const m = exact.length === 1 ? exact[0] : null;
  rows.push({
    cityId,
    name,
    confidence: m ? 'high' : 'unknown',
    coordinates: m ? [+m.lon, +m.lat] : null,
    sourceUrl: m ? 'https://www.openstreetmap.org/' + m.osm_type + '/' + m.osm_id : url.href,
  });
  writeFileSync(path, JSON.stringify(rows, null, 2) + '\n');
}
