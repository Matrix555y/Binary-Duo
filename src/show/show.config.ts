export const config: { track?: { url: string; bpm: number; offset: number } } = {};
export const BPM = config.track?.bpm ?? 72,
  BEAT = 60 / BPM,
  BAR = BEAT * 4,
  BARS = 14;
export const arrivals = [4, 8, 12] as const;
export type AudioFeatures = { beat: number; beatPhase: number; bpm: number };
export const bus = new EventTarget();
export function ticks(previous: number, t: number) {
  const phase = t / BEAT,
    index = Math.floor(phase);
  for (let i = previous + 1; i <= index; i++) {
    if (i % 4 === 0) bus.dispatchEvent(new CustomEvent('onBar', { detail: i / 4 }));
    bus.dispatchEvent(new CustomEvent('onBeat', { detail: i }));
  }
  const features: AudioFeatures = {
    beat: Math.exp(-(phase - index) * 5),
    beatPhase: phase - index,
    bpm: BPM,
  };
  bus.dispatchEvent(new CustomEvent('AudioFeatures', { detail: features }));
  return index;
}
