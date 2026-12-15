import type { Genre } from './data';
// Соседние стили получают меньший вес, чем точное совпадение. Связи симметричны.
const pairs: [Genre, Genre][] = [
  ['punk', 'rock'],
  ['rock', 'metal'],
  ['punk', 'postpunk'],
  ['indie', 'postpunk'],
  ['indie', 'rock'],
  ['folk', 'rock'],
  ['hiphop', 'electronic'],
  ['pop', 'electronic'],
  ['pop', 'indie'],
  ['jazz', 'folk'],
];
export function compatibility(style: string, genre: Genre) {
  if (style === genre) return 1;
  return pairs.some(([a, b]) => (style === a && genre === b) || (style === b && genre === a))
    ? 0.55
    : 0;
}
