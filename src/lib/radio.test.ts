import { expect, test } from 'vitest';
import { normalizeStations, reserve } from './radio';
test('оставляет уникальные HTTPS-потоки с координатами, пропускает HLS', () => {
  const s = reserve[0];
  expect(
    normalizeStations([
      s,
      s,
      { ...s, stationuuid: 'a', url_resolved: 'http://example.org/a' },
      { ...s, stationuuid: 'b', geo_lat: null },
      { ...s, stationuuid: 'c', hls: 1 },
    ])
  ).toEqual([s]);
  expect(normalizeStations({})).toEqual([]);
});
