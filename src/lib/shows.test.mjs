import { test, expect } from 'vitest';
import { readShows } from '../../api/_shows.mjs';

const date = Date.parse('2026-12-16T15:00Z');
const fixture = (day = 'пт', link = '/test') =>
  `<div class="event-card"><span class="event-card__date">1.01</span><span class="event-card__time">${day}<span class="card-time">20:00</span></span><a class="event-card__texts" href="${link}">TEST BAND 1</a></div>`;
test('Переход года требует соответствия дню недели. Повторный анонс не дублирует концерт', () => {
  const rows = readShows('cosmo', fixture() + fixture(), date);
  expect(rows).toHaveLength(1);
  expect(rows[0].startsAt).toBe('2027-01-01T20:00+03:00');
  expect(readShows('cosmo', fixture('вт'), date)).toHaveLength(0);
  expect(readShows('cosmo', fixture('пт', '//example.org'), date)).toHaveLength(0);
  expect(readShows('cosmo', fixture().replace('TEST BAND 1', 'Отмена'), date)).toHaveLength(0);
});
test('Игнорируются разные даты в афише и ссылке, неизвестный зал и прошедшие концерты', () => {
  const html =
    '<li itemtype="http://schema.org/Event"><span class="time" content="2026-12-23T00:00:00+03:00"><i>20:30</i></span><a class="place-indicator">Арбат</a><h3><a href="/concert/test-23dec">TEST BAND 2</a></h3></li>';
  expect(readShows('tons', html, date)[0].startsAt).toBe('2026-12-23T20:30+03:00');
  expect(readShows('tons', html.replace('23dec', '24dec'), date)).toHaveLength(0);
  expect(readShows('tons', html.replace('Арбат', ''), date)).toHaveLength(0);
  expect(readShows('tons', html, date + 10 * 86400000)).toHaveLength(0);
});

import { localStart, readTour } from '../../scripts/roll-events.mjs';
test('локальные даты гастролей учитывают часовой пояс и проверяются по календарю', () => {
  expect(localStart('2027-01-11T19:00:00', 'Asia/Yakutsk')).toBe('2027-01-11T19:00+09:00');
  expect(localStart('2027-04-04T20:30:00', 'Europe/Kaliningrad')).toBe('2027-04-04T20:30+02:00');
  expect(localStart('2027-02-29T19:30:00', 'Europe/Moscow')).toBeUndefined();
  expect(() => readTour('', 'https://example.test/artist/test', new Map())).toThrow();
});

test('афиша читает составной адрес события, отбрасывает отмены и не дублирует строки', () => {
  const source = 'https://rolld.ru/artist/test';
  const places = new Map([['ulan_ude', { cityId: 'test', timezone: 'Asia/Irkutsk' }]]);
  const state = {
    'Event:test-ulan_ude': {
      categoryId: 'concert',
      cancelled: false,
      online: false,
      isActual: true,
      name: 'TEST BAND 1',
      dateStart: '2027-01-03T19:00:00',
      locationByLocationId: { id: 'venue' },
    },
    venue: { name: 'TEST', chain: { id: 'chain' } },
    chain: { nodes: [{ id: 'city' }, { id: 'Location:russia' }] },
    city: { slug: 'ulan_ude', name: 'Улан-Удэ', hierarchyId: 300 },
  };
  const card = '<li><a href="/event/test-ulan_ude" title="TEST BAND 1, Улан-Удэ"></a>19:00</li>';
  const html = () =>
    '<script id="__NEXT_DATA__">' +
    JSON.stringify({ query: { artistId: 'test' }, props: { apolloState: state } }) +
    '</script>' +
    card +
    card;
  const events = readTour(html(), source, places, date);
  expect(events).toHaveLength(1);
  expect(events[0].startsAt).toBe('2027-01-03T19:00+08:00');
  expect(readTour(html(), source, new Map(), date)).toHaveLength(0);
  state['Event:test-ulan_ude'].cancelled = true;
  expect(readTour(html(), source, places, date)).toHaveLength(0);
});
