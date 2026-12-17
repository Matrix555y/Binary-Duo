import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
import { feeds, fetchFeed, readShows } from '../api/_shows.mjs';
const file = 'data/concerts.csv';
let rows = parse(readFileSync(file), { columns: true, skip_empty_lines: true });
const fields = Object.keys(rows[0]);
let success = 0;
for (const key of Object.keys(feeds)) {
  try {
    const fixture = process.argv[key === 'cosmo' ? 2 : 3];
    const fresh = fixture ? readShows(key, readFileSync(fixture, 'utf8')) : await fetchFeed(key);
    if (!fresh.length) throw Error();
    rows = rows.filter((row) => !row.id.startsWith(key + '-')).concat(fresh);
    console.log(key, fresh.length);
    success++;
  } catch {
    console.warn('Оставлена сохранённая афиша', key);
  }
}
if (!success) throw Error('Нет новых данных');
const quote = (s = '') => (/[",\n]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s);
writeFileSync(
  file,
  [fields.join(','), ...rows.map((row) => fields.map((k) => quote(row[k])).join(','))].join('\n') +
    '\n'
);
