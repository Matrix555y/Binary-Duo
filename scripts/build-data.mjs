import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';

const read = (file) =>
  parse(readFileSync(`data/${file}.csv`), { columns: true, trim: true, skip_empty_lines: true });
const genres = new Set('rock punk metal indie postpunk hiphop electronic folk jazz pop'.split(' '));
const fields =
  'yandexMusic vkMusic bandcamp youtube spotify vk telegram website instagram community'.split(' ');
function check(condition, message) {
  if (!condition) throw new Error(message);
}
function url(value) {
  if (!value) return null;
  check(['http:', 'https:'].includes(new URL(value).protocol), 'Недопустимая ссылка ' + value);
  return value;
}
function unique(rows) {
  check(
    rows.every((r) => r.id && r.name) && new Set(rows.map((r) => r.id)).size === rows.length,
    'Проверьте id и название'
  );
}
const cities = read('cities').map((c) => {
  check(
    c.lat && c.lon && Math.abs(+c.lat) <= 90 && Math.abs(+c.lon) <= 180 && c.region,
    'Координаты или регион: ' + c.id
  );
  return { ...c, lat: Number(c.lat), lon: Number(c.lon) };
});
unique(cities);
const bands = read('bands').map((b) => {
  check(genres.has(b.genre) && cities.some((c) => c.id === b.cityId), 'Жанр или город: ' + b.id);
  check(
    b.description && (b.sourceUrl || /^TEST BAND \d+$/.test(b.name)),
    'Нет источника или описания: ' + b.id
  );
  check(['true', 'false'].includes(b.verified), 'Проверка записи: ' + b.id);
  check(!b.formedYear || /^\d{4}$/.test(b.formedYear), 'Год основания: ' + b.id);
  const links = Object.fromEntries(fields.map((key) => [key, url(b[key])]));
  return {
    id: b.id,
    name: b.name,
    cityId: b.cityId,
    genre: b.genre,
    description: b.description,
    subgenres: (b.subgenres || '').split('|').filter(Boolean),
    formedYear: b.formedYear ? Number(b.formedYear) : null,
    links,
    bookingContact: b.bookingContact || null,
    sourceUrl: url(b.sourceUrl),
    releaseSource: url(b.releaseSource),
    verified: b.verified === 'true',
  };
});
unique(bands);
const tours = new Map(read('tour-sources').map((s) => [s.sourceUrl, s.performer]));
const concerts = read('concerts').map((concert) => {
  const { id, cityId, title, venue, startsAt, sourceUrl } = concert;
  const iso = /^(\d{4}-\d{2}-\d{2})T(?:[01]\d|2[0-3]):[0-5]\d[+-](?:0\d|1[0-4]):[0-5]\d$/;
  const date = iso.exec(startsAt)?.[1];
  check(cityId && cities.some((c) => c.id === cityId) && title && venue, 'Данные концерта: ' + id);
  check(
    date &&
      Number.isFinite(Date.parse(date)) &&
      new Date(date).toISOString().startsWith(date) &&
      Number.isFinite(Date.parse(startsAt)),
    'Дата концерта: ' + id
  );
  check(sourceUrl && new URL(sourceUrl).protocol === 'https:', 'Источник концерта: ' + id);
  const row = { id, cityId, title, venue, startsAt, sourceUrl };
  if (!concert.eventUrl) return row;
  check(
    tours.has(sourceUrl) && /^https:\/\/rolld\.ru\/event\/[a-z0-9_-]+$/.test(concert.eventUrl),
    'Адрес события: ' + id
  );
  return { ...row, eventUrl: concert.eventUrl, performer: tours.get(sourceUrl) };
});
unique(concerts.map(({ id, title }) => ({ id, name: title })));
// Keep editorial credits separate from the two automatically replaced feeds.
const events = new Map(concerts.map((event) => [event.id, event]));
const verified = new Set(bands.filter((band) => band.verified).map((band) => band.id));
for (const { eventId, bandId, sourceUrl } of read('concert-artists')) {
  const event = events.get(eventId);
  check(event, 'Нет события для привязки: ' + eventId);
  check(verified.has(bandId), 'Нет проверенного артиста: ' + bandId);
  check(url(sourceUrl), 'Нет источника состава: ' + eventId);
  event.bandIds ??= [];
  check(!event.bandIds.includes(bandId), 'Повтор артиста: ' + eventId);
  event.bandIds.push(bandId);
}
if (process.argv.includes('--production'))
  check(
    bands.every((b) => b.verified && b.sourceUrl && !/^TEST BAND \d+$/.test(b.name)),
    'Остались непроверенные записи'
  );
// Tour stops do not imply that an artist is based in the same city.
const origins = new Set(bands.map((b) => b.cityId));
const stops = new Set(concerts.map((e) => e.cityId));
const tourCities = cities.filter((c) => !origins.has(c.id) && stops.has(c.id));
for (const [name, rows] of Object.entries({
  cities: cities.filter((c) => origins.has(c.id)),
  tourCities,
  bands,
  concerts,
}))
  writeFileSync(`src/data/${name}.json`, JSON.stringify(rows));
console.log(`Городов ${cities.length}, групп ${bands.length}, концертов ${concerts.length}`);
