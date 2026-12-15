import { useRef, useState, useSyncExternalStore } from 'react';
import { bands } from './lib/data';
import { trackSearchLinks } from './lib/trackLinks';
import Icon from './Icon';

type Item = { kind: 'band' | 'station' | 'track'; id: string; name: string; station?: string };
const storageKey = 'orbit.favorites.v1';
const labels = { band: 'Группа', station: 'Радио', track: 'Трек' };
function read(): Item[] {
  try {
    const rows = JSON.parse(localStorage.getItem(storageKey) || '[]');
    return Array.isArray(rows)
      ? rows.filter(
          (row) =>
            row &&
            Object.hasOwn(labels, row.kind) &&
            typeof row.id === 'string' &&
            typeof row.name === 'string' &&
            (!row.station || typeof row.station === 'string')
        )
      : [];
  } catch {
    return [];
  }
}
let items = read();
let temporary = false;
const listeners = new Set<() => void>();
function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}
function useList() {
  return useSyncExternalStore(subscribe, () => items);
}
function toggle(item: Item) {
  items = items.some((i) => i.id === item.id)
    ? items.filter((i) => i.id !== item.id)
    : [item, ...items];
  try {
    localStorage.setItem(storageKey, JSON.stringify(items));
    temporary = false;
  } catch {
    temporary = true;
  }
  listeners.forEach((fn) => fn());
}
export function Like({ item }: { item: Item }) {
  const liked = useList().some((i) => i.id === item.id);
  return (
    <button
      className="like action icon-button"
      aria-label={'Нравится · ' + item.name}
      title={liked ? 'Убрать из подборки' : 'Нравится · ' + item.name}
      aria-pressed={liked}
      onClick={() => toggle(item)}
    >
      <Icon name="heart" />
    </button>
  );
}
export function SearchLinks({ name }: { name: string }) {
  return (
    <div className="track-links">
      {trackSearchLinks(name).map((link) => (
        <a className="band-link" key={link.name} href={link.href} target="_blank" rel="noreferrer">
          {link.name} ↗
        </a>
      ))}
    </div>
  );
}
export default function Favorites() {
  const list = useList();
  const dialog = useRef<HTMLDialogElement>(null);
  const [copy, setCopy] = useState('');
  const text = list.map((i) => i.name + (i.station ? ' · ' + i.station : '')).join('\n');
  async function copyAll() {
    try {
      await navigator.clipboard.writeText(text);
      setCopy('Список скопирован');
    } catch {
      setCopy('Скопируйте список вручную');
    }
  }
  return (
    <>
      <button
        className="action icon-button library-open"
        title="Моя подборка"
        aria-label="Моя подборка"
        aria-haspopup="dialog"
        onClick={() => {
          setCopy('');
          dialog.current?.showModal();
        }}
      >
        <Icon name="heart" fill={list.length ? 'currentColor' : 'none'} />
      </button>
      <dialog ref={dialog} className="dialog favorites" aria-labelledby="likes-heading">
        <div className="dialog-title">
          <h2 id="likes-heading">Моя подборка</h2>
          <button
            className="action icon-button"
            aria-label="Закрыть подборку"
            onClick={() => dialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        {temporary && (
          <p role="status">Браузер запретил сохранение. Подборка доступна до перезагрузки.</p>
        )}
        {!list.length ? (
          <p>
            Нажмите сердечко в карточке группы или в плеере. Здесь появятся любимые группы, станции
            и треки.
          </p>
        ) : (
          <>
            <button className="primary" onClick={copyAll}>
              Копировать список
            </button>
            <p role="status">{copy}</p>
            {copy === 'Скопируйте список вручную' && (
              <textarea
                readOnly
                aria-label="Текст подборки"
                value={text}
                onFocus={(e) => e.target.select()}
              />
            )}
            {list.map((item) => {
              const links =
                item.kind === 'band' ? bands.find((b) => 'band:' + b.id === item.id)?.links : null;
              const direct =
                links &&
                (links.yandexMusic ||
                  links.vkMusic ||
                  links.bandcamp ||
                  links.youtube ||
                  links.spotify);
              return (
                <article key={item.id}>
                  <Like item={item} />
                  <small>
                    {labels[item.kind]}
                    {item.station && ' · ' + item.station}
                  </small>
                  <h3>{item.name}</h3>
                  {direct && (
                    <a href={direct} target="_blank" rel="noreferrer">
                      Слушать группу ↗
                    </a>
                  )}
                  <SearchLinks name={item.name} />
                </article>
              );
            })}
          </>
        )}
      </dialog>
    </>
  );
}
