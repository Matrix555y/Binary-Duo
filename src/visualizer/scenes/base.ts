import type { AudioFeatures } from '../audio';
import { random, type Pen } from './art';
export interface SceneContext {
  c: Pen;
  sky: HTMLCanvasElement;
  sprites: HTMLCanvasElement[];
  accent: string;
  low: boolean;
  calm: boolean;
}
export abstract class Scene {
  abstract id: string;
  abstract title: string;
  ctx!: SceneContext;
  w = 0;
  h = 0;
  u = 0;
  t = 0;
  dt = 0;
  motion = 0;
  hit = false;
  drop = false;
  a!: AudioFeatures;
  private previous = 0;
  private pulse = 0;
  private levels = [0, 0, 0];
  private last = -1;
  init(ctx: SceneContext) {
    this.ctx = ctx;
  }
  resize(w: number, h: number) {
    this.w = w;
    this.h = h;
    this.u = Math.min(w, h);
  }
  update(dt: number, a: AudioFeatures) {
    this.dt = dt * (this.ctx.calm ? 0.22 : 1);
    this.t += this.dt;
    this.motion += this.dt * (0.55 + a.energy);
    this.hit = !this.ctx.calm && a.beat > 0.92 && this.t - this.last > 0.34;
    if (this.hit) this.last = this.t;
    this.drop = this.hit && a.energy > this.previous + 0.16;
    this.previous += (a.energy - this.previous) * Math.min(1, dt * 2);
    this.pulse = this.hit ? 1 : this.pulse * Math.exp(-dt * 7);
    const k = 1 - Math.exp(-dt * (this.ctx.calm ? 2 : 22));
    for (const [i, v] of [a.bass, a.mid, a.treble].entries())
      this.levels[i] += (v - this.levels[i]) * k;
    const [bass, mid, treble] = this.levels;
    this.a = {
      bass,
      mid,
      treble,
      energy: a.energy,
      beat: this.pulse,
      bpm: a.bpm,
      beatPhase: a.beatPhase,
      spectrum: a.spectrum,
      waveform: a.waveform,
      live: a.live,
    };
  }
  render() {
    const { c, sky, low, calm } = this.ctx;
    const { w, h, t, a } = this;
    c.save();
    const sw = Math.max(w, h * 1.5) * 1.12;
    c.drawImage(
      sky,
      (w - sw) / 2 + w * 0.04 * Math.sin(t * 0.05),
      (h - sw / 1.5) / 2,
      sw,
      sw / 1.5
    );
    c.globalAlpha = 0.35 + (calm ? 0 : a.treble * 0.48);
    c.fillStyle = '#fffbec';
    for (let i = 0; i < (low ? 160 : 450); i++) {
      const x = (random(i) * w + t * (1 + (i % 4))) % w,
        y = random(i + 1000) * h;
      const r = 0.9 + 0.65 * Math.sin(i + t * 2);
      c.fillRect(x, y, r, r);
    }
    c.globalAlpha = 1;
    c.translate(w * 0.5, h * 0.5);
    this.draw();
    c.restore();
  }
  abstract draw(): void;
  dispose() {}
}
