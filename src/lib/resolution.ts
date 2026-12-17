// Bound the drawing buffer by area so high-DPI phones can use their
// native pixels without allocating tablet-sized buffers on a large display.
export function renderRatio(width: number, height: number, dpr: number, low: boolean) {
  const budget = low ? 1150000 : 3600000;
  const target = Math.min(
    dpr || 1,
    low ? 1.75 : 3,
    Math.sqrt(budget / Math.max(1, width * height))
  );
  return Math.max(1, Math.floor(target * 8) / 8);
}
