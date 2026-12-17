import { handleSpaceCors } from './_space.mjs';
import { lookup } from 'node:dns/promises';
import { get } from 'node:https';
import ipaddr from 'ipaddr.js';
import stations from '../data/radio-snapshot.json' with { type: 'json' };

const streams = new Map(stations.map((s) => [s.stationuuid, s.url_resolved]));
const cache = new Map();
export function allowedStream(id) {
  const href = streams.get(id);
  if (!href) return;
  const url = new URL(href);
  if (
    url.protocol === 'https:' &&
    !url.username &&
    !url.password &&
    !ipaddr.isValid(url.hostname.replaceAll('[', '').replaceAll(']', '')) &&
    !/(^|\.)(localhost|local|internal)\.?$/i.test(url.hostname)
  )
    return url;
}
export function publicAddress(address) {
  return ipaddr.isValid(address) && ipaddr.parse(address).range() === 'unicast';
}
export function parseTitle(bytes) {
  const text = bytes.toString('utf8');
  const raw = text.includes('\uFFFD') ? new TextDecoder('windows-1252').decode(bytes) : text;
  const title = raw.match(/StreamTitle='(.*?)';/i)?.[1].trim();
  return title && title.length <= 300 && !/\p{Cc}/u.test(title) ? title : null;
}
export async function readFirst(res) {
  const interval = Number(res.headers['icy-metaint']);
  if (!Number.isInteger(interval) || interval < 1 || interval > 262144) return null;
  let skip = interval,
    size,
    offset = 0;
  const block = Buffer.alloc(4080);
  for await (const chunk of res) {
    if (skip >= chunk.length) {
      skip -= chunk.length;
      continue;
    }
    let start = skip;
    skip = 0;
    if (size === undefined) size = chunk[start++] * 16;
    offset += chunk.copy(
      block,
      offset,
      start,
      start + Math.min(chunk.length - start, size - offset)
    );
    if (offset === size) return parseTitle(block.subarray(0, size));
  }
  return null;
}
async function load(url, signal) {
  const addresses = await lookup(url.hostname, { all: true, family: 4 });
  if (!addresses.length || !addresses.every((a) => publicAddress(a.address))) return null;
  signal.throwIfAborted();
  // Pin the validated address. HTTPS retains the original hostname for certificate checks.
  return new Promise((resolve, reject) => {
    const request = get(
      url,
      {
        agent: false,
        family: 4,
        signal,
        lookup: (_host, _options, done) => done(null, addresses[0].address, 4),
        headers: { 'Icy-MetaData': '1' },
      },
      async (res) => {
        try {
          resolve(res.statusCode === 200 ? await readFirst(res) : null);
        } catch {
          resolve(null);
        } finally {
          res.destroy();
        }
      }
    );
    request.on('error', reject);
  });
}
function metadata(url) {
  const now = Date.now();
  const entry = cache.get(url.href);
  if (entry && entry.until > now) return entry.result;
  const signal = AbortSignal.timeout(4000);
  const result = Promise.race([
    load(url, signal),
    new Promise((resolve) => signal.addEventListener('abort', () => resolve(null), { once: true })),
  ]).catch(() => null);
  cache.set(url.href, { until: now + 15000, result });
  return result;
}
export default async function handler(req, res) {
  if (handleSpaceCors(req, res, 'GET')) return;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  const params = new URLSearchParams(req.url.split('?')[1]);
  const url = allowedStream(params.get('id'));
  if (req.method !== 'GET' || !url || params.size !== 1) {
    res.statusCode = req.method === 'GET' ? 404 : 405;
    return res.end('{"title":null}');
  }
  res.setHeader('Cache-Control', 'public, max-age=15');
  res.end(JSON.stringify({ title: await metadata(url) }));
}
