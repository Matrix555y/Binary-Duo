import venues from '../../data/venues.json' with { type: 'json' };
const cache = new Map();
export function knownVenue(cityId, name) {
  return venues.find(
    (v) => v.cityId === cityId && v.name === name && v.confidence === 'high' && v.coordinates
  );
}
export async function walkingAreas(venue, key = process.env.ORS_API_KEY) {
  if (!key || process.env.ROUTES_MODE === 'prebaked') return null;
  const hit = cache.get(venue.sourceUrl);
  if (hit && Date.now() < hit.expiry) return hit.data;
  try {
    const r = await fetch('https://api.openrouteservice.org/v2/isochrones/foot-walking', {
      method: 'POST',
      redirect: 'error',
      signal: AbortSignal.timeout(8000),
      headers: { Authorization: key, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        locations: [venue.coordinates],
        range_type: 'time',
        range: [600, 1200, 1800],
        location_type: 'start',
      }),
    });
    if (!r.ok) return null;
    const { features } = await r.json();
    const data = {
      type: 'FeatureCollection',
      features: [1800, 1200, 600].map((seconds) => {
        const f = features.find((item) => item.properties?.value === seconds);
        const g = f.geometry;
        if (
          g.type !== 'Polygon' ||
          !g.coordinates.length ||
          !g.coordinates.every(
            (ring) =>
              ring.length >= 4 &&
              ring.every(
                (p) =>
                  Array.isArray(p) &&
                  p.length === 2 &&
                  Number.isFinite(p[0]) &&
                  Number.isFinite(p[1]) &&
                  Math.abs(p[0] - venue.coordinates[0]) < 1 &&
                  Math.abs(p[1] - venue.coordinates[1]) < 1
              ) &&
              ring[0][0] === ring.at(-1)[0] &&
              ring[0][1] === ring.at(-1)[1]
          )
        )
          throw Error('Invalid area');
        return {
          type: 'Feature',
          properties: { minutes: seconds / 60 },
          geometry: { type: 'Polygon', coordinates: g.coordinates },
        };
      }),
    };
    cache.set(venue.sourceUrl, { data, expiry: Date.now() + 3600000 });
    return data;
  } catch {
    return null;
  }
}
