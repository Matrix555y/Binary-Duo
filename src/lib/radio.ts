import snapshot from '../../data/radio-snapshot.json';

export interface Station {
  stationuuid: string;
  name: string;
  url_resolved: string;
  countrycode: string;
  geo_lat: number;
  geo_long: number;
  hls: number;
}
export function normalizeStations(value: unknown): Station[] {
  if (!Array.isArray(value)) return [];
  const seen = new Set<string>();
  return value.filter((s): s is Station => {
    if (
      !s ||
      typeof s.stationuuid !== 'string' ||
      seen.has(s.stationuuid) ||
      typeof s.name !== 'string' ||
      !s.name.trim() ||
      !/^https:\/\//i.test(s.url_resolved) ||
      Number(s.hls) !== 0 ||
      /\.m3u8(?:[?#]|$)/i.test(s.url_resolved) ||
      !Number.isFinite(s.geo_lat) ||
      !Number.isFinite(s.geo_long) ||
      Math.abs(s.geo_lat) > 90 ||
      Math.abs(s.geo_long) > 180
    )
      return false;
    seen.add(s.stationuuid);
    return true;
  });
}
export const reserve = normalizeStations(snapshot);
export async function loadStations(signal: AbortSignal): Promise<Station[]> {
  for (const host of ['de1', 'fi1', 'de2']) {
    if (signal.aborted) break;
    try {
      const url = `https://${host}.api.radio-browser.info/json/stations/search?has_geo_info=true&is_https=true&hidebroken=true&order=clickcount&reverse=true&limit=350`;
      const response = await fetch(url, {
        signal: AbortSignal.any([signal, AbortSignal.timeout(3500)]),
      });
      if (response.ok) {
        const stations = normalizeStations(await response.json());
        if (stations.length) return stations;
      }
    } catch {
      /* Пустой или недоступный узел заменяется следующим зеркалом. */
    }
  }
  return [];
}
