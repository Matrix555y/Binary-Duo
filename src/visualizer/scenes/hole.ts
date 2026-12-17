import { Scene } from './base';
import { effect } from './shader';
import { dot, orbit, random, tau, line, halo } from './art';
export class Hole extends Scene {
  id = 'hole';
  title = 'Чёрная дыра';
  attempted = false;
  fx?: ReturnType<typeof effect>;
  dispose() {
    this.fx?.dispose();
  }
  draw() {
    const { w, h, t, a, u, motion } = this,
      { c, low, accent, calm } = this.ctx;
    if (!this.attempted) {
      this.attempted = true;
      this.fx = effect(this.ctx, false);
    }
    this.fx?.paint(w, h, t, a.bass, a.mid, a.treble);
    c.rotate(0.23 + 0.03 * a.bass);
    const r = u * (0.164 - 0.014 * a.bass);
    halo(c, 0, 0, r * 1.95, '#ff815a88');
    if (!calm)
      for (let i = 0; i < 80; i++) {
        c.globalAlpha = 0.35 * a.beat;
        line(
          c,
          0,
          0,
          (random(i) - 0.5) * u * 0.13,
          (i % 2 ? 1 : -1) * u * (0.24 + 0.32 * random(i + 60)),
          accent
        );
      }
    c.globalAlpha = 1;
    for (let i = 0; i < 64; i++) {
      const d = r * (1.12 + i * 0.044);
      orbit(c, d, 0.235, '#ff915f55', 0.3 + a.spectrum[i] * 1.7);
      orbit(c, d, 0.235, accent + 'cc', 1, i * 0.45 + motion, i * 0.45 + motion + 0.3);
    }
    for (let i = 0; i < (low ? 900 : 2600); i++) {
      const k = random(i),
        p = random(i + 51) * tau + motion / (0.3 + k),
        d = r * (1.15 + 2.6 * k);
      c.fillStyle = i % 3 ? '#ffc68a' : '#ffe6fa';
      c.fillRect(
        d * Math.cos(p),
        d * 0.235 * Math.sin(p) + u * 0.018 * (random(i + 90) - 0.5),
        1.4,
        1
      );
    }
    for (let i = 0; i < 18; i++) orbit(c, r * (1 + i * 0.012), 1, '#ffad6644', 2);
    dot(c, 0, 0, r, '#010008');
    orbit(c, r, 1, '#ffebc1', 2);
    for (let i = 0; i < 24; i++) {
      orbit(c, r * (1.07 + i * 0.068), 0.22, i % 3 ? '#ff8b5066' : '#ffce94ac', 1.4, 0, Math.PI);
      orbit(
        c,
        r * (1.07 + i * 0.068),
        0.22,
        '#fff2e2bd',
        1.1,
        0.2 + i * 0.097,
        0.28 + i * 0.097 + a.spectrum[i] * 0.32
      );
    }
  }
}
