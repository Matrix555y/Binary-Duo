import { bands, cities, GENRES } from './data';

function normalize(text: string) {
  return text
    .toLowerCase()
    .normalize('NFD')
    .replace(/(\p{Script=Latin})\p{M}+/gu, '$1')
    .normalize('NFC')
    .replaceAll('ё', 'е')
    .replace(/[^\p{L}\p{N}]+/gu, ' ')
    .trim();
}

const cityStems: Record<string, string[]> = {
  ...Object.fromEntries(
    cities.map((city) => [city.id, [city.id, normalize(city.name).replace(/[аяь]$/, '')]])
  ),
  nizhny: ['нижн', 'новгород', 'nizhny'],
  rostov: ['ростов', 'rostov'],
  moscow: ['москв', 'moscow'],
  spb: ['петербург', 'питер', 'спб', 'spb', 'petersburg'],
  kaliningrad: ['калининград', 'kaliningrad'],
  yakutsk: ['якут', 'yakut'],
  kazan: ['казан', 'татарстан', 'kazan'],
  ekb: ['екатеринбург', 'екб', 'урал', 'yekaterinburg'],
  novosibirsk: ['новосибирск', 'сибир', 'novosibirsk'],
  vladivostok: ['владивосток', 'примор', 'vladivostok'],
};
const aliases: Record<string, string> = {
  'нижний новгород': 'новгород',
  'ростов на дону': 'ростов',
  'пост панк': 'постпанк',
  'post punk': 'postpunk',
  'хип хоп': 'хипхоп',
  'hip hop': 'hiphop',
  рэп: 'hiphop',
  металл: 'метал',
  'инди рок': 'indie',
  'indie rock': 'indie',
  'санкт петербург': 'петербург',
  'saint petersburg': 'petersburg',
  'st petersburg': 'petersburg',
};
const ignore = new Set(
  'из в на с и дону мне найди покажи хочу послушать группы группу музыка музыку музыканты'.split(
    ' '
  )
);
const genreTerms = new Map(
  Object.entries(GENRES).flatMap(([key, [name]]) => [
    [key, key],
    [normalize(name).replaceAll(' ', ''), key],
  ])
);
const catalog = bands.map((band) => ({
  band,
  name: normalize(band.name),
  words: normalize(
    [band.name, band.description, band.cityId, ...band.subgenres, GENRES[band.genre][0]].join(' ')
  ),
}));

export function mentionedCities(query: string) {
  const tokens = normalize(query).split(' ');
  const index = (id: string) =>
    tokens.findIndex((token) => cityStems[id].some((stem) => token.startsWith(stem)));
  return cities.filter((city) => index(city.id) >= 0).sort((a, b) => index(a.id) - index(b.id));
}
export function keywordSearch(query: string) {
  let phrase = ' ' + normalize(query) + ' ';
  if (!phrase.trim()) return bands;
  for (const [alias, canonical] of Object.entries(aliases)) {
    phrase = phrase.replaceAll(' ' + alias + ' ', ' ' + canonical + ' ');
  }
  // Дефис в названии Санкт-Петербурга и падежные окончания после него.
  phrase = phrase.replace(/ санкт (?=петербург)/g, ' ');
  const tokens = phrase
    .trim()
    .split(' ')
    .filter((token) => !ignore.has(token));
  const places = cities.filter((city) =>
    tokens.some((token) => cityStems[city.id].some((stem) => token.startsWith(stem)))
  );
  const genres = tokens.map((token) => genreTerms.get(token)).filter(Boolean);
  const rest = tokens.filter(
    (token) =>
      !genreTerms.has(token) &&
      !places.some((city) => cityStems[city.id].some((stem) => token.startsWith(stem)))
  );
  const named = catalog.find((entry) => entry.name === normalize(query));
  if (named) return [named.band];
  return catalog
    .filter(({ band, words }) => {
      if (places.length && !places.some((city) => city.id === band.cityId)) return false;
      if (genres.length && !genres.includes(band.genre)) return false;
      return rest.every((token) =>
        token.startsWith('мрачн') ? /dark|coldwave|black metal/.test(words) : words.includes(token)
      );
    })
    .map(({ band }) => band);
}
