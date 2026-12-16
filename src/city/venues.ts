import locations from '../../data/venues.json';
import type { cities } from '../lib/data';
import { validPoint, type Point } from './routing.mjs';
export type City = (typeof cities)[number];
export type Venue = { cityId: string; name: string; coordinates: Point; sourceUrl: string };
export type Destination = { city: City; venue?: Venue };
export const venues: Venue[] = locations.flatMap((v) =>
  v.confidence === 'high' && validPoint(v.coordinates) ? [{ ...v, coordinates: v.coordinates }] : []
);
export function venueOf(city: City, name: string) {
  return venues.find((v) => v.cityId === city.id && v.name === name.split(' · ')[0]);
}
