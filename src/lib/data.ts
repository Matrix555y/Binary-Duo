import catalog from '../data/bands.json';
import cities from '../data/cities.json';
export const GENRES = {
  rock: ['Рок', '#FF6B35'], punk: ['Панк', '#FFD60A'], metal: ['Метал', '#9D4EDD'], indie: ['Инди', '#4CC9F0'],
  postpunk: ['Постпанк', '#7B8CFF'], hiphop: ['Хип-хоп', '#F72585'], electronic: ['Электроника', '#00F5D4'],
  folk: ['Фолк', '#80ED99'], jazz: ['Джаз', '#C8A97E'], pop: ['Поп', '#FFB3C6'],
} as const;
export type Genre = keyof typeof GENRES;
export type Band = Omit<(typeof catalog)[number], 'genre'> & { genre: Genre };
const bands = catalog as Band[];
export { bands, cities };
export function byCity(list: Band[], genre: string) {
  return cities
    .map((city) => ({ city, bands: list.filter((b) => b.cityId === city.id && (!genre || b.genre === genre)) }))
    .filter((x) => x.bands.length)
    .sort((a, b) => b.bands.length - a.bands.length);
}
