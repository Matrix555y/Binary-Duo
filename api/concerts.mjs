import { handleSpaceCors } from './_space.mjs';
import { feeds, fetchFeed } from './_shows.mjs';
let refresh;
async function load() {
  const results = await Promise.allSettled(Object.keys(feeds).map(fetchFeed));
  const events = results.flatMap((r) => (r.status === 'fulfilled' ? r.value : []));
  return { events, updated: Date.now() };
}
export default async function handler(req, res) {
  if (handleSpaceCors(req, res, 'GET')) return;
  if (req.method !== 'GET') {
    res.statusCode = 405;
    return res.end();
  }
  if (!refresh || refresh.until < Date.now())
    refresh = { until: Date.now() + 1800000, result: load() };
  const data = await refresh.result;
  res.setHeader('Cache-Control', 'public, max-age=300, s-maxage=1800, stale-while-revalidate=3600');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.end(JSON.stringify(data));
}
