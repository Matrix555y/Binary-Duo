import type { useRadio } from '../useRadio';
import { Analysis, type AudioFeatures } from './audio';
import { render3D } from './universe/render';
import { names } from './universe/stage';
import { fallback } from './fallback';

export function direct(
  canvas: HTMLCanvasElement,
  accent: string,
  source: () => AnalyserNode | undefined,
  radio: () => ReturnType<typeof useRadio>
) {
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const gl = canvas.getContext('webgl2', {
    alpha: false,
    antialias: false,
    powerPreference: 'high-performance',
  });
  const view = gl ? render3D(canvas, gl, accent, calm) : fallback(canvas, accent, calm);
  const local = new Analysis(),
    silence = new Analysis();
  const data: AudioFeatures = {
    bass: 0,
    mid: 0,
    treble: 0,
    energy: 0,
    beat: 0,
    bpm: null,
    beatPhase: 0,
    spectrum: new Float32Array(64),
    waveform: new Float32Array(256),
    live: false,
  };
  let targetX = 0,
    targetY = 0,
    x = 0,
    y = 0,
    last = 0,
    frame = 0,
    age = 0,
    beats = 0,
    rate = 1,
    pulse = 0,
    index = 0;
  let deck: number[] = [],
    lastPulse = -1;
  function move(e: PointerEvent) {
    targetX = (e.clientX / innerWidth) * 2 - 1;
    targetY = 1 - (e.clientY / innerHeight) * 2;
  }
  function choose(i: number) {
    index = i;
    age = 0;
    beats = 0;
    lastPulse = -1;
    canvas.dataset.scene = names[i];
    view.choose(i);
  }
  function next() {
    deck = deck.filter((i) => i !== index);
    if (!deck.length) deck = names.map((_, i) => i).filter((i) => i !== index);
    choose(deck.splice(Math.floor(Math.random() * deck.length), 1)[0]);
  }
  function paint(now: number) {
    const dt = last ? Math.max(0, Math.min(0.2, (now - last) / 1000)) : 0.016;
    last = now;
    age += dt;
    const station = radio(),
      node = source();
    const input = node
      ? local.read(dt, node)
      : station.playing
        ? station.rhythm.current
        : undefined;
    const a = input?.live ? input : silence;
    const bpm = a.bpm ?? 0;
    const detected = a.beat > 0.65 && age - lastPulse > 0.326;
    if (detected) lastPulse = age;
    const speed = bpm ? bpm / 120 : 0.66;
    rate += (speed - rate) * (1 - Math.exp(-dt * 3));
    beats += dt * rate * 2;
    // The phase carries the pulse between transients, even on quiet beats.
    const grid = bpm ? Math.exp(-a.beatPhase * 9) : 0;
    pulse = calm ? 0 : Math.max(pulse * Math.exp(-dt * 8), detected ? 1 : grid * 0.51);
    const smooth = 1 - Math.exp(-dt * (calm ? 2 : 24));
    data.bass += (a.bass - data.bass) * smooth;
    data.mid += (a.mid - data.mid) * smooth;
    data.treble += (a.treble - data.treble) * smooth;
    data.energy = a.energy;
    data.beat += (pulse - data.beat) * (1 - Math.exp(-dt * 38));
    data.bpm = a.bpm;
    data.live = a.live;
    data.beatPhase = a.beatPhase;
    data.spectrum = a.spectrum;
    data.waveform = a.waveform;
    const follow = 1 - Math.exp(-dt * 4.4);
    x += (targetX - x) * follow;
    y += (targetY - y) * follow;
    const motion = dt * rate * (calm ? 0.21 : 0.73 + 0.34 * data.bass + 0.66 * data.beat);
    view.draw(motion, data, calm ? x * 0.14 : x, calm ? y * 0.14 : y, dt);
    const mode = station.active ? (a.live ? 'radio' : 'ambient') : node ? 'local' : 'simulation';
    if (canvas.dataset.source !== mode) {
      canvas.dataset.source = mode;
      const notice = canvas.parentElement?.querySelector<HTMLElement>('.ambient-notice');
      if (notice) notice.hidden = mode !== 'ambient';
    }
    if (canvas.dataset.bpm !== String(bpm)) canvas.dataset.bpm = String(bpm);
    if (age > (calm ? 24 : 13) || (!calm && age >= 7 && beats >= 16 && (detected || grid > 0.86)))
      next();
    frame = requestAnimationFrame(paint);
  }
  view.size();
  choose(0);
  frame = requestAnimationFrame(paint);
  window.addEventListener('pointermove', move);
  window.addEventListener('resize', view.size);
  return {
    step(direction: number) {
      choose((index + direction + names.length) % names.length);
    },
    dispose() {
      cancelAnimationFrame(frame);
      window.removeEventListener('pointermove', move);
      window.removeEventListener('resize', view.size);
      view.dispose();
    },
  };
}
