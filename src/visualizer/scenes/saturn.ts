import { Scene } from './base';
import { planet, random, tau, halo } from './art';
export class Saturn extends Scene {
  id = 'saturn';
  title = 'Кольца Сатурна';
  draw() {
    const { c, sprites, low, accent } = this.ctx,
      { u, a, motion } = this;
    c.rotate(-0.39);
    halo(c, 0, 0, u * 0.56, '#ffa76855');
    for (let j = 0; j < 2; j++) {
      if (j) planet(c, sprites, 4, 0, 0, u * 0.202);
      for (let i = 0; i < (low ? 3500 : 8500); i++) {
        const k = random(i),
          p = random(i + 900) * tau + motion * (0.32 - 0.22 * k);
        if (Math.sin(p) > 0 !== !!j) continue;
        const f = a.spectrum[Math.floor(64 * k)];
        const d =
          u *
          (0.255 +
            k * 0.395 +
            0.015 * Math.sin(p * 8 + motion) * Math.cos(k * 26) * f +
            (k > 0.63 ? 0.037 : 0));
        const y = d * Math.sin(p) * 0.29 + u * 0.026 * (random(i + 300) - 0.5) * (1 + a.beat);
        c.fillStyle = i % 3 ? '#ffe3bdba' : accent;
        c.fillRect(d * Math.cos(p), y, 0.7 + f * 2, 1.25);
      }
    }
  }
}
