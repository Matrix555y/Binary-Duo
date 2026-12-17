import { apiUrl } from '../lib/api';
import { useEffect, useState } from 'react';
import type { Venue } from './venues';
export type Areas = GeoJSON.FeatureCollection<GeoJSON.Polygon>;
export function WalkZones({ venue, show }: { venue: Venue; show: (zones?: Areas) => void }) {
  const [active, toggle] = useState(false);
  const [status, setStatus] = useState('');
  useEffect(() => {
    if (!active) return;
    const ctrl = new AbortController();
    async function load() {
      setStatus('Рассчитываем доступность…');
      try {
        if (!navigator.onLine || location.protocol === 'file:') throw Error();
        const r = await fetch(apiUrl('/api/route'), {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          signal: AbortSignal.any([ctrl.signal, AbortSignal.timeout(8500)]),
          body: JSON.stringify({ operation: 'isochrone', cityId: venue.cityId, venue: venue.name }),
        });
        const { areas } = await r.json();
        if (!r.ok || areas?.features?.length !== 3) throw Error();
        if (!ctrl.signal.aborted) {
          show(areas);
          setStatus('');
        }
      } catch {
        if (!ctrl.signal.aborted)
          setStatus('Зоны пока недоступны. Нужна связь с сервисом маршрутов.');
      }
    }
    void load();
    return () => {
      ctrl.abort();
      show(undefined);
      setStatus('');
    };
  }, [active, venue, show]);
  return (
    <div className="walking">
      <button className="action" aria-pressed={active} onClick={() => toggle(!active)}>
        {active ? 'Скрыть зоны' : 'Куда дойти от площадки за 10, 20 и 30 минут?'}
      </button>
      {active &&
        (status ? (
          <p role="status">{status}</p>
        ) : (
          <div className="walk-legend">
            {[10, 20, 30].map((m) => (
              <span key={m}>{m} мин</span>
            ))}
          </div>
        ))}
    </div>
  );
}
