import { readFileSync, writeFileSync } from 'node:fs';
import { normalizeStations, stationCountryCount } from '../src/lib/radio.ts';
import ipaddr from 'ipaddr.js';
const file = 'data/radio-snapshot.json';
const old = JSON.parse(readFileSync(file, 'utf8'));
const url =
  'https://de1.api.radio-browser.info/json/stations/search?has_geo_info=true&is_https=true&hidebroken=true&order=clickcount&reverse=true&limit=14000';
const rows = process.argv[2]
  ? JSON.parse(readFileSync(process.argv[2], 'utf8'))
  : await (await fetch(url, { signal: AbortSignal.timeout(35000) })).json();
const fresh = normalizeStations(rows).filter((s) => {
  const u = new URL(s.url_resolved);
  const host = u.hostname.replace(/[[\]]/g, '');
  return (
    /^[A-Z]{2}$/.test(s.countrycode) &&
    s.name.length <= 100 &&
    !u.search &&
    !u.hash &&
    !/token|signature|secret|password|\.m3u8/i.test(u.href) &&
    host.includes('.') &&
    !/\.(local|internal|localhost)$/i.test(host) &&
    (!ipaddr.isValid(host) || ipaddr.parse(host).range() === 'unicast') &&
    Boolean(s.geo_lat || s.geo_long)
  );
});
if (stationCountryCount(fresh) < 130) throw Error('Неполный каталог Radio Browser');
// Preserve curated order and known analysis support, replace previous automated batch.
const base = old.filter((s) => !s.discovered);
const names = new Set();
const totals = new Map();
const list = normalizeStations([...base, ...fresh]).flatMap((s, i) => {
  const key = s.countrycode + s.name.toLocaleLowerCase().replace(/\s+/g, '');
  const count = totals.get(s.countrycode) || 0;
  if (i >= base.length && (names.has(key) || count >= (s.countrycode === 'RU' ? 150 : 48)))
    return [];
  totals.set(s.countrycode, count + 1);
  names.add(key);
  if (i < base.length) return [s];
  return [{ ...s, tags: s.tags?.slice(0, 120), discovered: true }];
});
if (list.length < 1000) throw Error('Слишком мало станций');
writeFileSync(file, JSON.stringify(list) + '\n');
console.log('Станций', list.length, 'стран и территорий', stationCountryCount(list));
