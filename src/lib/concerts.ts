import concerts from '../data/concerts.json';
import { cities } from './data';
import stops from '../data/tourCities.json';
const locations = new Map([...cities, ...stops].map((city) => [city.id, city]));

export const concertPeriods = [7, 14, 30] as const;
export type ConcertPeriod = (typeof concertPeriods)[number];

const dayMs = 86_400_000;

export function concertCount(count: number) {
  const form = new Intl.PluralRules('ru').select(count);
  const noun = form === 'one' ? 'концерт' : form === 'few' ? 'концерта' : 'концертов';
  return count + ' ' + noun;
}

export interface Listing {
  id: string;
  cityId: string;
  title: string;
  venue: string;
  startsAt: string;
  sourceUrl: string;
  performer?: string;
  eventUrl?: string;
  bandIds?: string[];
}
// Trim only the redundant city suffix from the tour feed, never infer credits.
export function concertTitle(event: Listing, city: string) {
  return event.performer && event.title === event.performer + ' (' + city + ')'
    ? event.performer
    : event.title;
}

export function tourArtists(now: number) {
  const counts = new Map<string, number>();
  for (const e of concerts) {
    if (e.performer && Date.parse(e.startsAt) >= now)
      counts.set(e.performer, (counts.get(e.performer) ?? 0) + 1);
  }
  return [...counts].sort(([a], [b]) => a.localeCompare(b, 'ru'));
}
const linked = new Map<string, Listing>(
  (concerts as Listing[]).filter((event) => event.bandIds?.length).map((event) => [event.id, event])
);

export function mergeShows(live: Listing[]) {
  const hosts = new Set(live.map((show) => new URL(show.sourceUrl).host));
  return [
    ...concerts.filter((show) => !hosts.has(new URL(show.sourceUrl).host)),
    ...live.map((show) => {
      const saved = linked.get(show.id);
      const same = saved && saved.cityId === show.cityId && saved.sourceUrl === show.sourceUrl;
      return { ...show, bandIds: same ? saved.bandIds : undefined };
    }),
  ];
}
export function upcomingConcerts(
  now: number,
  days: ConcertPeriod | 180 | 'all',
  filter = '',
  source: Listing[] = concerts,
  exactArtist = false
) {
  const normalize = (text: string) => text.toLowerCase().replaceAll('ё', 'е').replace(/[’']/g, '');
  const query = normalize(filter.trim());
  type EventRow = Listing & { date: string; time: string; today: boolean };
  const groups = new Map<string, { city: (typeof cities)[number]; events: EventRow[] }>();
  for (const event of source) {
    const city = locations.get(event.cityId);
    if (!city || (exactArtist && event.performer !== filter)) continue;
    if (
      query &&
      !normalize([city.name, event.venue, event.title, event.performer].join(' ')).includes(query)
    )
      continue;
    const starts = Date.parse(event.startsAt);
    if (!Number.isFinite(starts) || starts < now) continue;
    const offset = Date.parse(event.startsAt.slice(0, 16) + 'Z') - starts;
    const localNow = now + offset;
    if (
      days !== 'all' &&
      Math.floor((starts + offset) / dayMs) - Math.floor(localNow / dayMs) >= days
    )
      continue;
    const date = event.startsAt.slice(0, 10);
    const group = groups.get(city.id) ?? { city, events: [] as EventRow[] };
    group.events.push({
      ...event,
      date,
      time: event.startsAt.slice(11, 16),
      today: date === new Date(localNow).toISOString().slice(0, 10),
    });
    groups.set(city.id, group);
  }
  for (const { events } of groups.values())
    events.sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  if (exactArtist)
    return [...groups.values()].sort(
      (a, b) => Date.parse(a.events[0].startsAt) - Date.parse(b.events[0].startsAt)
    );
  return [...groups.values()].sort(
    (a, b) => b.events.length - a.events.length || a.city.name.localeCompare(b.city.name, 'ru')
  );
}
export type ConcertCity = ReturnType<typeof upcomingConcerts>[number];

export function bandConcerts(
  bandId: string,
  now: number,
  source: Listing[] = concerts
): ConcertCity[] {
  const matches = source.filter((event) => event.bandIds?.includes(bandId));
  return upcomingConcerts(now, 'all', '', matches)
    .flatMap(({ city, events }) => events.map((event) => ({ city, events: [event] })))
    .sort((a, b) => Date.parse(a.events[0].startsAt) - Date.parse(b.events[0].startsAt))
    .slice(0, 3);
}
