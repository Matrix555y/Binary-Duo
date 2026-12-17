import { gestures } from './gestures';
import { useLayoutEffect, useRef, useState } from 'react';
import type { Map as LibreMap } from 'maplibre-gl';
import { BAR, ticks } from './show.config';
import type { Score } from './player';
import { scenes } from './scenes';
import { focusStage } from './stage';
import type { Scene } from './timeline';
import { Captions } from './Captions';
import { lightweight } from '../lib/device';
import Icon from '../Icon';
import './show.css';

export default function Presentation({
  map,
  score,
  cameraMode,
  done,
  cinema,
}: {
  map?: LibreMap;
  score: Score;
  cameraMode: string;
  done: (completed: boolean) => void;
  cinema: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const initialMap = useRef(map).current;
  const skip = useRef(() => {});
  const [audible, setAudible] = useState(false);
  const [scene, setScene] = useState<Scene>('studio');
  const finish = useRef(done);
  finish.current = done;
  useLayoutEffect(() => {
    const root = ref.current!;
    const reduced =
      cameraMode === 'still' ||
      (cameraMode === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const stage = scenes(root, initialMap, reduced);
    let frame = 0,
      last = -1,
      exiting = false,
      completed = false,
      timeout = 0,
      previous: Scene = 'studio',
      next = 0;
    score.ready.then(setAudible);
    function draw(now: number) {
      if (exiting) return;
      const t = score.time(),
        bar = t / BAR;
      if (t >= score.duration) {
        completed = true;
        score.finish(false);
        finish.current(true);
        return;
      }
      if (now >= next - 1) {
        next = Math.max(next + 1000 / (lightweight || reduced ? 30 : 60), now);
        last = ticks(last, t);
        const index = String(Math.floor(bar));
        if (root.dataset.bar !== index) root.dataset.bar = index;
        const current = stage.frame(bar, score.levels());
        if (previous !== current) {
          previous = current;
          setScene(current);
        }
      }
      frame = requestAnimationFrame(draw);
    }
    skip.current = () => {
      if (exiting || completed) return;
      exiting = true;
      cancelAnimationFrame(frame);
      score.finish(true);
      root.classList.add('exiting');
      timeout = window.setTimeout(() => finish.current(false), reduced ? 60 : 360);
    };
    const off = gestures(root, skip.current, skip.current);
    const release = focusStage(root, (e) => {
      if (e.repeat) return;
      if (e.key === 'Escape' || (e.target === root && ['Enter', 'Space'].includes(e.code))) {
        e.preventDefault();
        skip.current();
      }
      if (e.code === 'KeyM') root.querySelector<HTMLButtonElement>('.sound-toggle')?.click();
    });
    draw(next);
    return () => {
      off();
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      stage.close();
      score.finish(!completed);
      release();
    };
  }, [initialMap, score, cameraMode]);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={'presentation' + (cinema ? ' cinema' : '') + (!initialMap ? ' film-flat' : '')}
      role="dialog"
      aria-modal="true"
      aria-label="Презентация. Двойное нажатие или Escape — выход. M — музыка."
      onClick={(e) => {
        if (!cinema && !(e.target as Element).closest('button')) skip.current();
      }}
    >
      <canvas aria-hidden="true" />
      <div className="show-caption" data-scene={scene} aria-live="polite">
        <Captions scene={scene} />
      </div>
      <div className="show-controls">
        <button
          className="sound-toggle"
          onClick={() => {
            if (audible) {
              score.mute();
              setAudible(false);
            } else void score.enable().then(setAudible);
          }}
          aria-label={audible ? 'Выключить музыку' : 'Включить музыку'}
        >
          <Icon name={audible ? 'sound' : 'mute'} />
        </button>
        <button onClick={() => skip.current()}>
          Пропустить <Icon name="arrow" />
        </button>
      </div>
      <div className="show-progress" aria-hidden="true">
        <i />
      </div>
    </div>
  );
}
