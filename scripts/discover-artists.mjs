// Build a review queue. Never publish category membership as an artist's origin.
import { readFileSync, writeFileSync } from 'node:fs';
import { parse as csv } from 'csv-parse/sync';
import { parse } from 'node-html-parser';
import { setTimeout as wait } from 'node:timers/promises';

const names = [
  'Уфы',
  'Казани',
  'Новосибирска',
  'Екатеринбурга',
  'Владивостока',
  'Ростова-на-Дону',
  'Омска',
  'Самары',
  'Красноярска',
  'Нижнего Новгорода',
  'Санкт-Петербурга',
  'Москвы',
];
const origin = 'https://ru.wikipedia.org';
const norm = (text) =>
  text
    .split(' (')[0]
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}\p{N}]+/gu, '');
const bands = csv(readFileSync('data/bands.csv'), { columns: true, skip_empty_lines: true });
const seen = new Set(bands.map((b) => norm(b.name)));
const sources = new Set(bands.map((b) => decodeURI(b.sourceUrl)));
const queue = [];
let successes = 0;
for (const area of names) {
  const category = 'Музыкальные коллективы ' + area;
  const href = new URL('/wiki/Категория:' + category.replaceAll(' ', '_'), origin);
  await wait(1100);
  try {
    const response = await fetch(href, {
      headers: { 'User-Agent': 'Zvukorbita/1.0 (https://github.com/Matrix555y/Binary-Duo)' },
      signal: AbortSignal.timeout(9000),
    });
    if (response.status === 429) break;
    if (!response.ok) throw Error();
    const links = parse(await response.text()).querySelectorAll(
      '#mw-pages .mw-category-group li a'
    );
    if (!links.length) throw Error();
    successes++;
    for (const link of links) {
      const title = link.getAttribute('title');
      const url = new URL(link.getAttribute('href') || '', origin);
      if (
        !title ||
        title.includes(':') ||
        url.origin !== origin ||
        !url.pathname.startsWith('/wiki/') ||
        seen.has(norm(title)) ||
        sources.has(decodeURI(url.href))
      )
        continue;
      seen.add(norm(title));
      queue.push({ title, category, categoryUrl: href.href, article: url.href, verified: false });
    }
  } catch {
    console.warn('Пропущена категория', category);
  }
}
if (!successes) throw Error('Источники недоступны. Предыдущий список не изменён.');
writeFileSync('data/artist-review.json', JSON.stringify(queue, null, 2) + '\n');
console.log(
  'Проверено категорий',
  successes,
  'из',
  names.length,
  'ссылок для разбора',
  queue.length
);
