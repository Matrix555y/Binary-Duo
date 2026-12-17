import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
const read = (name) =>
  parse(readFileSync('data/' + name + '.csv'), {
    columns: true,
    trim: true,
    skip_empty_lines: true,
  });
const bands = read('bands');
const cities = read('cities');
const regions = new Set(
  JSON.parse(readFileSync('src/geo/russia-regions.geojson')).features.map((f) => f.properties.name)
);
const names = new Set();
const urls = new Map();
for (const b of bands) {
  const key = b.cityId + '/' + b.name.toLowerCase();
  if (names.has(key)) throw Error('Дубликат ' + key);
  names.add(key);
  for (const link of Object.values(b).filter((v) => /^https?:/.test(v))) {
    if (!urls.has(link)) urls.set(link, new Set());
    urls.get(link).add(b.id);
  }
}
for (const city of cities) {
  if (!regions.has(city.region)) throw Error(city.region);
  console.log(city.name, city.region, bands.filter((b) => b.cityId === city.id).length);
}
for (const genre of 'rock punk metal indie postpunk hiphop electronic folk jazz pop'.split(' ')) {
  const rows = bands.filter((b) => b.genre === genre);
  console.log(genre, rows.length, new Set(rows.map((b) => b.cityId)).size);
}
console.log(
  'Группы, города, регионы, ссылки',
  bands.length,
  cities.length,
  new Set(cities.map((c) => c.region)).size,
  urls.size
);
const queue = urls.keys();
const failures = [];
async function worker() {
  for (const link of queue) {
    let result;
    try {
      const response = await fetch(link, {
        signal: AbortSignal.timeout(9000),
        headers: { 'user-agent': 'Zvukorbita/1.0 (https://github.com/Matrix555y/Binary-Duo)' },
      });
      await response.body?.cancel();
      if (response.ok) continue;
      result = response.status;
    } catch (error) {
      result = error.cause?.code || error.name;
    }
    failures.push('- ' + result + ' · ' + [...urls.get(link)].join(', ') + ' · <' + link + '>');
  }
}
await Promise.all(Array.from({ length: 6 }, worker));
writeFileSync(
  'data/BROKEN.md',
  [
    '# Ссылки для повторной проверки',
    '',
    new Date().toISOString() +
      ' · ' +
      failures.length +
      ' из ' +
      urls.size +
      ' адресов без успешного HTTP-ответа.',
    '',
    'Проверка статуса не подтверждает содержание страницы.',
    '',
    ...failures.sort(),
    '',
  ].join('\n')
);
console.log(failures.join('\n'));
