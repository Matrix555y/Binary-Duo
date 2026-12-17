import { test, expect } from 'vitest';
import { cue, cameraBar, ranking, guests, styles } from './timeline';
import { arrivals } from './show.config';
import { meter } from './player';

test('монтаж сохраняет музыкальные прибытия и сокращается для малой базы', () => {
  expect(arrivals.map((bar) => cue(bar).scene)).toEqual(['west', 'east', 'tour']);
  for (const bars of [4, 8, 14]) {
    const scenes = new Set<string>();
    for (let bar = 0; bar < bars; bar += 0.125) {
      const current = cue(bar, bars);
      scenes.add(current.scene);
      expect(current.start).toBeLessThanOrEqual(bar);
      expect(current.end).toBeGreaterThan(bar);
      expect(Number.isFinite(cameraBar(bar, current.scene, true))).toBe(true);
    }
    expect([...scenes].slice(0, 1)).toEqual(['studio']);
    expect(scenes.has('west')).toBe(true);
    expect([...scenes].at(-1)).toBe('final');
  }
  expect(cue(10.2).genre).toBe(styles[0]);
  expect(cue(11.9).genre).toBe(styles[1]);
  expect([...guests, ...ranking.flatMap((row) => row.bands)].every((b) => b.verified)).toBe(true);
});

test('анализатор разделяет бас, середину и высокие частоты с учётом частоты дискретизации', () => {
  for (const sampleRate of [44100, 48000, 96000]) {
    for (const [band, hz] of [
      ['bass', 110],
      ['mid', 880],
      ['high', 4600],
    ] as const) {
      const read = meter({
        context: { sampleRate },
        frequencyBinCount: 1024,
        getByteFrequencyData(data: Uint8Array) {
          data[Math.round((hz * 2048) / sampleRate)] = 255;
        },
        getFloatTimeDomainData(data: Float32Array) {
          data.fill(0.25);
        },
      } as unknown as AnalyserNode);
      const first = { ...read() };
      expect(first[band]).toBeGreaterThan(0);
      expect(first.bass + first.mid + first.high).toBe(first[band]);
      expect(read().rms).toBeGreaterThan(first.rms);
    }
  }
});
