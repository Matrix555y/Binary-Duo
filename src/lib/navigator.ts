import type { ConcertPeriod } from './concerts';
import type { Station } from './radio';
import { cities } from './data';
export type Action =
  | import('../city/travelChat').TravelAction
  | { type: 'radio'; command: 'top' | 'random' | 'next' | 'stop' | 'resume' }
  | { type: 'set_genre'; genre: string }
  | { type: 'show_bands'; bandIds: string[] }
  | { type: 'open_band'; bandId: string }
  | { type: 'fly_to_city' | 'open_region' | 'plan_tour' | 'play_radio_near'; cityIds: string[] }
  | { type: 'show_concerts'; days: ConcertPeriod; cityIds: string[] };
export type ResponsePlan = {
  reply: string;
  actions: Action[];
  followups: string[];
  mode: 'local' | 'ai';
};
export type MapContext = {
  cityId: string;
  regionId: string;
  genre: string;
  tourCityIds: string[];
  concertDays: ConcertPeriod;
};
export function nearestStation(cityId: string, stations: Station[]) {
  const city = cities.find((c) => c.id === cityId);
  if (!city) return;
  const rad = Math.PI / 180;
  const distance = (s: Station) =>
    Math.sin(((s.geo_lat - city.lat) * rad) / 2) ** 2 +
    Math.cos(city.lat * rad) *
      Math.cos(s.geo_lat * rad) *
      Math.sin(((s.geo_long - city.lon) * rad) / 2) ** 2;
  return [...stations].sort((a, b) => distance(a) - distance(b))[0];
}
export async function executeActions(
  actions: Action[],
  apply: (action: Action) => void,
  signal: AbortSignal
) {
  for (const [index, action] of actions.entries()) {
    if (index && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      await new Promise((resolve) => setTimeout(resolve, 700));
    if (signal.aborted) return;
    apply(action);
  }
}
