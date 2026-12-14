import { bands, cities, GENRES } from './data';
const clean = (s: string) =>
  s
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
const cityStems: Record<string, string[]> = {
  moscow: ['москв'],
  spb: ['петербург', 'питер'],
  kaliningrad: ['калининград'],
  yakutsk: ['якут'],
  kazan: ['казан', 'татарстан'],
  ekb: ['екатеринбург', 'урал'],
  novosibirsk: ['новосибирск', 'сибир'],
  vladivostok: ['владивосток', 'примор'],
};
const ignore = new Set(
  'из в на с и мне найди покажи хочу послушать группы группу музыка музыку музыканты'.split(' ')
);
export function keywordSearch(query: string) {
  const normalized = clean(query);
  if (!normalized) return bands;
  const tokens = normalized.split(' ').filter((t) => !ignore.has(t));
  const places = cities.filter(
    (c) =>
      cityStems[c.id]?.some((stem) => tokens.some((t) => t.includes(stem))) ||
      normalized.includes(clean(c.name))
  );
  const genreKeys = Object.entries(GENRES)
    .filter(([key, [name]]) => tokens.includes(clean(name)) || tokens.includes(key))
    .map(([key]) => key);
  const genreWords = new Set(
    Object.entries(GENRES).flatMap(([key, [name]]) => [key, ...clean(name).split(' ')])
  );
  const rest = tokens.filter(
    (t) =>
      !genreWords.has(t) &&
      !places.some(
        (c) =>
          clean(c.name).split(' ').includes(t) || cityStems[c.id].some((stem) => t.includes(stem))
      )
  );
  return bands.filter((b) => {
    if (places.length && !places.some((c) => c.id === b.cityId)) return false;
    if (genreKeys.length && !genreKeys.includes(b.genre)) return false;
    const fields = clean(
      [b.name, b.description, b.cityId, ...b.subgenres, GENRES[b.genre][0]].join(' ')
    );
    return rest.every(
      (t) =>
        fields.includes(t) || (t.startsWith('мрачн') && /dark|coldwave|black metal/.test(fields))
    );
  });
}
