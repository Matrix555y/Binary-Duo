export function lengthLabel(m: number) {
  return m < 1000
    ? Math.round(m) + ' м'
    : (m / 1000).toLocaleString('ru', { maximumFractionDigits: 2 }) + ' км';
}
export function timeLabel(seconds: number) {
  if (seconds < 60) return '< 1 мин';
  const m = Math.round(seconds / 60);
  return m < 60 ? m + ' мин' : Math.floor(m / 60) + ' ч ' + (m % 60) + ' мин';
}
