import { composeEvents, play } from './music';
import { BAR, config } from './show.config';
import { story } from './camera';
let disposePrevious: (() => void) | undefined;
export function soundtrack(audio: () => AudioContext, silent: boolean) {
  disposePrevious?.();
  let ctx: AudioContext | undefined,
    volume: GainNode | undefined,
    dispose = () => {},
    start = 0,
    ended = false;
  const wall = performance.now();
  const wallTime = () => (performance.now() - wall) / 1000;
  const time = () => (ctx?.state === 'running' ? Math.max(0, ctx.currentTime - start) : wallTime());
  function fade(value: number, duration: number) {
    if (!volume || !ctx) return;
    const t = ctx.currentTime;
    volume.gain.cancelScheduledValues(t);
    volume.gain.setValueAtTime(volume.gain.value, t);
    volume.gain.linearRampToValueAtTime(value, t + duration);
  }
  async function enable() {
    try {
      if (volume) {
        fade(0.68, 0.25);
        return true;
      }
      const ac = audio();
      await ac.resume();
      if (ended || ac.state !== 'running') return false;
      const track = config.track;
      const buffer = track
        ? await ac.decodeAudioData(
            await (await fetch(track.url, { signal: AbortSignal.timeout(3500) })).arrayBuffer()
          )
        : null;
      if (ended) return false;
      const gain = ac.createGain();
      const elapsed = wallTime();
      start = ac.currentTime - elapsed;
      if (track && buffer) {
        const source = ac.createBufferSource();
        source.buffer = buffer;
        source.connect(gain);
        source.start(0, elapsed + track.offset);
        dispose = () => {
          source.stop();
          source.disconnect();
        };
      } else
        dispose = play(
          ac,
          start,
          composeEvents().filter((e) => e.t + e.dur > elapsed),
          gain
        );
      ctx = ac;
      volume = gain;
      gain.gain.value = 0;
      gain.connect(ac.destination);
      fade(0.68, 2);
      return true;
    } catch {
      return false;
    }
  }
  const ready = silent ? Promise.resolve(false) : enable();
  let timer: number;
  function clear() {
    window.clearTimeout(timer);
    dispose();
    volume?.disconnect();
    if (disposePrevious === clear) disposePrevious = undefined;
  }
  disposePrevious = clear;
  return {
    time,
    ready,
    duration: story.bars * BAR,
    enable,
    mute: () => fade(0, 0.18),
    finish(skip: boolean) {
      if (ended) return;
      ended = true;
      if (skip || config.track || story.bars < 14) fade(0, skip ? 1.65 : 5);
      timer = window.setTimeout(clear, skip ? 1700 : 5100);
    },
  };
}
export type Score = ReturnType<typeof soundtrack>;
