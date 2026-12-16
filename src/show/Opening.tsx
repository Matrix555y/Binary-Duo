import { useLayoutEffect, useRef } from 'react';
import { galaxy } from './galaxy';
import { gestures } from './gestures';

export default function Opening({
  ready,
  unlock,
  done,
}: {
  ready: boolean;
  unlock: () => void;
  done: (play: boolean) => void;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const actions = useRef({ ready, unlock, done });
  actions.current = { ready, unlock, done };
  useLayoutEffect(() => {
    const root = ref.current!;
    root.showModal();
    const stop = galaxy(root.querySelector('canvas')!);
    let waiting = false,
      finished = false,
      timer = 0;
    function leave(play: boolean) {
      if (finished) return;
      if (play && !waiting) {
        actions.current.unlock();
        waiting = true;
        root.classList.add('approach');
      }
      if (play && !actions.current.ready) {
        timer = window.setTimeout(() => leave(false), 4500);
        return;
      }
      finished = true;
      clearTimeout(timer);
      root.classList.add('depart');
      timer = window.setTimeout(
        () => actions.current.done(play),
        matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 480
      );
    }
    if (!stop) leave(false);
    const off = gestures(
      root,
      () => leave(!waiting),
      () => leave(false)
    );
    function key(e: KeyboardEvent) {
      if (e.repeat) return;
      if (['Enter', 'Space', 'KeyP'].includes(e.code)) {
        e.preventDefault();
        leave(!waiting);
      }
      if (e.code === 'Escape') {
        e.preventDefault();
        leave(false);
      }
    }
    root.addEventListener('keydown', key);
    const check = window.setInterval(() => {
      if (waiting && actions.current.ready) leave(true);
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
      aria-label="Двойное нажатие или Enter — презентация с музыкой. Прокрутка или Escape — перейти на главную."
      onCancel={(e) => {
        e.preventDefault();
        done(false);
      }}
    >
      <canvas aria-hidden="true" />
      <div className="welcome-hint">
        <strong>Звукорбита</strong>
        <span>Двойной клик — презентация</span>
        <small>Прокрутите, чтобы перейти на главную</small>
      </div>
      <button
        className="intro-skip"
        onClick={(e) => {
          e.stopPropagation();
          done(false);
        }}
      >
        Пропустить →
      </button>
    </dialog>
  );
}
