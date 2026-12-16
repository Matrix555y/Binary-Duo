// Server and prebake script only. Keep the token on the official host.
const base = 'https://api.heigit.org/openrouteservice/v2/';
export async function postORS(path, body, key) {
  const response = await fetch(base + path, {
    method: 'POST',
    redirect: 'error',
    signal: AbortSignal.timeout(8000),
    headers: { Authorization: key.trim(), 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) throw Error('ORS HTTP ' + response.status);
  return response.json();
}
