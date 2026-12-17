import { composeEvents, play } from './music';
import { BAR, config } from './show.config';
import { story } from './camera';

let disposePrevious: (() => void) | undefined;

export function meter(node: AnalyserNode) {
  node.fftSize = 2048;
  node.smoothingTimeConstant = 0.72;
  const bins = new Uint8Array(node.frequencyBinCount),
    samples = new Float32Array(node.fftSize);
  const levels = { bass: 0, mid: 0, high: 0, rms: 0 };
  const hz = node.context.sampleRate / node.fftSize;
  function average(lo: number, hi: number) {
    const from = Math.ceil(lo / hz),
      end = Math.min(bins.length, Math.ceil(hi / hz));
    let sum = 0;
    for (let i = from; i < end; i++) sum += bins[i];
    return sum / Math.max(1, end - from) / 255;
  }
  return () => {
    node.getByteFrequencyData(bins);
    node.getFloatTimeDomainData(samples);
    let sum = 0;
    for (const v of samples) sum += v * v;
    levels.rms += (Math.sqrt(sum / samples.length) - levels.rms) * 0.18;
    levels.bass += (average(25, 190) - levels.bass) * 0.14;
    levels.mid += (average(190, 1900) - levels.mid) * 0.12;
    levels.high += (average(1900, 9000) - levels.high) * 0.22;
    return levels;
  };
}
export function soundtrack(audio: () => AudioContext, silent: boolean) {
  disposePrevious?.();
  const duration = story.bars * BAR,
    wall = performance.now();
  const wallTime = () => Math.max(0, (performance.now() - wall) / 1000);
  let ctx: AudioContext | undefined,
    volume: GainNode | undefined,
    analyser: AnalyserNode | undefined;
  let read: ReturnType<typeof meter> | undefined, pending: Promise<boolean> | undefined;
  let stop = () => {},
    start = 0,
    ended = false,
    muted = silent,
    last = 0,
    timer = 0;
  let buffer: AudioBuffer | undefined;
  const time = () =>
    (last = Math.max(
      last,
      ctx?.state === 'running' && !muted ? ctx.currentTime - start : wallTime()
    ));
  function fade(value: number, duration: number) {
    if (!volume || !ctx) return;
    const t = ctx.currentTime;
    volume.gain.cancelScheduledValues(t);
    volume.gain.setValueAtTime(volume.gain.value, t);
    volume.gain.linearRampToValueAtTime(value, t + duration);
  }
  function schedule(ac: AudioContext, gain: GainNode) {
    stop();
    const elapsed = Math.max(last, wallTime());
    start = ac.currentTime - elapsed;
    if (buffer && config.track) {
      const source = ac.createBufferSource();
      source.buffer = buffer;
      source.connect(gain);
      source.start(0, elapsed + config.track.offset);
      stop = () => {
        source.stop();
        source.disconnect();
      };
    } else
      stop = play(
        ac,
        start,
        composeEvents().filter((e) => e.t + e.dur > elapsed && e.t < duration),
        gain
      );
  }
  function resync() {
    if (!ctx || ctx.state !== 'running' || ended || !volume) return;
    if (Math.abs(wallTime() - (ctx.currentTime - start)) > 0.18) schedule(ctx, volume);
  }
  async function connect() {
    try {
      const ac = ctx ?? audio();
      await ac.resume();
      if (ended || ac.state !== 'running') return false;
      if (volume) {
        resync();
        fade(muted ? 0 : 0.68, 0.25);
        return !muted;
      }
      if (config.track) {
        try {
          const resp = await fetch(config.track.url, { signal: AbortSignal.timeout(3500) });
          if (resp.ok) buffer = await ac.decodeAudioData(await resp.arrayBuffer());
        } catch {
          /* Keep the original synthesized score. */
        }
      }
      if (ended || wallTime() >= duration) return false;
      const gain = ac.createGain();
      gain.gain.value = 0;
      analyser = ac.createAnalyser();
      read = meter(analyser);
      schedule(ac, gain);
      ctx = ac;
      volume = gain;
      gain.connect(ac.destination);
      gain.connect(analyser);
      ac.addEventListener('statechange', resync);
      document.addEventListener('visibilitychange', resync);
      fade(muted ? 0 : 0.68, 2);
      return !muted;
    } catch {
      return false;
    }
  }
  function enable() {
    if (ended) return Promise.resolve(false);
    muted = false;
    return (pending ??= connect().finally(() => {
      pending = undefined;
    }));
  }
  function clear() {
    ended = true;
    clearTimeout(timer);
    ctx?.removeEventListener('statechange', resync);
    document.removeEventListener('visibilitychange', resync);
    stop();
    analyser?.disconnect();
    volume?.disconnect();
    if (disposePrevious === clear) disposePrevious = undefined;
  }
  disposePrevious = clear;
  return {
    time,
    duration,
    enable,
    ready: silent ? Promise.resolve(false) : enable(),
    levels: () => (!muted && !ended && ctx?.state === 'running' ? read?.() : undefined),
    mute() {
      muted = true;
      fade(0, 0.18);
    },
    finish(skip: boolean) {
      if (ended) return;
      ended = true;
      if (!volume || ctx?.state !== 'running') return clear();
      if (skip || config.track || story.bars < 14) fade(0, skip ? 0.55 : 1.6);
      timer = window.setTimeout(clear, skip ? 600 : 5100);
    },
  };
}
export type Score = ReturnType<typeof soundtrack>;
