import { GENRES, byCity, mainGenre, type Genre } from '../lib/data';
import { support } from '../lib/tour';
import { cast, story } from './camera';
import { BARS } from './show.config';

export const ranking = byCity(cast, '');
const preferred = ['rock', 'postpunk', ...Object.keys(GENRES)] as Genre[];
export const styles = [...new Set(preferred)]
  .map((genre) => ({ genre, rows: byCity(cast, genre) }))
  .filter((s) => s.rows.length)
  .slice(0, 2);
export const lead =
  story.west.bands.find((b) => b.verified && b.bookingContact && b.links.bandcamp) ??
  story.west.bands.find((b) => b.verified);
export const guests = support(story.east.city.id, mainGenre(story.west.bands), cast).slice(0, 2);
const full = [
  [0, 'studio'],
  [1.5, 'title'],
  [3.5, 'west'],
  [5.5, 'region'],
  [7.5, 'east'],
  [10, 'genre'],
  [11, 'genre2'],
  [12, 'tour'],
  [13, 'final'],
] as const;
export type Scene = (typeof full)[number][1];
export function cue(bar: number, bars = story.bars) {
  const script: readonly (readonly [number, Scene])[] =
    bars === BARS
      ? full
      : bars === 4
        ? [
            [0, 'studio'],
            [1.3, 'west'],
            [3, 'final'],
          ]
        : [
            [0, 'studio'],
            [1.5, 'title'],
            [3.5, 'west'],
            [5.5, 'east'],
            [7, 'final'],
          ];
  let index = 0;
  while (index + 1 < script.length && bar >= script[index + 1][0]) index++;
  const [start, scene] = script[index];
  const end = script[index + 1]?.[0] ?? bars;
  return {
    scene,
    start,
    end,
    genre: scene === 'genre' ? styles[0] : scene === 'genre2' ? styles[1] || styles[0] : undefined,
  };
}
export function cameraBar(bar: number, scene: Scene, still: boolean) {
  if (still)
    return {
      studio: 1,
      title: 2.4,
      west: 4,
      region: 6.5,
      east: 8,
      genre: 11,
      genre2: 11,
      tour: 12,
      final: 14,
    }[scene];
  if (story.bars === 4) return scene === 'west' ? 4 : scene === 'final' ? 14 : bar;
  if (story.bars === 8 && bar >= 5) return bar < 7 ? 5 + (bar - 5) * 1.5 : 14;
  return bar;
}
