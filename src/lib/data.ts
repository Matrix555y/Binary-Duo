import catalog from '../data/bands.json';
import cities from '../data/cities.json';
export const GENRES = {
  rock: ['Рок', '#FF6B35'],
  punk: ['Панк', '#FFD60A'],
  metal: ['Метал', '#9D4EDD'],
  indie: ['Инди', '#4CC9F0'],
  postpunk: ['Постпанк', '#7B8CFF'],
  hiphop: ['Хип-хоп', '#F72585'],
  electronic: ['Электроника', '#00F5D4'],
  folk: ['Фолк', '#80ED99'],
  jazz: ['Джаз', '#C8A97E'],
  pop: ['Поп', '#FFB3C6'],
} as const;
export type Genre = keyof typeof GENRES;
export interface Band {
  id: string;
  name: string;
  cityId: string;
  genre: Genre;
  description: string;
  formedYear: number | null;
  subgenres: string[];
  links: Record<
    | 'yandexMusic'
    | 'vkMusic'
    | 'bandcamp'
    | 'youtube'
    | 'spotify'
    | 'vk'
    | 'telegram'
    | 'website'
    | 'instagram'
    | 'community',
    string | null
  >;
  bookingContact: string | null;
  sourceUrl: string | null;
  releaseSource: string | null;
  verified: boolean;
}
export function mainGenre(list: Band[]): Genre {
  const counts = new Map<Genre, number>();
  for (const band of list) counts.set(band.genre, (counts.get(band.genre) || 0) + 1);
  return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))[0][0];
}
const bands = catalog as Band[];
export { bands, cities };
export function byCity(list: Band[], genre: string) {
  return cities
    .map((city) => ({
      city,
      bands: list.filter((b) => b.cityId === city.id && (!genre || b.genre === genre)),
    }))
    .filter((x) => x.bands.length)
    .sort((a, b) => b.bands.length - a.bands.length);
}
