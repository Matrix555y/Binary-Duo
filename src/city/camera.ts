import { distance, type Point } from './routing.mjs';

// Parameterise the path once by accumulated metres. No frame-to-frame state.
export function flight(points: Point[]) {
  const lengths = [0];
  for (let i = 1; i < points.length; i++)
    lengths.push(lengths[i - 1] + distance(points[i - 1], points[i]));
  const total = lengths[lengths.length - 1];
  function sample(m: number): Point {
    if (m <= 0) return points[0];
    if (m >= total) return points[points.length - 1];
    let lo = 0,
      hi = points.length - 1;
    while (hi - lo > 1) {
      const mid = (lo + hi) >> 1;
      if (lengths[mid] < m) lo = mid;
      else hi = mid;
    }
    const t = (m - lengths[lo]) / (lengths[hi] - lengths[lo]);
    return [
      points[lo][0] + t * (points[hi][0] - points[lo][0]),
      points[lo][1] + t * (points[hi][1] - points[lo][1]),
    ];
  }
  const duration = Math.max(25000, Math.min(40000, total * 12));
  // Unwrap headings once and smooth a time-independent window on both sides of each turn.
  const headings: number[] = [];
  const n = 360;
  const span = Math.min(total * 0.18, Math.max(28, total * 0.018));
  for (let i = 0; i <= n; i++) {
    const m = (i * total) / n;
    const a = sample(m - span * 0.6),
      b = sample(m + span);
    const raw =
      (Math.atan2((b[0] - a[0]) * Math.cos((a[1] * Math.PI) / 180), b[1] - a[1]) * 180) / Math.PI;
    headings.push(raw + 360 * Math.round(((headings[i - 1] ?? raw) - raw) / 360));
  }
  const smoothed = headings.map((_, i) => {
    let sum = 0,
      weight = 0;
    for (let j = Math.max(i - 12, 0); j <= Math.min(i + 12, n); j++) {
      const w = 13 - Math.abs(j - i);
      sum += w * headings[j];
      weight += w;
    }
    return sum / weight;
  });
  function pose(ms: number) {
    const t = Math.max(0, Math.min(ms / duration, 1));
    const m = total * (t - Math.sin(t * 2 * Math.PI) * 0.11);
    const center = sample(m);
    const h = total ? Math.min(n, (m * n) / total) : 0;
    const i = Math.min(n - 1, Math.floor(h));
    const bearing = smoothed[i] + (smoothed[i + 1] - smoothed[i]) * (h - i);
    return { center, bearing, pitch: 58, zoom: 15.65 };
  }
  return { duration, pose };
}
