const space = 'https://gentle-orbit-022ed36b.space.sea-ailab.ru';

// Keep the allowed origin constant even on CDN-cached public responses.
export function handleSpaceCors(req, res, method) {
  res.setHeader('Access-Control-Allow-Origin', space);
  if (req.method !== 'OPTIONS') return false;

  res.setHeader('Cache-Control', 'no-store');
  if (req.headers.origin !== space || req.headers['access-control-request-method'] !== method) {
    res.statusCode = 403;
  } else {
    res.setHeader('Access-Control-Allow-Methods', method);
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
    res.setHeader('Access-Control-Max-Age', '600');
    res.statusCode = 204;
  }
  res.end();
  return true;
}
