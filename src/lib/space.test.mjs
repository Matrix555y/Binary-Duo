import { expect, test, vi } from 'vitest';
import search from '../../api/ai-search.mjs';
import concerts from '../../api/concerts.mjs';
import navigator from '../../api/navigator.mjs';
import playing from '../../api/now-playing.mjs';
import route from '../../api/route.mjs';

const space = 'https://gentle-orbit-022ed36b.space.sea-ailab.ru';
function response() {
  return { setHeader: vi.fn(), end: vi.fn() };
}
test.each([
  ['navigator', navigator, 'POST'],
  ['route', route, 'POST'],
  ['ai-search', search, 'POST'],
  ['concerts', concerts, 'GET'],
  ['now-playing', playing, 'GET'],
])('%s handles Space preflight before running the endpoint', async (_, handler, method) => {
  for (const [origin, verb, status] of [
    [space, method, 204],
    [space, 'DELETE', 403],
    ['https://other.space.sea-ailab.ru', method, 403],
  ]) {
    const res = response();
    const headers = { origin, 'access-control-request-method': verb };
    await handler({ method: 'OPTIONS', headers }, res);
    expect(res.statusCode).toBe(status);
    expect(res.end).toHaveBeenCalledTimes(1);
    expect(res.setHeader).toHaveBeenCalledWith('Access-Control-Allow-Origin', space);
    if (status === 204) {
      expect(res.setHeader).toHaveBeenCalledWith('Access-Control-Allow-Methods', method);
      expect(res.setHeader).toHaveBeenCalledWith('Access-Control-Allow-Headers', 'Content-Type');
    }
  }
});
