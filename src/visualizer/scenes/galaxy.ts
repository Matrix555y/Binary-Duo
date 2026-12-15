import { Scene } from './base';
import { tau, random, halo, dot } from './art';
export class Galaxy extends Scene {
  id = 'galaxy';
  title = 'Виниловая галактика';
  draw() {
    const { c, low, accent } = this.ctx,
      { motion, u, a } = this;
    c.rotate(-0.43);
    c.scale(1, 0.68);
    halo(c, 0, 0, u * 0.68, '#803fff55');
    for (let j = 0; j < 30; j++) {
      c.beginPath();
      for (let i = 0; i <= 256; i++) {
        const p = (i * tau) / 256,
          d = u * (0.12 + j * 0.017 + 0.009 * a.waveform[i % 256]);
        c.lineTo(Math.cos(p) * d, Math.sin(p) * d);
      }
      c.strokeStyle = accent + '40';
      c.stroke();
    }
    for (let i = 0; i < (low ? 3800 : 11000); i++) {
      const k = random(i),
        p = motion * 0.26 + k * 6 + ((i % 3) * tau) / 3 + (random(i + 30) - 0.5) * 0.81;
      const d = (k * 0.61 + 0.057 + 0.013 * a.beat + (random(i + 232) - 0.5) * 0.051) * u;
      const size = random(i + 200) ** 3 * 2.5 + 0.64;
      c.fillStyle = i % 3 ? accent + 'db' : '#ffd2b8dc';
      c.fillRect(Math.cos(p) * d, Math.sin(p) * d, size, size);
    }
    halo(c, 0, 0, u * 0.23, '#ffb289');
    halo(c, 0, 0, u * 0.11, '#ffead2');
    dot(c, 0, 0, u * 0.023, '#160d31');
  }
}
