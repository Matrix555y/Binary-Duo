import { it, expect, vi, afterEach } from 'vitest';
import api, { resolveRoute } from '../../api/route.mjs';
import { normalize, validRequest, validRoute, air } from './routing.mjs';
import demo from '../../data/routes/demo.json';
const coordinates = [
  [20.51, 54.71],
  [20.5096743, 54.6978146],
];
const body = { profile: 'foot-walking', coordinates };
const response = {
  features: [
    {
      geometry: { type: 'LineString', coordinates },
      properties: {
        summary: { distance: 1750, duration: 900 },
        segments: [
          { steps: [{ distance: 1750, duration: 900, instruction: 'Прямо', way_points: [0, 1] }] },
        ],
      },
    },
  ],
};
afterEach(() => vi.unstubAllGlobals());
it('validates two numeric locations in the region and known profiles', () => {
  expect(validRequest(body)).toBe(true);
  for (const p of [
    null,
    {},
    { ...body, profile: 'constructor' },
    ...[
      [],
      [
        [0, 0],
        [20, 55],
      ],
      [
        [20, '55'],
        [40, 50],
      ],
      [...coordinates, [21, 55]],
      [
        [190, 60],
        [20, 55],
      ],
      [coordinates[0], coordinates[0]],
    ].map((coordinates) => ({ ...body, coordinates })),
  ])
    expect(validRequest(p)).toBe(false);
});
it('normalizes Russian steps and rejects missing geometry indices', () => {
  expect(normalize(response).steps[0]).toMatchObject({ text: 'Прямо', wayPointIndex: 0 });
  const malformed = structuredClone(response);
  malformed.features[0].properties.segments[0].steps[0].way_points[0] = 10;
  expect(() => normalize(malformed)).toThrow();
});
it('serves offline profiles for each demo pair', () => {
  expect(Object.keys(demo)).toHaveLength(15);
  for (const r of Object.values(demo))
    expect(validRoute(r) && r.steps.length > 0 && r.source === 'prebaked').toBe(true);
});
it('uses saved roads on timeout, or honest estimates without requests past 1500 km', async () => {
  const fetch = vi.fn().mockRejectedValue(new Error('timeout'));
  vi.stubGlobal('fetch', fetch);
  expect((await resolveRoute(body, 'mock', false)).source).toBe('prebaked');
  expect((await resolveRoute(body, 'mock', true)).source).toBe('prebaked');
  const far = [
    [20.51, 54.71],
    [129.732, 62.028],
  ];
  expect(await resolveRoute({ ...body, coordinates: far }, 'mock', false)).toEqual(air(far));
  expect(air(far).durationS).toBeCloseTo((air(far).distanceM * 3.6) / 800);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(
    (await resolveRoute({ ...body, coordinates: [[20.5, 54.71], coordinates[1]] }, 'mock', false))
      .source
  ).toBe('air');
});
it('caches ORS directions without leaking credentials, skips cache for geolocation', async () => {
  const fetch = vi.fn().mockResolvedValue({ ok: true, json: async () => response });
  vi.stubGlobal('fetch', fetch);
  for (const privateStart of [false, false, true]) {
    const route = await resolveRoute({ ...body, privateStart }, 'test-only', false);
    expect(route.source).toBe('ors');
    expect(JSON.stringify(route)).not.toContain('test-only');
  }
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(fetch.mock.calls[0][0]).toBe(
    'https://api.heigit.org/openrouteservice/v2/directions/foot-walking/geojson'
  );
  expect(fetch.mock.calls[0][1].redirect).toBe('error');
  expect(JSON.parse(fetch.mock.calls[0][1].body).language).toBe('ru');
});
it('rejects malformed posts and rate limits requests', async () => {
  const res = { setHeader: vi.fn(), end: vi.fn() };
  const req = { method: 'POST', headers: {}, body: '{' };
  await api(req, res);
  expect(res.statusCode).toBe(400);
  for (let i = 0; i < 24; i++) await api({ ...req, body: { ...body, profile: 'air' } }, res);
  expect(res.statusCode).toBe(429);
});
