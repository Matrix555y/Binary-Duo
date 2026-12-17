import { apiUrl } from '../lib/api';
import {
  air,
  routeKey,
  validRoute,
  distance,
  type Route,
  type Point,
  type Profile,
} from './routing.mjs';
import saved from '../../data/routes/demo.json';
const demo = saved as unknown as Record<string, Route>;

export async function getRoute(
  coordinates: Point[],
  profile: Profile,
  privateStart: boolean,
  signal: AbortSignal
) {
  if (profile === 'air' || distance(coordinates[0], coordinates[1]) > 1500000)
    return air(coordinates);
  const fallback = () => demo[routeKey(profile, coordinates)] ?? air(coordinates);
  if (!navigator.onLine || location.protocol === 'file:') return fallback();
  try {
    const r = await fetch(apiUrl('/api/route'), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ profile, coordinates, privateStart }),
      signal: AbortSignal.any([signal, AbortSignal.timeout(8500)]),
    });
    if (r.ok) {
      const data = await r.json();
      if (validRoute(data) && ['air', 'ors', 'prebaked'].includes(data.source)) return data;
    }
  } catch {
    /* Same offline data is included in the lazy city chunk. */
  }
  return fallback();
}
