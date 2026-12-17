import { useEffect, useState } from 'react';
import { getRoute } from './client';
import type { City } from './venues';
import saved from '../../data/routes/tour.json';
import { distance } from './routing.mjs';

type Result = { distanceM: number; durationS: number; source: string };
export default function TourTravel({ stops }: { stops: City[] }) {
  const [rows, setRows] = useState<Result[]>([]);
  const ids = stops.map((s) => s.id).join(',');
  useEffect(() => {
    const ctrl = new AbortController();
    async function run() {
      for (const [i, to] of stops.slice(1).entries()) {
        const from = stops[i];
        const start: [number, number] = [from.lon, from.lat],
          end: [number, number] = [to.lon, to.lat];
        const k = (from.id + '-' + to.id) as keyof typeof saved;
        const r = await getRoute([start, end], 'driving-car', false, ctrl.signal);
        if (ctrl.signal.aborted) return;
        const row =
          r.source === 'air' && saved[k] && distance(start, end) <= 1500000
            ? { ...saved[k], source: 'OSRM' }
            : r;
        setRows((old) => [...old, row]);
      }
    }
    void run();
    return () => ctrl.abort();
  }, [ids]);
  return (
    <section aria-label="Переезды тура">
      {stops.slice(1).map((city, i) => {
        const r = rows[i];
        if (!r) return <p key={city.id}>Считаем путь до города {city.name}…</p>;
        const m = Math.round(r.durationS / 60);
        return (
          <p key={city.id}>
            {stops[i].name} → {city.name}
            <br />
            {r.source === 'air' ? 'По воздуху · оценка' : 'По дорогам'} ·{' '}
            {Math.round(r.distanceM / 1000)} км · {Math.floor(m / 60)} ч {m % 60} мин
            {r.source === 'OSRM' ? ' · сохранено' : ''}
          </p>
        );
      })}
      <small>
        Дуги на глобусе показывают порядок остановок. Время по воздуху рассчитано при 800 км/ч.
      </small>
      <small>
        ©{' '}
        <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">
          OpenStreetMap contributors
        </a>{' '}
        · openrouteservice.org ·{' '}
        <a href="https://routing.openstreetmap.de/about.html" target="_blank" rel="noreferrer">
          OSRM / FOSSGIS
        </a>{' '}
        ·{' '}
        <a href="https://www.openstreetmap.org/fixthemap" target="_blank" rel="noreferrer">
          Исправить карту
        </a>
      </small>
    </section>
  );
}
