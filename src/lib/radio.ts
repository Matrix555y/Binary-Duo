export interface Station { stationuuid: string; name: string; url_resolved: string; country: string; geo_lat: number; geo_long: number; hls: number }
const HOSTS = ['de1', 'de2', 'fi1'];
// Открытый каталог radio-browser.info: без ключа и оплаты
export async function loadStations(): Promise<Station[]> {
  for (const h of HOSTS) {
    try {
      const r = await fetch(`https://${h}.api.radio-browser.info/json/stations/search?has_geo_info=true&is_https=true&hidebroken=true&order=clickcount&reverse=true&limit=3000`, { signal: AbortSignal.timeout(8000) });
      if (r.ok) return ((await r.json()) as Station[]).filter((s) => s.geo_lat != null && s.geo_long != null && !s.hls);
    } catch { /* пробуем следующий сервер */ }
  }
  throw new Error('radio unavailable');
}
