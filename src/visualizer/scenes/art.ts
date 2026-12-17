export type Pen = CanvasRenderingContext2D;
export const tau = Math.PI * 2;
export const random = (i: number) => {
  const n = Math.sin(i * 173.37 + 5) * 39721;
  return n - Math.floor(n);
};
export function surface(w: number, h = w) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  return c.getContext('2d')!;
}
export function dot(c: Pen, x: number, y: number, r: number, color: string) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = color;
  c.fill();
}
export function halo(c: Pen, x: number, y: number, r: number, color: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + '00');
  c.fillStyle = g;
  c.fillRect(x - r, y - r, 2 * r, 2 * r);
}
export function line(c: Pen, x: number, y: number, X: number, Y: number, color: string, width = 1) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(X, Y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
export function orbit(
  c: Pen,
  r: number,
  tilt: number,
  color: string,
  width = 1,
  start = 0,
  end = tau
) {
  c.beginPath();
  c.ellipse(0, 0, r, r * tilt, 0, start, end);
  c.lineWidth = width;
  c.strokeStyle = color;
  c.stroke();
}
const field = Float32Array.from({ length: 65536 }, (_, i) => random(i));
const mix = (a: number, b: number, k: number) => a + (b - a) * k;
function noise(x: number, y: number) {
  const i = Math.floor(x),
    j = Math.floor(y),
    k = (i + 256 * j) & 65535;
  x -= i;
  y -= j;
  x *= x * (3 - 2 * x);
  y *= y * (3 - 2 * y);
  return mix(
    mix(field[k], field[(k + 1) & 65535], x),
    mix(field[(k + 256) & 65535], field[(k + 257) & 65535], x),
    y
  );
}
function cloud(x: number, y: number) {
  let n = 0;
  for (let a = 0.52; a > 0.009; a *= 0.53) {
    n += noise(x, y) * a;
    const old = x;
    x = x * 1.76 + y * 1.23;
    y = y * 1.76 - old * 1.23;
  }
  return n;
}
export function sky() {
  const c = surface(960, 640),
    im = c.createImageData(960, 640);
  for (let y = 0; y < 640; y++)
    for (let x = 0; x < 960; x++) {
      const k = (y * 960 + x) * 4,
        u = x / 170,
        v = y / 150;
      const n = cloud(u, v),
        m = cloud(u * 2 + n * 2, v * 2 + n);
      const d = Math.sin(v * 2.7 + u * 1.3 + n * 5);
      const f = Math.pow(Math.max(0, (m - 0.25) * 1.6), 3) * (18 + 120 * d * d);
      im.data[k] = 4 + f * (0.36 + n);
      im.data[k + 1] = 5 + f * 0.35;
      im.data[k + 2] = 17 + f * (1.9 - n) + n * 7;
      im.data[k + 3] = 255;
    }
  c.putImageData(im, 0, 0);
  for (let i = 0; i < 6500; i++) {
    const x = random(i) * 960,
      y = random(i + 7000) * 640,
      r = random(i + 19000) ** 6;
    if (r > 0.97) halo(c, x, y, 5, '#90adff70');
    dot(c, x, y, 0.15 + 0.62 * r, i % 5 ? '#dde6ffac' : '#ffa687bb');
  }
  return c.canvas;
}
const colors = [
  '#bcaba4',
  '#ffbf80',
  '#529bea',
  '#ff7550',
  '#ffbe95',
  '#ffe1a3',
  '#63dbd6',
  '#668fff',
  '#ff8420',
  '#827781',
];
export function marble(id: number) {
  const size = id === 8 ? 320 : id === 9 ? 80 : 192;
  const c = surface(size),
    im = c.createImageData(size, size),
    base = colors[id];
  for (let j = 0; j < size; j++)
    for (let i = 0; i < size; i++) {
      const k = (j * size + i) * 4,
        x = (i * 2) / size - 1,
        y = (j * 2) / size - 1,
        r = Math.hypot(x, y);
      if (r > 1) continue;
      const z = Math.sqrt(1 - r * r),
        u = Math.atan2(x, z),
        v = Math.asin(y);
      const n = cloud(u * 5 + id, v * 5 + id);
      if (id === 9 && r > 0.68 + 0.36 * noise(x * 3, y * 3)) continue;
      const band = noise(v * 24 + n * 1.8, id) + 0.3 * Math.sin(v * 115 + n * 7);
      const striped = id === 4 || id === 5 || id === 6;
      const light = Math.max(0, -x * 0.86 - y * 0.35 + z * 0.13);
      const shade =
        0.09 +
        Math.pow(light, 0.65) * (0.34 + (striped ? 0.53 * band + 0.31 : n * 1.24)) +
        (1 - z) ** 4 * 0.55;
      for (let ch = 0; ch < 3; ch++) {
        let b = parseInt(base.slice(1 + ch * 2, 3 + ch * 2), 16);
        if (id === 2 && n > 0.58) b = [88, 163, 120][ch];
        if (id === 2 && noise(u * 8, v * 18 + n * 4) > 0.77) b = 249;
        if (id === 9) b *= 0.52 + 0.95 * noise(x * 15, y * 15);
        if (id === 8) b = [255, 22, 3][ch] + (n - 0.4) * [350, 650, 210][ch] + (1 - z) ** 3 * 160;
        im.data[k + ch] = id === 8 ? b : b * shade + [4, 3, 14][ch];
      }
      im.data[k + 3] = 255;
    }
  c.putImageData(im, 0, 0);
  return c.canvas;
}
export function planet(
  c: Pen,
  sprites: HTMLCanvasElement[],
  id: number,
  x: number,
  y: number,
  r: number,
  glow = 0.3
) {
  c.save();
  c.translate(x, y);
  if (x < 0 && id !== 8) c.scale(-1, 1);
  if (glow > 0)
    halo(
      c,
      0,
      0,
      r * 1.7,
      colors[id] +
        Math.round(glow * 140)
          .toString(16)
          .padStart(2, '0')
    );
  c.rotate(-0.25);
  if (id === 5) for (let k = 1.28; k < 2; k += 0.044) orbit(c, k * r, 0.21, '#ffdea999', r * 0.032);
  c.drawImage(sprites[id], -r, -r, r * 2, r * 2);
  if (id === 5)
    for (let k = 1.28; k < 2; k += 0.044) orbit(c, k * r, 0.21, '#ffe7c0cc', r * 0.032, 0, Math.PI);
  c.restore();
}
