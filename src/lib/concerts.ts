import concerts from '../data/concerts.json';
import { cities } from './data';

export const concertPeriods = [7, 14, 30] as const;
export type ConcertPeriod = (typeof concertPeriods)[number];

const dayMs = 86_400_000;

export function concertCount(count: number) {
  const form = new Intl.PluralRules('ru').select(count);
  const noun = form === 'one' ? 'концерт' : form === 'few' ? 'концерта' : 'концертов';
  return count + ' ' + noun;
}

export type Listing = (typeof concerts)[number];
export function mergeShows(live: Listing[]) {
  const hosts = new Set(live.map((show) => new URL(show.sourceUrl).host));
  return [...concerts.filter((show) => !hosts.has(new URL(show.sourceUrl).host)), ...live];
}
export function upcomingConcerts(
  now: number,
  days: ConcertPeriod | 180,
  filter = '',
  source = concerts
) {
  const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е');
  const query = normalize(filter.trim());
  return cities
    .map((city) => {
      const events = source
        .filter(
          (event) =>
            event.cityId === city.id &&
            (!query || normalize([city.name, event.venue, event.title].join(' ')).includes(query))
        )
        .flatMap((event) => {
          // The published offset keeps the day and time local to the venue.
          const starts = Date.parse(event.startsAt);
          const localNow = now + (Date.parse(event.startsAt.slice(0, 16) + 'Z') - starts);
          const today = new Date(localNow).toISOString().slice(0, 10);
          const date = event.startsAt.slice(0, 10);
          const lastDay = new Date(Date.parse(today) + (days - 1) * dayMs)
            .toISOString()
            .slice(0, 10);
          if (starts < now || date > lastDay) return [];
          return [{ ...event, date, time: event.startsAt.slice(11, 16), today: date === today }];
        })
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt));
      return { city, events };
    })
    .filter(({ events }) => events.length)
    .sort(
      (a, b) => b.events.length - a.events.length || a.city.name.localeCompare(b.city.name, 'ru')
    );
}
export type ConcertCity = ReturnType<typeof upcomingConcerts>[number];
