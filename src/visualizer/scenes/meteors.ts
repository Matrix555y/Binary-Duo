import { Scene } from './base';
import { halo, random, planet } from './art';
export class Meteors extends Scene {
  id = 'meteors';
  title = 'Метеорный дождь';
  draw() {
    const { w, h, t, u, a } = this,
      { c, accent, sprites } = this.ctx;
    halo(c, 0, h * 0.36, w * 0.68, accent + '99');
    planet(c, sprites, 0, w * 0.22, -h * 0.19, u * 0.087);
    for (let i = 0; i < 50; i++) {
      const p = (random(i) + t * (0.13 + 0.09 * random(i + 8))) % 1;
      const x = w * (random(250 + i) * 1.6 - 0.55 - p * 0.6),
        y = h * (p - 0.58),
        d = u * 0.18 * (0.6 + a.treble);
      const g = c.createLinearGradient(x, y, x + d, y - d);
      g.addColorStop(0, '#e1faff');
      g.addColorStop(1, '#58bdff00');
      c.globalAlpha = Math.min(1, a.treble * 2 + 0.1) * Math.sin(p * Math.PI);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(x + d, y - d);
      c.strokeStyle = g;
      c.lineWidth = i % 3 ? 0.8 : 2;
      c.stroke();
    }
    c.globalAlpha = 1;
    for (let j = 0; j < 3; j++) {
      c.beginPath();
      c.moveTo(-w / 2, h / 2);
      for (let i = 0; i <= 320; i++)
        c.lineTo(
          w * (i / 320 - 0.5),
          h *
            (0.27 +
              j * 0.055 +
              0.046 * Math.sin(i * 0.05 + j) +
              0.024 * Math.sin(i * 0.17) +
              random(i + j) * 0.024)
        );
      c.lineTo(w / 2, h / 2);
      c.fillStyle = ['#251940', '#120e28', '#060716'][j];
      c.fill();
    }
  }
}
