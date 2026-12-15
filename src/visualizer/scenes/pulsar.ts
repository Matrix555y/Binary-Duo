import { Scene } from './base';
import { tau, orbit, halo, dot } from './art';
export class Pulsar extends Scene {
  id = 'pulsar';
  title = 'Пульсар';
  angle = 0;
  draw() {
    const { c, accent } = this.ctx,
      { u, a, dt } = this;
    this.angle += (((dt * (a.bpm ?? 112)) / 60) * tau) / 8;
    c.rotate(this.angle + 0.045 * Math.sin(a.beatPhase * tau));
    for (let i = 0; i < 2; i++) {
      const g = c.createLinearGradient(0, 0, u * 0.68, 0);
      g.addColorStop(0, '#defaff');
      g.addColorStop(0.24, accent + 'bd');
      g.addColorStop(1, accent + '00');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(0, 0);
      c.lineTo(u * 0.68, u * 0.084);
      c.lineTo(u * 0.68, -u * 0.084);
      c.fill();
      c.rotate(Math.PI);
    }
    for (let i = 0; i < 5; i++) {
      const phase = (i + (this.ctx.calm ? this.t % 1 : a.beatPhase)) / 5;
      c.globalAlpha = 0.65 * (1 - phase);
      orbit(c, u * (0.08 + phase * 0.49), 1, accent, 1.7);
    }
    c.globalAlpha = 1;
    halo(c, 0, 0, u * 0.28, '#549fff');
    halo(c, 0, 0, u * 0.13, '#bdfaff');
    dot(c, 0, 0, u * (0.046 + 0.015 * a.bass), '#efffff');
  }
}
