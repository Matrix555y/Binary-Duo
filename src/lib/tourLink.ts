import { cities, GENRES } from './data';

export function readTourLink(hash: string) {
  const params = new URLSearchParams(hash.replace(/^#/, ''));
  const selected = new Set((params.get('tour') || '').split(','));
  const known = new Set(cities.map((city) => city.id));
  const genre = params.get('genre') || '';
  return {
    ids: [...selected].filter((id) => known.has(id)),
    genre: Object.hasOwn(GENRES, genre) ? genre : '',
  };
}

export function tourUrl(href: string, ids: string[], genre: string) {
  const url = new URL(href);
  const params = new URLSearchParams({ tour: ids.join(',') });
  if (genre) params.set('genre', genre);
  url.hash = params.toString();
  return url.href;
}
