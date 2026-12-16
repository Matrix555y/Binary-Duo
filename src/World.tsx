import { useEffect, useMemo, useRef, useState } from 'react';
import { stationCountry, type Station } from './lib/radio';
import { cities } from './lib/data';
import { distance } from './city/routing.mjs';
import Icon from './Icon';
import './world.css';

const urls = import.meta.glob<string>('../data/places/*.csv', {
  eager: true,
  query: '?url&no-inline',
  import: 'default',
});
const countries = Object.keys(urls)
  .map((path) => path.slice(-6, -4))
  .filter((code) => !['AN', 'CS'].includes(code))
  .sort((a, b) => stationCountry(a).localeCompare(stationCountry(b), 'ru'));
const norm = (s: string) =>
  s.toLowerCase().replaceAll('ё', 'е').normalize('NFD').replace(/\p{M}/gu, '');
export interface Place {
  id: string;
  lat: number;
  lon: number;
  name: string;
  code: string;
  names: string[];
}

export function WorldSearch({
  select,
  close,
}: {
  select(p: Place, cityId?: string): void;
  close(): void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [code, setCode] = useState('RU');
  const [query, setQuery] = useState('');
  const [rows, setRows] = useState<Place[]>();
  const [failed, fail] = useState(false);
  const [attempt, retry] = useState(0);
  useEffect(() => {
    const dialog = ref.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  useEffect(() => {
    const controller = new AbortController();
    fail(false);
    setRows(undefined);
    fetch(urls['../data/places/' + code + '.csv'], {
      signal: AbortSignal.any([controller.signal, AbortSignal.timeout(9000)]),
    })
      .then((r) => {
        if (!r.ok) throw Error();
        return r.text();
      })
      .then((text) => {
        if (controller.signal.aborted) return;
        const data = text.trim()
          ? text
              .trim()
              .split(/\r?\n/)
              .map((line) => {
                const [id, lat, lon, ...names] = line.split(',');
                if (
                  !/^\d+$/.test(id) ||
                  !names.length ||
                  !(Math.abs(+lat) <= 90 && Math.abs(+lon) <= 180)
                )
                  throw Error();
                const name = names[0];
                return { id, lat: +lat, lon: +lon, name, names, code };
              })
          : [];
        setRows(data);
      })
      .catch(() => {
        if (!controller.signal.aborted) fail(true);
      });
    return () => controller.abort();
  }, [code, attempt]);
  const filtered = useMemo(() => {
    if (!rows) return [];
    const q = norm(query.trim());
    if (!q) return rows.slice(0, 40);
    return rows
      .filter((p) => p.names.some((n) => norm(n).includes(q)))
      .map((p) => ({
        p,
        rank: Math.min(...p.names.map((n) => (norm(n) === q ? 0 : norm(n).startsWith(q) ? 1 : 2))),
      }))
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 80)
      .map((x) => x.p);
  }, [rows, query]);
  return (
    <dialog
      ref={ref}
      className="dialog world-search"
      aria-labelledby="world-title"
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <div className="dialog-body">
        <div className="dialog-title">
          <h2 id="world-title">Города мира</h2>
          <button className="action icon-button" aria-label="Закрыть города" onClick={close}>
            <Icon name="close" />
          </button>
        </div>
        <select
          aria-label="Страна или территория"
          value={code}
          onChange={(e) => {
            setCode(e.target.value);
            setQuery('');
          }}
        >
          {countries.map((c) => (
            <option key={c} value={c}>
              {stationCountry(c)}
            </option>
          ))}
        </select>
        <input
          aria-label="Поиск города"
          type="search"
          placeholder="Название города"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        <div className="world-list">
          {failed ? (
            <p role="status">
              Не удалось загрузить список.{' '}
              <button className="action" onClick={() => retry(attempt + 1)}>
                Повторить
              </button>
            </p>
          ) : !rows ? (
            <p role="status">Загружаем города…</p>
          ) : !filtered.length ? (
            <p role="status">
              {rows.length
                ? 'Попробуйте другое написание или латиницу.'
                : 'В справочнике пока нет населённых пунктов этой территории.'}
            </p>
          ) : (
            filtered.map((p) => {
              const local =
                code === 'RU'
                  ? cities.find(
                      (c) =>
                        p.names.includes(c.name) && distance([p.lon, p.lat], [c.lon, c.lat]) < 25000
                    )
                  : undefined;
              return (
                <button key={p.id} onClick={() => select(p, local?.id)}>
                  <span>
                    {local?.name || p.name}
                    <small>
                      {p.lat.toFixed(2)}°, {p.lon.toFixed(2)}°
                    </small>
                  </span>
                  {local ? 'Группы' : 'На карте'} ↗
                </button>
              );
            })
          )}
        </div>
        <small>
          География ·{' '}
          <a href="https://www.geonames.org/" target="_blank" rel="noreferrer">
            GeoNames
          </a>{' '}
          ·{' '}
          <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noreferrer">
            CC BY 4.0
          </a>
        </small>
      </div>
    </dialog>
  );
}

export function PlaceInfo({
  place,
  stations,
  listen,
  close,
}: {
  place: Place;
  stations: Station[];
  listen(s: Station): void;
  close(): void;
}) {
  const nearest = useMemo(
    () =>
      stations
        .filter((s) => s.countrycode === place.code)
        .map((s) => ({
          s,
          km: Math.round(distance([place.lon, place.lat], [s.geo_long, s.geo_lat]) / 1000),
        }))
        .sort((a, b) => a.km - b.km)[0],
    [place, stations]
  );
  return (
    <section className="place-info">
      <button onClick={close} aria-label="Закрыть город">
        <Icon name="close" />
      </button>
      <strong>
        {place.name} · {stationCountry(place.code)}
      </strong>
      <small>Групп в каталоге пока нет</small>
      {nearest ? (
        <button onClick={() => listen(nearest.s)}>
          <Icon name="play" />
          {nearest.s.name} · {nearest.km} км
        </button>
      ) : (
        <small>Нет станций этой страны</small>
      )}
    </section>
  );
}
