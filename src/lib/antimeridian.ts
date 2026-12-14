/** TopoJSON joins some coastlines across ±180°. Keep adjacent points in the
 * same world copy until MapLibre clips the ring into its geographic tiles. */
export function unwrapRing(ring: number[][]): number[][] {
  if (!ring.some(([lon], i) => i > 0 && Math.abs(lon - ring[i - 1][0]) > 180)) return ring;
  const points = [ring[0]];
  for (const [lon, lat] of ring.slice(1)) {
    const previous = points[points.length - 1][0];
    points.push([lon + 360 * Math.round((previous - lon) / 360), lat]);
  }
  const first = points[0],
    last = points[points.length - 1];
  if (Math.abs(last[0] - first[0]) > 180) {
    const pole = first[1] < 0 ? -90 : 90;
    points.push([last[0], pole], [first[0], pole], first);
  }
  return points;
}
