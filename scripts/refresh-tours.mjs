import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as wait } from 'node:timers/promises';
import { parse } from 'csv-parse/sync';
import { readTour } from './roll-events.mjs';

const read = (name) =>
  parse(readFileSync('data/' + name + '.csv'), { columns: true, skip_empty_lines: true });
const places = new Map(read('tour-places').map((p) => [p.slug, p]));
const sources = read('tour-sources');
const cache = process.argv[2];
const saved = read('concerts');
const events = new Map(saved.filter((e) => !e.id.startsWith('roll-')).map((e) => [e.id, e]));
const key = (e) =>
  [e.cityId, e.startsAt, e.venue]
    .join('|')
    .toLowerCase()
    .replace(/ё/g, 'е')
    .replace(/[^a-z0-9а-я|]/g, '');
const occupied = new Set([...events.values()].map(key));
let updated = 0;
let pause = false;
for (const { sourceUrl } of sources) {
  if (!/^https:\/\/rolld\.ru\/artist\/[a-z0-9-]+$/.test(sourceUrl))
    throw Error('Некорректный адрес');
  let rows;
  try {
    if (pause) throw Error();
    let html;
    if (cache) html = readFileSync(join(cache, sourceUrl.split('/').pop() + '.html'), 'utf8');
    else {
      await wait(1500);
      const res = await fetch(sourceUrl, {
        redirect: 'error',
        signal: AbortSignal.timeout(9000),
        headers: { 'User-Agent': 'Zvukorbita/1.0 (https://github.com/Matrix555y/Binary-Duo)' },
      });
      if ([403, 429].includes(res.status)) pause = true;
      if (!res.ok) throw Error();
      html = await res.text();
    }
    rows = readTour(html, sourceUrl, places);
    if (!rows.length) throw Error();
    updated++;
  } catch {
    console.warn('Оставлена сохранённая афиша', sourceUrl);
    rows = saved.filter((e) => e.sourceUrl === sourceUrl && Date.parse(e.startsAt) >= Date.now());
  }
  for (const e of rows) {
    if (occupied.has(key(e)) || events.has(e.id)) continue;
    events.set(e.id, e);
    occupied.add(key(e));
  }
}
if (!updated) throw Error('Нет новых данных. Файл не изменён.');
const columns = ['id', 'cityId', 'title', 'venue', 'startsAt', 'sourceUrl', 'eventUrl'];
const quote = (s = '') => (/[",\n\r]/.test(s) ? '"' + s.replaceAll('"', '""') + '"' : s);
writeFileSync(
  'data/concerts.csv',
  [
    columns.join(','),
    ...[...events.values()].map((row) => columns.map((c) => quote(row[c])).join(',')),
  ].join('\n') + '\n'
);
console.log('Обновлено афиш', updated, 'из', sources.length, 'всего в файле', events.size);
