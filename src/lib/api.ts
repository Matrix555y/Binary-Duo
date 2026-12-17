// Only the ZIP for Space is hosted separately from its API.
const origin = import.meta.env.MODE === 'space' ? 'https://zvukorbita.vercel.app' : '';

export function apiUrl(path: `/api/${string}`) {
  return origin + path;
}
