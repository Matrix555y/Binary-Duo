import { Sleeve } from './ArtistShelf';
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
  persist();
}
function persist() {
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
export default function Favorites({
  page = false,
  play,
}: { page?: boolean; play?: (id: string) => void } = {}) {
  const list = useList();
  const shared = page && location.hash.startsWith('#orbit=');
  const ids = new Set(
    (new URLSearchParams(location.hash.slice(1)).get('orbit') || '').split(',').filter(Boolean)
  );
  const sharedBands = shared ? bands.filter((b) => ids.has(b.id)) : [];
  const visible: Item[] = shared
    ? sharedBands.map((b) => ({ kind: 'band', id: 'band:' + b.id, name: b.name }))
    : list;
  const shareUrl = new URL(location.href);
  shareUrl.search = '';
  shareUrl.hash =
    'orbit=' +
    list
      .filter((item) => item.kind === 'band')
      .map((item) => item.id.slice(5))
      .join(',');
  const [link, setLink] = useState('');
  async function share() {
    setLink(shareUrl.href);
    try {
      await navigator.clipboard.writeText(shareUrl.href);
      setCopy('Ссылка на группы скопирована');
    } catch {
      setCopy('Скопируйте ссылку вручную');
    }
  }
  function importBands() {
    const added = visible.filter((b) => !items.some((i) => i.id === b.id));
    items = [...added, ...items];
    persist();
    setCopy(
      added.length ? 'Добавлено в избранное · ' + added.length : 'Все группы уже в избранном'
    );
  }
  const dialog = useRef<HTMLDialogElement>(null);
  const [copy, setCopy] = useState('');
  const text = visible.map((i) => i.name + (i.station ? ' · ' + i.station : '')).join('\n');
  async function copyAll() {
    try {
      await navigator.clipboard.writeText(text);
      setCopy('Список скопирован');
    } catch {
      setCopy('Скопируйте список вручную');
    }
  }
  const Wrapper = page ? 'section' : 'dialog';
  return (
    <>
      {!page && (
        <button
          className="action icon-button library-open"
          title="Моя подборка"
          aria-label="Моя подборка"
          aria-haspopup="dialog"
          onClick={() => {
            setCopy('');
            setLink('');
            dialog.current?.showModal();
          }}
        >
          <Icon name="heart" fill={list.length ? 'currentColor' : 'none'} />
        </button>
      )}
      <Wrapper
        ref={dialog}
        className={page ? 'saved-page favorites' : 'dialog favorites'}
        aria-labelledby={page ? 'saved-heading' : 'likes-heading'}
      >
        <div className="dialog-title">
          <h2 id={page ? 'saved-heading' : 'likes-heading'}>
            {shared ? 'Орбита друга' : page ? 'Избранное' : 'Моя подборка'}
          </h2>
          {!page && (
            <button
              className="action icon-button"
              aria-label="Закрыть подборку"
              onClick={() => dialog.current?.close()}
            >
              <Icon name="close" />
            </button>
          )}
        </div>
        {page && !shared && (
          <div className="orbit-note">
            <Icon name="orbit" />
            <div>
              <b>Орбиты друзей</b>
              <p>
                Сохраните группы и отправьте ссылку друзьям. Их подборки можно открыть по ссылке и
                добавить к себе.
              </p>
            </div>
          </div>
        )}
        {temporary && (
          <p role="status">Браузер запретил сохранение. Подборка доступна до перезагрузки.</p>
        )}
        {shared && (
          <>
            <a href="#favorites">Моё избранное</a>
            {ids.size > visible.length && (
              <p>В этом каталоге недоступно групп · {ids.size - visible.length}</p>
            )}
          </>
        )}
        {!visible.length && shared ? (
          <p>В этой подборке нет доступных групп.</p>
        ) : !visible.length ? (
          <p>
            Нажмите сердечко в карточке группы или в плеере. Здесь появятся любимые группы, станции
            и треки.
          </p>
        ) : (
          <>
            <button className="primary" onClick={copyAll}>
              Копировать список
            </button>
            {shared ? (
              <button className="action" onClick={importBands}>
                Добавить все в избранное
              </button>
            ) : (
              list.some((item) => item.kind === 'band') && (
                <button className="action" onClick={share}>
                  Поделиться группами
                </button>
              )
            )}
            <p role="status">{copy}</p>
            {link && (
              <textarea
                aria-label="Ссылка на группы"
                readOnly
                value={link}
                onFocus={(e) => e.target.select()}
              />
            )}
            {copy === 'Скопируйте список вручную' && (
              <textarea
                readOnly
                aria-label="Текст подборки"
                value={text}
                onFocus={(e) => e.target.select()}
              />
            )}
            {visible.map((item) => {
              const band =
                item.kind === 'band' ? bands.find((b) => 'band:' + b.id === item.id) : undefined;
              const links = band?.links;
              const direct =
                links &&
                (links.yandexMusic ||
                  links.vkMusic ||
                  links.bandcamp ||
                  links.youtube ||
                  links.spotify);
              return (
                <article key={item.id}>
                  {band && <Sleeve band={band} />}
                  <Like item={item} />
                  <small>
                    {labels[item.kind]}
                    {item.station && ' · ' + item.station}
                  </small>
                  <h3>{item.name}</h3>
                  {item.kind === 'band' && (
                    <a href={'#band=' + item.id.slice(5)} onClick={() => dialog.current?.close()}>
                      На карте ↗
                    </a>
                  )}
                  {play && item.kind === 'station' && (
                    <button className="action" onClick={() => play(item.id.slice(8))}>
                      Слушать
                    </button>
                  )}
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
      </Wrapper>
    </>
  );
}
