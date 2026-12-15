import { gestures } from './gestures';
import { useEffect, useRef, useState } from 'react';
import type { Map as LibreMap } from 'maplibre-gl';
import { pose } from './camera';
import { BAR, ticks } from './show.config';
import type { Score } from './player';
import { scenes } from './scenes';
import Icon from '../Icon';
import './show.css';
export default function Presentation({
  map,
  score,
  cameraMode,
  done,
  cinema,
}: {
  map: LibreMap;
  score: Score;
  cameraMode: string;
  done: () => void;
  cinema: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const skip = useRef(() => {});
  const [audible, setAudible] = useState(false);
  const finish = useRef(done);
  finish.current = done;
  useEffect(() => {
    const root = ref.current!;
    const reduced =
      cameraMode === 'still' ||
      (cameraMode === 'system' && matchMedia('(prefers-reduced-motion: reduce)').matches);
    const controls = [
      map.dragPan,
      map.scrollZoom,
      map.touchZoomRotate,
      map.keyboard,
      map.doubleClickZoom,
      map.boxZoom,
    ].filter((c) => c.isEnabled());
    const snapshot = {
      center: map.getCenter(),
      zoom: map.getZoom(),
      pitch: map.getPitch(),
      bearing: map.getBearing(),
    };
    map.stop();
    controls.forEach((c) => c.disable());
    map.setMaxPitch(40);
    map.resize();
    const previous = document.activeElement;
    (cinema ? root : root.querySelector('button'))?.focus({ preventScroll: true });
    const hidden = [
      'major',
      'minor',
      'cities',
      'glow',
      'city-names',
      'radio',
      'radio-clusters',
      'radio-cluster-count',
      'route',
      'selection',
      'concerts',
      'concert-count',
      'concert-halo',
      'on-air',
    ];
    const layers = hidden.map(
      (id) => [id, map.getLayoutProperty(id, 'visibility') || 'visible'] as const
    );
    for (const id of hidden) map.setLayoutProperty(id, 'visibility', 'none');
    let frame = 0,
      last = -1,
      exiting = false,
      completed = false,
      timeout = 0;
    const stage = scenes(root, map, reduced);
    score.ready.then(setAudible);
    function draw() {
      const t = score.time(),
        bar = t / BAR;
      if (t >= score.duration) {
        completed = true;
        score.finish(false);
        finish.current();
        return;
      }
      last = ticks(last, t);
      const camera = pose(reduced ? Math.floor(bar / 4) * 4 * BAR : t);
      const width = root.clientWidth;
      const fit = Math.log2(
        Math.max(0.52, Math.min(1.35, Math.min(width, root.clientHeight) / 670))
      );
      camera.zoom += fit;
      if (!reduced || root.dataset.still !== String(Math.floor(bar / 4))) map.jumpTo(camera);
      root.dataset.still = String(Math.floor(bar / 4));
      if (root.dataset.bar !== String(Math.floor(bar))) root.dataset.bar = String(Math.floor(bar));
      stage.frame(bar);
      frame = requestAnimationFrame(draw);
    }
    skip.current = () => {
      if (exiting) return;
      exiting = true;
      cancelAnimationFrame(frame);
      score.finish(true);
      root.classList.add('exiting');
      if (!reduced) map.easeTo({ ...snapshot, duration: 400 });
      timeout = window.setTimeout(() => finish.current(), 410);
    };
    const off = cinema ? gestures(root, skip.current, skip.current) : undefined;
    function key(e: KeyboardEvent) {
      if (cinema && !e.repeat && (e.code === 'Enter' || e.code === 'Space')) {
        e.preventDefault();
        skip.current();
        return;
      }
      if (cinema && e.code === 'KeyM' && !e.repeat) root.querySelector('button')?.click();
      if (e.key === 'Escape') skip.current();
      if (cinema && e.key === 'Tab') {
        e.preventDefault();
        return;
      }
      if (e.key === 'Tab') {
        e.preventDefault();
        const buttons = root.querySelectorAll('button');
        buttons[document.activeElement === buttons[0] ? 1 : 0].focus();
      }
    }
    window.addEventListener('keydown', key);
    draw();
    return () => {
      off?.();
      window.removeEventListener('keydown', key);
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      stage.close();
      score.finish(!completed);
      if (map.getCanvas()?.isConnected) {
        map.stop();
        map.jumpTo(snapshot);
        map.setMaxPitch(0);
        controls.forEach((c) => c.enable());
        map.touchZoomRotate.disableRotation();
        map.keyboard.disableRotation();
        for (const [id, v] of layers) map.setLayoutProperty(id, 'visibility', v);
      }
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, [map, score, cinema, cameraMode]);
  return (
    <div
      ref={ref}
      tabIndex={-1}
      className={cinema ? 'presentation cinema' : 'presentation'}
      role="dialog"
      aria-modal="true"
      aria-label={
        cinema ? 'Презентация. Двойное нажатие или Escape — карта. M — музыка.' : 'Презентация'
      }
      onClick={cinema ? undefined : () => skip.current()}
    >
      <canvas aria-hidden="true" />
      <div className="show-caption">
        <small />
        <h2 />
        <p />
      </div>
      <div className="show-controls">
        <button
          className="action"
          onClick={(e) => {
            e.stopPropagation();
            if (audible) {
              score.mute();
              setAudible(false);
            } else void score.enable().then(setAudible);
          }}
          aria-label={audible ? 'Выключить музыку' : 'Включить музыку'}
        >
          <Icon name={audible ? 'sound' : 'mute'} />
        </button>
        <button className="action">Пропустить</button>
      </div>
    </div>
  );
}
