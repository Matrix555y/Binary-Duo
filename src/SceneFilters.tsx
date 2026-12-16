import { useRef } from 'react';
import { cities, type Band } from './lib/data';
import { contactHref } from './lib/contact';
import Icon from './Icon';

export type Filters = { booking: boolean; music: boolean; area: string };
export const initialFilters: Filters = { booking: false, music: false, area: '' };
const areas = [...new Set(cities.map((c) => c.region))].sort((a, b) => a.localeCompare(b, 'ru'));
export function matches(b: Band, f: Filters) {
  const m = b.links;
  return (
    (!f.booking || !!contactHref(b.bookingContact)) &&
    (!f.music || !!(m.bandcamp || m.spotify || m.vkMusic || m.yandexMusic || m.youtube)) &&
    (!f.area || cities.some((c) => c.id === b.cityId && c.region === f.area))
  );
}
export function SceneFilters({
  value,
  change,
  count,
}: {
  value: Filters;
  change: (f: Filters) => void;
  count: number;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const n = Object.values(value).filter(Boolean).length;
  return (
    <>
      <button
        className="filter-launch action"
        onClick={() => dialog.current?.showModal()}
        aria-label="Фильтры карты"
      >
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
          aria-hidden="true"
        >
          <path d="M2 7h5m5 0h10M2 17h11m5 0h4" />
          <circle cx="9.5" cy="7" r="2.5" />
          <circle cx="15.5" cy="17" r="2.5" />
        </svg>
        <span>Фильтры</span>
        {n > 0 && <b>{n}</b>}
      </button>
      <dialog ref={dialog} className="dialog scene-filters" aria-label="Фильтры карты">
        <div className="dialog-title">
          <h2>Фильтры</h2>
          <button
            className="action"
            aria-label="Закрыть фильтры"
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <label>
          Регион{' '}
          <select value={value.area} onChange={(e) => change({ ...value, area: e.target.value })}>
            <option value="">Вся Россия</option>
            {areas.map((a) => (
              <option key={a}>{a}</option>
            ))}
          </select>
        </label>
        <label>
          <input
            type="checkbox"
            checked={value.music}
            onChange={(e) => change({ ...value, music: e.target.checked })}
          />{' '}
          Есть ссылка на музыку
        </label>
        <label>
          <input
            type="checkbox"
            checked={value.booking}
            onChange={(e) => change({ ...value, booking: e.target.checked })}
          />{' '}
          Есть контакт для связи
        </label>
        <button className="primary" onClick={() => dialog.current?.close()}>
          Показать группы · {count}
        </button>
        <button className="action" onClick={() => change(initialFilters)}>
          Сбросить фильтры
        </button>
      </dialog>
    </>
  );
}
