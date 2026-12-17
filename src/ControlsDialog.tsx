import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';

type Command = { label: string; hint?: string; key?: string; action(): void };
export type DialogMode = 'commands' | 'help' | 'stations';

export default function ControlsDialog({
  mode,
  disabledSpace,
  toggleSpace,
  close,
  commands,
  egg,
  stationCatalog,
}: {
  mode: DialogMode;
  disabledSpace: boolean;
  toggleSpace(): void;
  close(): void;
  commands: Command[];
  egg(): void;
  stationCatalog?: {
    grouped: boolean;
    showAll(): void;
    count: number;
    countries: number;
    source: 'cached' | 'loading' | 'online';
    updated?: Date;
    refresh(): void;
  };
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState('');
  const [index, setIndex] = useState(0);
  const stationMode = mode === 'stations';
  const special = mode === 'commands' && /^винил$|^vinyl$/i.test(query.trim());
  const matches = special
    ? [{ label: 'Проиграть секретную дорожку', action: egg }]
    : commands.filter((command) => {
        const text = (
          command.label + (stationMode ? ' ' + (command.hint || '') : '')
        ).toLowerCase();
        return query
          .trim()
          .toLowerCase()
          .split(/\s+/)
          .every((word) => text.includes(word));
      });
  const [limit, setLimit] = useState(60);
  const visible = stationMode ? matches.slice(0, limit) : matches;
  useEffect(() => {
    const node = dialog.current!;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    node.showModal();
    if (mode !== 'help' && matchMedia('(pointer:fine)').matches)
      input.current?.focus({ preventScroll: true });
    return () => {
      node.close();
      previous?.focus();
    };
  }, [mode]);
  useEffect(() => {
    if (index > 0) list.current?.children[index]?.scrollIntoView({ block: 'nearest' });
  }, [index]);
  function execute(command?: Command) {
    if (!command) return;
    close();
    command.action();
  }
  return (
    <dialog
      ref={dialog}
      className="dialog"
      aria-labelledby="dialog-title"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="dialog-body">
        <div className="dialog-title">
          <h2 id="dialog-title">
            {stationMode
              ? stationCatalog?.grouped
                ? 'Станции рядом'
                : 'Радиостанции'
              : mode === 'commands'
                ? 'Быстрые команды'
                : 'Как поймать волну'}
          </h2>
          <button className="action icon-button" onClick={close} aria-label="Закрыть">
            <Icon name="close" />
          </button>
        </div>
        {stationCatalog && (
          <div className="catalog-pulse">
            <div className="catalog-pulse-status" role="status">
              {stationCatalog.grouped
                ? `В этом районе: ${commands.length}`
                : `Станций ${stationCatalog.count} · Стран ${stationCatalog.countries}`}
              {!stationCatalog.grouped && (
                <small>
                  {stationCatalog.source === 'loading'
                    ? 'Обновляем каталог…'
                    : stationCatalog.source === 'cached'
                      ? 'Сохранённый каталог'
                      : `Обновлено в ${stationCatalog.updated?.toLocaleTimeString('ru', { hour: '2-digit', minute: '2-digit' })}`}
                </small>
              )}
            </div>
            {stationCatalog.grouped ? (
              <button
                className="action"
                onClick={() => {
                  stationCatalog.showAll();
                  setQuery('');
                  setIndex(0);
                  setLimit(60);
                }}
              >
                Все станции
              </button>
            ) : (
              <button
                className="action"
                disabled={stationCatalog.source === 'loading'}
                onClick={stationCatalog.refresh}
              >
                <Icon name="spin" /> Обновить
              </button>
            )}
          </div>
        )}
        {mode === 'help' && (
          <label>
            <input type="checkbox" checked={disabledSpace} onChange={toggleSpace} /> Отключить
            заставку после 10 секунд бездействия (V — вручную)
          </label>
        )}
        {mode !== 'help' ? (
          <>
            <label className="command-search">
              <Icon name="search" />
              <input
                ref={input}
                placeholder={stationMode ? 'Название или страна' : 'Город или действие'}
                aria-label={stationMode ? 'Поиск радиостанции' : 'Поиск команды'}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setIndex(0);
                  setLimit(60);
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    setIndex((i) =>
                      Math.max(
                        0,
                        Math.min(visible.length - 1, i + (event.key === 'ArrowDown' ? 1 : -1))
                      )
                    );
                  } else if (event.key === 'Enter') {
                    event.preventDefault();
                    execute(visible[index]);
                  }
                }}
              />
            </label>
            <ul className="command-list" ref={list}>
              {visible.map((command, i) => (
                <li key={command.key ?? command.label}>
                  <button data-highlight={i === index} onClick={() => execute(command)}>
                    {command.label}
                    {command.hint && <kbd>{command.hint}</kbd>}
                  </button>
                </li>
              ))}
            </ul>
            {stationMode && visible.length < matches.length && (
              <button className="action" onClick={() => setLimit((n) => n + 60)}>
                Показать ещё · {matches.length - visible.length}
              </button>
            )}
            {!matches.length && (
              <p className="empty" role="status">
                {stationMode
                  ? 'Станция не найдена. Попробуйте другую страну или название.'
                  : 'Такой команды нет. Попробуйте название города.'}
              </p>
            )}
            <p className="dialog-hint">
              <kbd>↑ ↓</kbd> выбрать <kbd>Enter</kbd> открыть <kbd>Esc</kbd> закрыть
            </p>
          </>
        ) : (
          <>
            <ol className="help-list">
              <li>
                <Icon name="orbit" />
                <div>
                  <strong>Выберите точку</strong>
                  <p>Нажмите на город или целую область. Откроются местные группы.</p>
                </div>
              </li>
              <li>
                <Icon name="sound" />
                <div>
                  <strong>Включите эфир</strong>
                  <p>Зелёные точки ведут к живым станциям по всему миру.</p>
                </div>
              </li>
              <li>
                <Icon name="route" />
                <div>
                  <strong>Соберите тур</strong>
                  <p>Отметьте города. Карта проложит маршрут и покажет, кому написать.</p>
                </div>
              </li>
            </ol>
            <button className="primary" onClick={close}>
              На карту <Icon name="arrow" />
            </button>
          </>
        )}
      </div>
    </dialog>
  );
}
