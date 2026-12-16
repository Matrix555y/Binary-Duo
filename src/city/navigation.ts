import { distance, type Point, type Route } from './routing.mjs';

export interface Fix {
  point: Point;
  accuracy: number;
  heading: number | null;
  time: number;
}

export function course(from: Point, to: Point) {
  return (
    (Math.atan2((to[0] - from[0]) * Math.cos((from[1] * Math.PI) / 180), to[1] - from[1]) * 180) /
    Math.PI
  );
}

// Project on the whole segment, including long straight stretches between junctions.
export function indexPath(route: Route) {
  const points = route.geometry.coordinates;
  const metres = [0];
  for (let i = 1; i < points.length; i++)
    metres.push(metres[i - 1] + distance(points[i - 1], points[i]));
  const total = metres[metres.length - 1];
  const turns = route.steps.map((s) => ({ ...s, at: metres[s.wayPointIndex] }));
  const secondsAfter = new Array<number>(turns.length);
  let seconds = 0;
  for (let i = turns.length - 1; i >= 0; i--) {
    secondsAfter[i] = seconds;
    seconds += turns[i].durationS;
  }
  return function locate(point: Point, previous = 0) {
    const k = Math.cos((point[1] * Math.PI) / 180);
    let offset = Infinity,
      score = Infinity,
      along = 0;
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const x = (b[0] - a[0]) * k,
        y = b[1] - a[1];
      const t = Math.max(
        0,
        Math.min(1, ((point[0] - a[0]) * k * x + (point[1] - a[1]) * y) / (x * x + y * y || 1))
      );
      const gap = 111195 * Math.hypot((a[0] - point[0]) * k + x * t, a[1] - point[1] + y * t);
      const m = metres[i - 1] + (metres[i] - metres[i - 1]) * t;
      // At a crossing prefer the current leg to a distant return leg.
      const cost = gap + Math.min(12, Math.abs(m - previous) * 0.035);
      if (cost < score) {
        score = cost;
        offset = gap;
        along = m;
      }
    }
    const fraction = total ? along / total : 0;
    const next = turns.findIndex((s) => s.at > along + 2);
    const turn = turns[next];
    const current = next < 0 ? turns.length - 1 : next - 1;
    const step = turns[current];
    const end = turn?.at ?? total;
    const left = Math.max(0, end - along);
    const remainingS =
      step && seconds > 0
        ? secondsAfter[current] + step.durationS * Math.min(1, left / Math.max(1, end - step.at))
        : route.durationS * (1 - fraction);
    return {
      along,
      offset,
      fraction,
      remainingM: route.distanceM * (1 - fraction),
      remainingS,
      nextM: left,
      instruction: turn?.text || 'До конца маршрута',
    };
  };
}
export type Progress = ReturnType<ReturnType<typeof indexPath>>;

export function deviationTracker() {
  let outsideSince: number | undefined;
  let retryAfter = 0;
  const check = (fix: Fix, offset: number) => {
    const outside = offset > Math.max(35, fix.accuracy * 1.6);
    if (!outside) outsideSince = undefined;
    else outsideSince ??= fix.time;
    const reroute =
      outsideSince !== undefined && fix.time - outsideSince >= 3000 && fix.time >= retryAfter;
    if (reroute) retryAfter = fix.time + 25000;
    return { outside, reroute };
  };
  check.reset = () => {
    outsideSince = undefined;
  };
  return check;
}
