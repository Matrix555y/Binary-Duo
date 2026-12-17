import { expect, test } from 'vitest';
import { bandConcerts, mergeShows, upcomingConcerts, type ConcertPeriod } from './concerts';

function eventsIn(cityId: string, now: string, days: ConcertPeriod) {
  return (
    upcomingConcerts(Date.parse(now), days).find(({ city }) => city.id === cityId)?.events ?? []
  );
}

test('афиша учитывает местные сутки площадки и убирает прошедшие концерты', () => {
  const localMorning = eventsIn('vladivostok', '2026-12-18T15:00:00Z', 7);
  expect(localMorning[0]).toMatchObject({ id: 'vladivostok-carnival', today: true, time: '18:00' });
  expect(
    eventsIn('vladivostok', '2026-12-19T08:01:00Z', 7).some((e) => e.id === 'vladivostok-carnival')
  ).toBe(false);
});

test('период меняет количество концертов и порядок городов', () => {
  const now = '2026-12-14T12:00:00Z';
  expect(eventsIn('yakutsk', now, 7).some(({ id }) => id === 'yakutsk-winter')).toBe(false);
  expect(eventsIn('yakutsk', now, 30).some(({ id }) => id === 'yakutsk-winter')).toBe(true);
  const counts = upcomingConcerts(Date.parse(now), 30).map(({ events }) => events.length);
  expect(counts).toEqual([...counts].sort((a, b) => b - a));
  expect(upcomingConcerts(Date.parse('2100-03-01T00:00:00Z'), 30)).toEqual([]);
});

test('поиск в афише учитывает город, площадку и название', () => {
  const now = Date.parse('2026-12-14T12:00Z');
  const search = (filter: string) =>
    upcomingConcerts(now, 180, filter).flatMap((x) => x.events.map((e) => e.id));
  expect(search('якУтск')).toContain('yakutsk-winter');
  expect(search('Зарядье')).toContain('moscow-gergiev');
  expect(search('ГЕРГИЕВ')).toContain('moscow-gergiev');
  expect(search('нетсовпадений')).toEqual([]);
});

test('вся афиша содержит гастрольные города, а поиск учитывает артиста и время в городе', () => {
  const start = Date.parse('2026-12-17T00:00Z');
  const all = upcomingConcerts(start, 'all', 'Akmal');
  expect(all.some(({ city }) => city.name === 'Калуга')).toBe(true);
  expect(
    all
      .flatMap((c) => c.events)
      .every((e) => e.performer?.startsWith('Akmal') || e.title.toLowerCase().includes('akmal'))
  ).toBe(true);
  expect(upcomingConcerts(start, 'all').length).toBeGreaterThan(upcomingConcerts(start, 14).length);
});

test('состав задан по ID и не выводится из совпадения имени или других дат тура', () => {
  const now = Date.parse('2026-12-17T06:00Z');
  const [linked] = bandConcerts('hatters', now);
  expect(linked.city.id).toBe('kaliningrad');
  const [event] = linked.events;
  expect(event.id).toBe('roll-a211cd807c4dd41d');
  expect(bandConcerts('hatters', Date.parse(event.startsAt) + 1, [event])).toEqual([]);
  expect(bandConcerts('hatters', now, [{ ...event, bandIds: undefined }])).toEqual([]);
  const fresh = mergeShows([{ ...event, bandIds: ['other'] }]);
  expect(bandConcerts('hatters', now, fresh)).toEqual([linked]);
  expect(bandConcerts('other', now, fresh)).toEqual([]);
  expect(bandConcerts('hatters', now, mergeShows([{ ...event, cityId: 'spb' }]))).toEqual([]);
});

test('выбранные гастроли идут по времени ближайшего выступления в каждом городе', () => {
  const now = Date.parse('2026-12-17T06:00Z');
  const stops = upcomingConcerts(now, 'all', 'The Hatters', undefined, true);
  expect(stops.length).toBeGreaterThan(1);
  const starts = stops.map(({ events }) => Date.parse(events[0].startsAt));
  expect(starts).toEqual([...starts].sort((a, b) => a - b));
});
