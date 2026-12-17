import { handleSpaceCors } from './_space.mjs';
import { createHash } from 'node:crypto';
import { knownVenue, walkingAreas } from '../src/city/access.mjs';
import demos from '../data/routes/demo.json' with { type: 'json' };
import { air, directions, distance, routeKey, validRequest } from '../src/city/routing.mjs';
const cache = new Map(),
  limits = new Map();
function put(table, k, v, n) {
  table.delete(k);
  table.set(k, v);
  if (table.size > n) table.delete(table.keys().next().value);
}
export async function resolveRoute(
  { profile, coordinates, privateStart },
  key = process.env.ORS_API_KEY,
  onlyDemo = process.env.ROUTES_MODE === 'prebaked'
) {
  if (profile === 'air' || distance(...coordinates) > 1500000) return air(coordinates);
  const k = routeKey(profile, coordinates);
  if (!onlyDemo && key) {
    const hit = !privateStart && cache.get(k);
    if (hit && Date.now() < hit.expires) {
      put(cache, k, hit, 48);
      return hit.route;
    }
    try {
      const route = await directions(profile, coordinates, key);
      if (!privateStart) put(cache, k, { expires: Date.now() + 900000, route }, 48);
      return route;
    } catch {
      /* Never expose service response, credentials or user location. */
    }
  }
  return demos[k] ?? air(coordinates);
}
export default async function route(req, res) {
  if (handleSpaceCors(req, res, 'POST')) return;
  res.setHeader('Cache-Control', 'private, no-store');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  function send(status, body) {
    res.statusCode = status;
    res.end(JSON.stringify(body));
  }
  if (req.method !== 'POST') return send(405, { error: 'Требуется POST' });
  const ip = String(
    req.headers['x-vercel-forwarded-for'] || req.socket?.remoteAddress || 'unknown'
  ).split(',')[0];
  const client = createHash('sha256').update(ip).digest('hex');
  const now = Date.now();
  const prev = limits.get(client);
  const quota = prev && prev.until > now ? prev : { count: 0, until: now + 60000 };
  put(limits, client, quota, 2048);
  if (++quota.count > 24)
    return send(429, { error: 'Слишком много запросов. Повторите через минуту.' });
  let body = req.body;
  try {
    if (typeof body === 'string') body = JSON.parse(body);
  } catch {
    body = null;
  }
  if (body?.operation === 'isochrone') {
    const v = knownVenue(body.cityId, body.venue);
    if (!v) return send(400, { error: 'Неизвестная площадка' });
    return send(200, { areas: await walkingAreas(v) });
  }
  if (!validRequest(body)) return send(400, { error: 'Проверьте режим и координаты' });
  send(200, await resolveRoute(body));
}
