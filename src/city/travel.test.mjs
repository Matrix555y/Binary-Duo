import { it, expect, vi, afterEach } from 'vitest';
import { knownVenue, walkingAreas } from './access.mjs';
import { validate } from '../../api/navigator.mjs';
import { chatPlan } from '../lib/chat';
import { localNavigator } from '../lib/localNavigator';
const name = 'Калининградская областная филармония';
const venue = knownVenue('kaliningrad', name);
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});
it('only accepts travel actions for matching catalog destinations', () => {
  const route = { type: 'route_to', cityId: 'kaliningrad', venue: name, profile: 'foot-walking' };
  const mode = { type: 'set_travel_mode', profile: 'driving-car' };
  const plan = validate({
    reply: 'Путь',
    actions: [
      route,
      mode,
      { ...route, cityId: 'moscow' },
      { ...route, venue: 'UNKNOWN' },
      { ...route, cityId: 'missing' },
      { ...mode, profile: 'bad' },
    ],
  });
  expect(plan.actions).toEqual([route, mode]);
});
it('understands travel commands offline and refuses unknown venues', () => {
  for (const parse of [localNavigator, chatPlan]) {
    expect(parse('Маршрут до филармонии в Калининграде', {}, []).actions[0]).toMatchObject({
      type: 'route_to',
      venue: name,
    });
    expect(parse('Как дойти до Дома музыки?', {}, []).actions[0]).toMatchObject({
      cityId: 'moscow',
      profile: 'foot-walking',
    });
    expect(parse('На машине', {}, []).actions[0]).toMatchObject({
      type: 'set_travel_mode',
      profile: 'driving-car',
    });
    expect(parse('Маршрут до Казани', {}, []).actions[0]).toMatchObject({
      type: 'route_to',
      cityId: 'kazan',
    });
    expect(parse('Маршрут до неизвестного клуба', {}, []).actions).toEqual([]);
  }
});
it('accepts only three ORS walking contours and caches valid data', async () => {
  vi.stubEnv('ROUTES_MODE', '');
  const fetch = vi
    .fn()
    .mockResolvedValueOnce({ ok: true, json: async () => ({ features: [] }) })
    .mockResolvedValue({
      ok: true,
      json: async () => ({
        features: [600, 1200, 1800].map((value) => ({
          properties: { value },
          geometry: {
            type: 'Polygon',
            coordinates: [
              [
                [20.5, 54.7],
                [20.52, 54.7],
                [20.51, 54.72],
                [20.5, 54.7],
              ],
            ],
          },
        })),
      }),
    });
  vi.stubGlobal('fetch', fetch);
  expect(await walkingAreas(venue, '')).toBeNull();
  expect(await walkingAreas(venue, 'test-only')).toBeNull();
  const areas = await walkingAreas(venue, 'test-only');
  expect(areas.features.map((f) => f.properties.minutes)).toEqual([30, 20, 10]);
  expect(await walkingAreas(venue, 'test-only')).toBe(areas);
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[0][0]).toBe(
    'https://api.heigit.org/openrouteservice/v2/isochrones/foot-walking'
  );
  expect(fetch.mock.calls[0][1].redirect).toBe('error');
  expect(JSON.parse(fetch.mock.calls[0][1].body).range).toEqual([600, 1200, 1800]);
});
