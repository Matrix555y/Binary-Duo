export interface Station {
  stationuuid: string;
  name: string;
  url_resolved: string;
  countrycode: string;
  geo_lat: number;
  geo_long: number;
  hls: number;
  analysable?: boolean;
  clickcount?: number;
  tags?: string;
}
const countries = new Intl.DisplayNames(['ru'], { type: 'region' });
export const stationCountry = (code: string) =>
  /^[A-Z]{2}$/.test(code) ? countries.of(code) || '' : '';
export const stationCountryCount = (stations: Station[]) =>
  new Set(stations.map((s) => s.countrycode).filter((code) => /^[A-Z]{2}$/.test(code))).size;

export function normalizeStations(value: unknown): Station[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  const streams = new Set<string>();
  const stations: Station[] = [];
  for (const row of value) {
    if (
      !row ||
      typeof row.stationuuid !== 'string' ||
      !row.stationuuid ||
      seen.has(row.stationuuid) ||
      typeof row.name !== 'string' ||
      !row.name.trim() ||
      typeof row.url_resolved !== 'string' ||
      !/^https:\/\//i.test(row.url_resolved) ||
      row.lastcheckok === 0 ||
      Number(row.hls) !== 0 ||
      !Number.isFinite(row.geo_lat) ||
      !Number.isFinite(row.geo_long) ||
      Math.abs(row.geo_lat) > 90 ||
      Math.abs(row.geo_long) > 180
    )
      continue;
    let url: URL;
    try {
      url = new URL(row.url_resolved);
    } catch {
      continue;
    }
    if (
      url.protocol !== 'https:' ||
      url.username ||
      url.password ||
      /\.m3u8$/i.test(url.pathname) ||
      streams.has(url.href)
    )
      continue;
    seen.add(row.stationuuid);
    streams.add(url.href);
    stations.push({
      stationuuid: row.stationuuid,
      name: row.name.trim(),
      url_resolved: url.href,
      countrycode: typeof row.countrycode === 'string' ? row.countrycode.toUpperCase() : '',
      geo_lat: row.geo_lat,
      geo_long: row.geo_long,
      hls: 0,
      ...(typeof row.analysable === 'boolean' && { analysable: row.analysable }),
      ...(Number.isFinite(row.clickcount) && { clickcount: row.clickcount }),
      ...(typeof row.tags === 'string' && { tags: row.tags }),
    });
  }
  return stations;
}

export async function loadReserve() {
  try {
    return normalizeStations((await import('../../data/radio-snapshot.json')).default);
  } catch {
    return [];
  }
}

export function balancedStations(stations: Station[]) {
  const count = new Map<string, number>();
  return stations.filter((s) => {
    const total = count.get(s.countrycode) || 0;
    count.set(s.countrycode, total + 1);
    return total < (s.countrycode === 'RU' ? 100 : 36);
  });
}

export function backupStation(chosen: Station, stations: Station[]) {
  const alternatives = stations.filter(
    (s) => s.stationuuid !== chosen.stationuuid && s.url_resolved !== chosen.url_resolved
  );
  return (
    alternatives.find((s) => s.countrycode && s.countrycode === chosen.countrycode) ||
    alternatives[0]
  );
}

// Prefer music over speech. Preserve snapshot order if live popularity is absent.
export function musicQueue(stations: Station[], current?: Station, shuffle = false) {
  const music = stations.filter((s) => {
    const description = s.name + ' ' + (s.tags || '');
    return (
      !/news|talk|sport|politic|новост|разговор|религи|религия/i.test(description) &&
      /music|rock|jazz|dance|pop|hits?|vinyl|retro|classic|chill|indie|soul|house|electro|музык|рок|хит|джаз|ретро/i.test(
        description
      )
    );
  });
  const list = (music.length ? music : [...stations]).sort(
    (a, b) => (b.clickcount ?? 0) - (a.clickcount ?? 0)
  );
  const index = list.findIndex((s) => s.stationuuid === current?.stationuuid);
  if (index >= 0 && list.length > 1) {
    list.splice(index, 1);
    list.push(...list.splice(0, index));
  }
  if (shuffle && list.length > 1)
    list.unshift(...list.splice(Math.floor(Math.random() * list.length), 1));
  return list;
}

const queries = [
  'order=clickcount&reverse=true&limit=220',
  'order=clickcount&reverse=true&limit=120&countrycode=RU',
  'order=random&limit=1400',
];

export async function loadStations(signal: AbortSignal): Promise<Station[]> {
  for (const host of ['de1', 'fi1', 'de2']) {
    if (signal.aborted) break;
    const batches = await Promise.allSettled(
      queries.map(async (query) => {
        const url = `https://${host}.api.radio-browser.info/json/stations/search?has_geo_info=true&is_https=true&hidebroken=true&${query}`;
        const response = await fetch(url, {
          signal: AbortSignal.any([signal, AbortSignal.timeout(6500)]),
        });
        return response.ok ? await response.json() : [];
      })
    );
    const stations = balancedStations(
      normalizeStations(
        batches.flatMap((batch) =>
          batch.status === 'fulfilled' && Array.isArray(batch.value) ? batch.value : []
        )
      )
    );
    if (stations.length) return stations;
  }
  return [];
}
