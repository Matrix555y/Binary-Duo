import { useEffect, useRef, useState } from 'react';
import Icon from './Icon';

type Command = { label: string; hint?: string; key?: string; action(): void };
export type DialogMode = 'commands' | 'help' | 'stations';

export default function ControlsDialog({
  mode,
  close,
  commands,
  egg,
}: {
  mode: DialogMode;
  close(): void;
  commands: Command[];
  egg(): void;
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
    : commands.filter((command) =>
        (command.label + (stationMode ? ' ' + (command.hint || '') : ''))
          .toLowerCase()
          .includes(query.trim().toLowerCase())
      );
  useEffect(() => {
    const node = dialog.current!;
    const previous = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    node.showModal();
    if (mode !== 'help') input.current?.focus();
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
              ? 'Радиостанции'
              : mode === 'commands'
                ? 'Быстрые команды'
                : 'Как поймать волну'}
          </h2>
          <button className="action icon-button" onClick={close} aria-label="Закрыть">
            <Icon name="close" />
          </button>
        </div>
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
                }}
                onKeyDown={(event) => {
                  if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
                    event.preventDefault();
                    setIndex((i) =>
                      Math.max(
                        0,
                        Math.min(matches.length - 1, i + (event.key === 'ArrowDown' ? 1 : -1))
                      )
                    );
                  } else if (event.key === 'Enter') {
                    event.preventDefault();
                    execute(matches[index]);
                  }
                }}
              />
            </label>
            <ul className="command-list" ref={list}>
              {matches.map((command, i) => (
                <li key={command.key ?? command.label}>
                  <button data-highlight={i === index} onClick={() => execute(command)}>
                    {command.label}
                    {command.hint && <kbd>{command.hint}</kbd>}
                  </button>
                </li>
              ))}
            </ul>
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
