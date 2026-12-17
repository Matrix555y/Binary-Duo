import { expect, test } from 'vitest';
import snapshot from '../../data/radio-snapshot.json';
import {
  musicQueue,
  backupStation,
  balancedStations,
  normalizeStations,
  stationCountryCount,
} from './radio';
const reserve = normalizeStations(snapshot);
test('оставляет уникальные HTTPS-потоки с координатами, пропускает HLS', () => {
  const s = reserve[0];
  expect(
    normalizeStations([
      s,
      s,
      { ...s, stationuuid: 'a', url_resolved: 'http://example.org/a' },
      { ...s, stationuuid: 'b', geo_lat: null, url_resolved: 'https://example.org/b' },
      { ...s, stationuuid: 'c', hls: 1, url_resolved: 'https://example.org/c' },
      { ...s, stationuuid: 'duplicate' },
      { ...s, stationuuid: 'invalid', url_resolved: 'https://' },
    ])
  ).toEqual([s]);
  expect(normalizeStations({})).toEqual([]);
});

test('резерв географически разнообразен, а запасной поток берётся из той же страны, если он доступен', () => {
  expect(stationCountryCount(reserve)).toBeGreaterThan(100);
  const chosen = reserve[0];
  const local = reserve.find(
    (s) => s.countrycode === chosen.countrycode && s.stationuuid !== chosen.stationuuid
  )!;
  const distant = reserve.find((s) => s.countrycode !== chosen.countrycode)!;
  expect(backupStation(chosen, [chosen, distant, local])).toBe(local);
  expect(backupStation(chosen, [chosen, distant])).toBe(distant);
  expect(balancedStations([...Array.from({ length: 40 }, () => distant), chosen])).toHaveLength(37);
});

test('музыкальная очередь учитывает популярность, пропускает новости и не повторяет текущую станцию', () => {
  const [a, b, c] = normalizeStations(
    reserve
      .slice(0, 3)
      .map((s, i) => ({
        ...s,
        name: ['Jazz', 'News Talk', 'Rock'][i],
        clickcount: [20, 90, 30][i],
      }))
  );
  expect(musicQueue([a, b, c])).toEqual([c, a]);
  expect(musicQueue([a, b, c], c, true)).toEqual([a]);
  expect(musicQueue([])).toEqual([]);
});
