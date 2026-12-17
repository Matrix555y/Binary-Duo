import { useLayoutEffect, useRef, useState } from 'react';
import { galaxy } from './galaxy';
import { gestures } from './gestures';
import { Mark, Studio, Wordmark } from './Brand';
import Icon from '../Icon';

type Destination = 'film' | 'home' | 'defense';
export default function Opening({
  ready,
  unlock,
  done,
}: {
  ready: boolean;
  unlock: () => void;
  done: (next: Destination, silent: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const [silent, setSilent] = useState(false);
  const go = useRef<(next: Destination) => void>(() => {});
  const actions = useRef({ ready, unlock, done, silent });
  actions.current = { ready, unlock, done, silent };
  useLayoutEffect(() => {
    const root = ref.current!;
    root.showModal();
    root.focus({ preventScroll: true });
    const stop = galaxy(root.querySelector('canvas')!);
    root.classList.toggle('no-galaxy', !stop);
    let waiting: Destination | undefined,
      finished = false,
      timer = 0;
    function leave(next: Destination) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      root.classList.add('depart');
      timer = window.setTimeout(
        () => actions.current.done(next, actions.current.silent),
        matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 430
      );
    }
    function start(next: Destination) {
      if (finished) return;
      if (next === 'home' || waiting) return leave('home');
      if (next === 'film' && !actions.current.silent) actions.current.unlock();
      if (actions.current.ready || !stop) return leave(next);
      waiting = next;
      root.classList.add('approach');
      timer = window.setTimeout(() => leave(next), 4500);
    }
    go.current = start;
    const off = gestures(
      root,
      () => start('film'),
      () => leave('home')
    );
    function key(e: KeyboardEvent) {
      if (e.repeat) return;
      if (e.code === 'KeyM') {
        setSilent((v) => !v);
        return;
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        leave('home');
        return;
      }
      if (
        e.code === 'KeyP' ||
        (['Enter', 'Space'].includes(e.code) && !(e.target instanceof HTMLButtonElement))
      ) {
        e.preventDefault();
        start('film');
      }
    }
    root.addEventListener('keydown', key);
    const check = window.setInterval(() => {
      if (waiting && actions.current.ready) leave(waiting);
    }, 80);
    return () => {
      clearInterval(check);
      clearTimeout(timer);
      root.removeEventListener('keydown', key);
      off();
      stop?.();
      root.close();
    };
  }, []);
  return (
    <dialog
      ref={ref}
      className="opening"
      aria-label="Звукорбита. Презентация"
      onCancel={(e) => {
        e.preventDefault();
        go.current('home');
      }}
    >
      <canvas aria-hidden="true" />
      <section className="entry-copy">
        <h1>
          <Wordmark />
        </h1>
        <p>Музыкальная карта России</p>
        <div className="entry-actions">
          <button className="show-primary" onClick={() => go.current('film')}>
            <Icon name="play" />
            Смотреть презентацию
          </button>
          <button onClick={() => go.current('defense')}>Как это реализовано</button>
        </div>
        <small>Двойной клик или Enter — начать</small>
      </section>
      <div className="entry-brand">
        <Mark />
        <Studio />
      </div>
      <div className="entry-settings">
        <button aria-pressed={silent} onClick={() => setSilent(!silent)}>
          <Icon name={silent ? 'mute' : 'sound'} />
          {silent ? 'Со звуком' : 'Без звука'}
        </button>
        <button className="intro-skip" onClick={() => go.current('home')}>
          Пропустить <Icon name="arrow" />
        </button>
      </div>
      <div className="entry-bottom">Прокрутите, чтобы перейти на главную</div>
      <span className="entry-loading" role="status">
        Готовим планету…
      </span>
    </dialog>
  );
}
