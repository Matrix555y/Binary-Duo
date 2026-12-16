export const profiles = ['foot-walking', 'cycling-regular', 'driving-car'];
export function validPoint(p) {
  return (
    Array.isArray(p) &&
    p.length === 2 &&
    p.every(Number.isFinite) &&
    p[1] >= 40 &&
    p[1] <= 83 &&
    ((p[0] >= 18 && p[0] <= 180) || (p[0] >= -180 && p[0] <= -168))
  );
}
export function validRequest(body) {
  const p = body?.coordinates;
  return (
    [...profiles, 'air'].includes(body?.profile) &&
    Array.isArray(p) &&
    p.length === 2 &&
    p.every(validPoint) &&
    distance(...p) > 1
  );
}
export function distance([lon, lat], [x, y]) {
  const k = Math.PI / 180;
  return (
    12742000 *
    Math.asin(
      Math.min(
        1,
        Math.sqrt(
          Math.sin(((y - lat) * k) / 2) ** 2 +
            Math.cos(lat * k) * Math.cos(y * k) * Math.sin(((x - lon) * k) / 2) ** 2
        )
      )
    )
  );
}
export function air(coordinates) {
  const distanceM = distance(...coordinates);
  return {
    source: 'air',
    geometry: { type: 'LineString', coordinates },
    distanceM,
    durationS: (distanceM * 3.6) / 800,
    steps: [],
  };
}
export const routeKey = (profile, coordinates) => profile + ':' + coordinates.flat().join(',');
const number = (n) => Number.isFinite(n) && n >= 0;
export function validRoute(r) {
  const points = r?.geometry?.coordinates;
  return (
    r?.geometry?.type === 'LineString' &&
    Array.isArray(points) &&
    points.length >= 2 &&
    points.length <= 100000 &&
    points.every(
      (p) =>
        Array.isArray(p) &&
        p.length === 2 &&
        p.every(Number.isFinite) &&
        Math.abs(p[0]) <= 180 &&
        Math.abs(p[1]) <= 90
    ) &&
    number(r.distanceM) &&
    number(r.durationS) &&
    Array.isArray(r.steps) &&
    r.steps.every(
      (s) =>
        typeof s?.text === 'string' &&
        number(s.distanceM) &&
        number(s.durationS) &&
        Number.isInteger(s.wayPointIndex) &&
        s.wayPointIndex >= 0 &&
        s.wayPointIndex < points.length
    )
  );
}
export function normalize(json) {
  const f = json.features[0],
    p = f.properties;
  const route = {
    source: 'ors',
    geometry: f.geometry,
    distanceM: p.summary.distance,
    durationS: p.summary.duration,
    steps: p.segments.flatMap((seg) =>
      seg.steps.map((s) => ({
        text: s.instruction,
        distanceM: s.distance,
        durationS: s.duration,
        wayPointIndex: s.way_points[0],
      }))
    ),
  };
  if (!validRoute(route) || !route.steps.length || !route.distanceM)
    throw Error('Invalid directions');
  return route;
}
export async function directions(profile, coordinates, key) {
  const r = await fetch('https://api.openrouteservice.org/v2/directions/' + profile + '/geojson', {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: { Authorization: key, 'Content-Type': 'application/json' },
    body: JSON.stringify({ coordinates, language: 'ru', instructions: true }),
  });
  if (!r.ok) throw Error('Directions unavailable');
  return normalize(await r.json());
}
