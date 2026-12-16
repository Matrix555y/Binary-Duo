import { parse } from 'node-html-parser';
import { createHash } from 'node:crypto';

export const feeds = { cosmo: 'https://www.cosmonavt.su/', tons: 'https://m.16tons.ru/' };
const week = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];
const clean = (node) => node?.text.replace(/\s+/g, ' ').trim() || '';
export function readShows(key, html, now = Date.now()) {
  const dom = parse(html);
  const rows = new Map();
  const add = (date, time, link, title, venue) => {
    if (
      !link ||
      !/^\/[\w-]/.test(link) ||
      !title ||
      title.length > 180 ||
      /отмен|перенос|stand\s?up|караоке|в СК |в БКЗ |в клубе |в Ледовом/i.test(title)
    )
      return;
    const source = new URL(link, feeds[key]);
    if (source.origin !== new URL(feeds[key]).origin) return;
    if (!/^\d{4}-\d\d-\d\d$/.test(date) || !/^([01]\d|2[0-3]):[0-5]\d$/.test(time)) return;
    const startsAt = date + 'T' + time + '+03:00';
    const stamp = Date.parse(startsAt);
    if (
      !Number.isFinite(stamp) ||
      stamp < now ||
      new Date(date).toISOString().slice(0, 10) !== date
    )
      return;
    const id =
      key +
      '-' +
      createHash('sha256')
        .update(source.href + startsAt)
        .digest('hex')
        .slice(0, 14);
    rows.set(id, {
      id,
      cityId: key === 'cosmo' ? 'spb' : 'moscow',
      title,
      venue,
      startsAt,
      sourceUrl: source.href,
    });
  };
  if (key === 'cosmo') {
    for (const card of dom.querySelectorAll('.event-card')) {
      const date = clean(card.querySelector('.event-card__date'));
      if (!/^\d{1,2}\.\d\d$/.test(date)) continue;
      const [day, month] = date.padStart(5, '0').split('.');
      const weekday = clean(card.querySelector('.event-card__time')).slice(0, 2).toLowerCase();
      const link = card.querySelector('.event-card__texts');
      const year = new Date(now + 10800000).getUTCFullYear();
      // This listing omits the year. Require a matching weekday within the next twelve months.
      for (const y of [year, year + 1]) {
        const iso = [y, month, day].join('-');
        const stamp = Date.parse(iso);
        if (stamp > now + 366 * 86400000 || week[new Date(stamp).getUTCDay()] !== weekday) continue;
        add(
          iso,
          clean(card.querySelector('.card-time')),
          link?.getAttribute('href'),
          clean(link),
          'Клуб «Космонавт»'
        );
      }
    }
  } else if (key === 'tons') {
    for (const card of dom.querySelectorAll('li[itemtype="http://schema.org/Event"]')) {
      const start = card.querySelector('span.time');
      const date = start?.getAttribute('content')?.slice(0, 10);
      const location = clean(card.querySelector('.place-indicator'));
      const link = card.querySelector('h3 a');
      if (
        !date ||
        !['Пресня', 'Арбат'].includes(location) ||
        !link?.getAttribute('href')?.startsWith('/concert/')
      )
        continue;
      const slugDay = link.getAttribute('href').match(/-(\d{1,2})[a-z]{3}$/i)?.[1];
      if (slugDay && Number(slugDay) !== Number(date.slice(-2))) continue;
      add(
        date,
        clean(start.querySelector('i')),
        link.getAttribute('href'),
        clean(link),
        '16 Тонн · ' + location
      );
    }
  }
  return [...rows.values()];
}
export async function fetchFeed(key) {
  const response = await fetch(feeds[key], {
    signal: AbortSignal.timeout(6000),
    redirect: 'error',
  });
  if (!response.ok) throw Error('Афиша недоступна');
  return readShows(key, await response.text());
}
