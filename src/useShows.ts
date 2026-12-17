import { apiUrl } from './lib/api';
import { useEffect, useState } from 'react';
import { mergeShows, type Listing } from './lib/concerts';
function valid(value: unknown): value is Listing {
  if (!value || typeof value !== 'object') return false;
  const e = value as Listing;
  return (
    typeof e.id === 'string' &&
    typeof e.title === 'string' &&
    !!e.title.trim() &&
    typeof e.venue === 'string' &&
    typeof e.sourceUrl === 'string' &&
    ((e.cityId === 'moscow' && e.sourceUrl.startsWith('https://m.16tons.ru/concert/')) ||
      (e.cityId === 'spb' && e.sourceUrl.startsWith('https://www.cosmonavt.su/'))) &&
    typeof e.startsAt === 'string' &&
    /^\d{4}-\d\d-\d\dT\d\d:\d\d\+03:00$/.test(e.startsAt) &&
    Number.isFinite(Date.parse(e.startsAt))
  );
}
export function useShows(active: boolean) {
  const [state, set] = useState<{ source?: Listing[]; feeds: number }>({ feeds: 0 });
  useEffect(() => {
    if (!active || location.protocol === 'file:') return;
    const controller = new AbortController();
    async function update() {
      if (document.hidden) return;
      try {
        const response = await fetch(apiUrl('/api/concerts'), {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8500)]),
        });
        if (!response.ok) throw Error();
        const { events } = await response.json();
        if (
          !Array.isArray(events) ||
          !events.length ||
          events.length > 1200 ||
          !events.every(valid)
        )
          throw Error();
        if (!controller.signal.aborted)
          set({ source: mergeShows(events), feeds: new Set(events.map((e) => e.cityId)).size });
      } catch {
        if (!controller.signal.aborted) set({ feeds: 0 });
      }
    }
    update();
    const timer = setInterval(update, 1800000);
    document.addEventListener('visibilitychange', update);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', update);
    };
  }, [active]);
  return state;
}
