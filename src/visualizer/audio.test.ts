import { describe, it, expect, vi, afterEach } from 'vitest';
import { Analysis } from './audio';
import { watchIdle } from './idle';
describe('Анализатор', () => {
  it('синус 1500 Гц попадает в логарифмическую полосу', () => {
    const a = new Analysis(),
      bins = new Uint8Array(1024);
    const x = Float32Array.from({ length: 2048 }, (_, i) =>
      Math.sin((2 * Math.PI * 1500 * i) / 48000)
    );
    for (let i = 0; i < bins.length; i++) {
      let sum = 0;
      for (let j = 0; j < x.length; j++) sum += x[j] * Math.sin((i * j * Math.PI) / 1024);
      bins[i] = Math.round((Math.abs(sum) * 255) / 1024);
    }
    a.update(0.02, bins, 48000);
    expect(a.spectrum[Math.floor((64 * Math.log(1500 / 20)) / Math.log(1000))]).toBe(1);
    expect(a.mid).toBeGreaterThan(a.bass + a.treble);
  });
  it('120 ударов в минуту', () => {
    const a = new Analysis(),
      bins = new Uint8Array(1024);
    let hits = 0;
    for (let i = 0; i < 400; i++) {
      bins[3] = i % 25 ? 0 : 255;
      if (a.update(0.02, bins, 48000).beat === 1) hits++;
    }
    expect(hits).toBe(16);
    expect(a.bpm).toBeCloseTo(120, -1);
  });
  it('тишина без ударов, через 2 секунды имитация', () => {
    const a = new Analysis(),
      bins = new Uint8Array(1024);
    for (let i = 0; i < 99; i++) expect(a.update(0.02, bins, 48000).beat).toBe(0);
    expect(a.live).toBe(true);
    expect(a.update(0.04, bins, 48000).live).toBe(false);
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});
it('таймер учитывает ввод, диалог и видимость', () => {
  vi.useFakeTimers();
  const doc = Object.assign(new EventTarget(), {
    hidden: false,
    querySelector: (): boolean => false,
  });
  vi.stubGlobal('document', doc);
  vi.stubGlobal('window', globalThis);
  const open = vi.fn(),
    stop = watchIdle(open, () => false);
  vi.advanceTimersByTime(9999);
  doc.dispatchEvent(new Event('pointermove'));
  vi.advanceTimersByTime(9999);
  expect(open).not.toHaveBeenCalled();
  doc.hidden = true;
  vi.advanceTimersByTime(10000);
  doc.hidden = false;
  doc.querySelector = () => true;
  vi.advanceTimersByTime(10000);
  expect(open).not.toHaveBeenCalled();
  doc.querySelector = () => false;
  vi.advanceTimersByTime(1);
  expect(open).toHaveBeenCalledTimes(1);
  stop();
});

it.each([75, 96, 112, 128, 150, 174])('отслеживает %i BPM при неровных кадрах', (bpm) => {
  const a = new Analysis(),
    bins = new Uint8Array(1024);
  let time = 0,
    next = 0;
  for (let i = 0; time < 9; i++) {
    const dt = [0.016, 0.015, 0.02, 0.013, 0.017][i % 5];
    time += dt;
    bins[4] = time >= next ? 235 : 21;
    if (time >= next) next += 60 / bpm;
    a.update(dt, bins, 48000);
  }
  expect(Math.abs(a.bpm! - bpm)).toBeLessThanOrEqual(2);
});

it('сохраняет пульс при акценте на каждом втором ударе', () => {
  const a = new Analysis(),
    bins = new Uint8Array(1024);
  for (let i = 0; i < 800; i++) {
    bins[4] = i % (i < 250 ? 25 : 50) === 0 ? 245 : 15;
    a.update(0.02, bins, 48000);
  }
  expect(a.bpm).toBe(120);
});

it.each([44100, 48000, 96000])('границы частот и затухание при %i Гц', (rate) => {
  for (const [hz, key] of [
    [100, 'bass'],
    [880, 'mid'],
    [4200, 'treble'],
  ] as const) {
    const analysis = new Analysis();
    const bins = new Uint8Array(2048);
    bins[Math.round((hz * 4096) / rate)] = 255;
    analysis.update(0.1, bins, rate);
    const level = analysis[key];
    expect(level).toBeGreaterThan(0);
    for (const other of ['bass', 'mid', 'treble'] as const)
      if (other !== key) expect(analysis[other]).toBe(0);
    analysis.update(0.2, null, rate);
    expect(analysis[key]).toBeLessThan(level);
  }
});
