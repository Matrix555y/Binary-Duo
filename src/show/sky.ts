import { lightweight } from '../lib/device';

// Generate a wispy star field once per viewport, behind the actual map.
export function stars(canvas: HTMLCanvasElement) {
  const g = canvas.getContext('2d');
  if (!g) return;
  const scale = Math.min(
    1,
    (lightweight ? 620 : 1060) / Math.max(canvas.clientWidth, canvas.clientHeight)
  );
  const w = (canvas.width = Math.max(1, Math.round(canvas.clientWidth * scale)));
  const h = (canvas.height = Math.max(1, Math.round(canvas.clientHeight * scale)));
  let seed = 4317;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const noise = Float32Array.from({ length: 65536 }, rand);
  function field(x: number, y: number) {
    const i = Math.floor(x),
      j = Math.floor(y),
      a = x - i,
      b = y - j;
    const k = i + j * 256;
    return (
      (1 - b) * ((1 - a) * noise[k & 65535] + a * noise[(k + 1) & 65535]) +
      b * ((1 - a) * noise[(k + 256) & 65535] + a * noise[(k + 257) & 65535])
    );
  }
  const pixels = g.createImageData(w, h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      const u = x / w,
        v = y / h;
      const s = (x / Math.max(w, h)) * 5,
        t = (y / Math.max(w, h)) * 5;
      const f =
        field(s, t) +
        0.45 * field(s * 2, t * 2) +
        0.18 * field(s * 6, t * 6) +
        0.09 * field(s * 19, t * 19) +
        0.05 * field(s * 45, t * 45);
      const band = (v + 0.57 * u + 0.63 * f) % 1;
      const intensity =
        (1 / (1 + 210 * (band - 0.46) ** 2) + 0.16) * f * f * field(s * 2 + 9, t * 2 + 8);
      const idx = (x + y * w) * 4;
      pixels.data[idx] = 2 + intensity * 6;
      pixels.data[idx + 1] = 6 + intensity * (50 + 70 * u);
      pixels.data[idx + 2] = 15 + intensity * 119;
      pixels.data[idx + 3] = 255;
    }
  g.putImageData(pixels, 0, 0);
  for (let i = 0; i < (w * h) / 268; i++) {
    const x = rand() * w,
      y = rand() * h;
    const r = rand() ** 7;
    g.fillStyle = 'rgba(190,227,255,' + (0.15 + 0.65 * r) + ')';
    g.fillRect(x, y, 0.69 + r, 0.69 + r);
    if (r > 0.96) {
      const glow = g.createRadialGradient(x, y, 0, x, y, 10);
      glow.addColorStop(0, '#ebffff');
      glow.addColorStop(0.15, '#47dcff66');
      glow.addColorStop(1, '#227aff00');
      g.fillStyle = glow;
      g.fillRect(x - 10, y - 10, 20, 20);
    }
  }
}
