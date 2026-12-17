import { useEffect, useState } from 'react';
import { getRoute } from './client';
import { course, deviationTracker, indexPath, type Fix, type Progress } from './navigation';
import { distance, validPoint, type Point, type Profile, type Route } from './routing.mjs';

export interface Journey {
  fix?: Fix;
  route?: Route;
  progress?: Progress;
  status: string;
  finished?: boolean;
  retry?: boolean;
  weak?: boolean;
  approach?: Point;
  heading?: number;
}
const starting: Journey = { status: 'Уточняем местоположение…' };

export function useNavigation(end: Point | undefined, mode: Profile) {
  const [journey, update] = useState<Journey>();
  const [session, start] = useState(0);
  useEffect(() => {
    if (!session || !end || mode === 'air') return;
    const goal = end;
    let active = true;
    let watch: number | undefined;
    let request: AbortController | undefined;
    let latest: Fix | undefined;
    let directionFrom: Point | undefined;
    let path: ReturnType<typeof indexPath> | undefined;
    let entrance: { point: Point; gap: number } | undefined;
    const deviation = deviationTracker();
    let along = 0;
    let staleTimer = 0;
    let lossTimer = 0;
    const geo = navigator.geolocation;
    const pause = (status: string) => {
      if (!active) return;
      clearTimeout(staleTimer);
      latest = undefined;
      clearTimeout(lossTimer);
      deviation.reset();
      update((j) => ({ ...j, status, weak: true, progress: undefined }));
    };
    function clear() {
      if (watch !== undefined) geo.clearWatch(watch);
      watch = undefined;
      request?.abort();
      request = undefined;
      clearTimeout(staleTimer);
      clearTimeout(lossTimer);
    }
    function finish(status: string, retry = false) {
      active = false;
      clear();
      update((j) => ({
        ...j,
        finished: true,
        status,
        retry,
        progress: undefined,
        approach: undefined,
      }));
    }
    async function calculate(fix: Fix) {
      const ctrl = new AbortController();
      request = ctrl;
      const rebuilding = !!path;
      update((j) => ({
        ...j,
        progress: undefined,
        approach: undefined,
        status: rebuilding ? 'Перестраиваем маршрут…' : 'Строим путь от вас…',
      }));
      const result = await getRoute([fix.point, goal], mode, true, ctrl.signal);
      if (!active || ctrl.signal.aborted) return;
      request = undefined;
      if (result.source === 'air') {
        if (!rebuilding)
          finish(
            'Нет пути по дорогам. Проверьте соединение или смените способ передвижения.',
            true
          );
        else if (latest)
          update((j) => ({
            ...j,
            status: 'Пока не удалось перестроить путь. Повторим автоматически.',
          }));
        return;
      }
      path = indexPath(result);
      const point = result.geometry.coordinates[0];
      entrance = { point, gap: distance(point, fix.point) };
      along = 0;
      deviation.reset();
      update((j) => ({ ...j, route: result, status: latest ? '' : 'Ждём точный сигнал GPS…' }));
      if (latest) follow(latest);
    }
    function follow(fix: Fix) {
      const toGoal = distance(fix.point, goal);
      if (toGoal <= 20 && fix.accuracy <= 25) {
        finish('Вы у площадки');
        return;
      }
      if (toGoal > 1500000) {
        finish('До площадки больше 1 500 км. Доступна только оценка по воздуху.');
        return;
      }
      if (request) return;
      if (!path) {
        void calculate(fix);
        return;
      }
      const progress = path(fix.point, along);
      // ORS can snap the origin to a road outside a building or park.
      if (entrance) {
        const gap = distance(fix.point, entrance.point);
        if (progress.offset > 20 && gap <= entrance.gap + 25) {
          const approach = entrance.point;
          entrance.gap = Math.min(entrance.gap, gap);
          update((j) => ({
            ...j,
            approach,
            progress: undefined,
            status:
              'До начала маршрута (А) по прямой ' +
              Math.round(gap) +
              ' м. Подсказки появятся у дороги.',
          }));
          return;
        }
        entrance = undefined;
      }
      const { outside, reroute } = deviation(fix, progress.offset);
      if (outside) {
        if (reroute) void calculate(fix);
        else
          update((j) => ({
            ...j,
            status: 'Вы вне маршрута. Уточняем путь…',
            progress: undefined,
            approach: undefined,
          }));
        return;
      }
      along = progress.along;
      if (progress.remainingM < 12 && progress.offset <= 20 && fix.accuracy <= 25) {
        finish('Конец пути по дороге. До площадки по прямой ' + Math.round(toGoal) + ' м.');
        return;
      }
      update((j) => ({ ...j, status: '', progress, approach: undefined }));
    }
    function receive({ coords, timestamp }: GeolocationPosition) {
      if (!active || watch === undefined || document.hidden) return;
      const point: Point = [coords.longitude, coords.latitude];
      if (timestamp <= (latest?.time ?? 0) || Date.now() - timestamp > 15000) return;
      if (!Number.isFinite(coords.accuracy) || coords.accuracy > 50) {
        pause('Слабый сигнал GPS. Ждём точность до 50 м…');
        return;
      }
      if (!validPoint(point)) {
        finish('Место за пределами карты маршрутов. Выберите точку вручную.');
        return;
      }
      const fix: Fix = {
        point,
        accuracy: coords.accuracy,
        heading: coords.heading,
        time: timestamp,
      };
      latest = fix;
      clearTimeout(lossTimer);
      clearTimeout(staleTimer);
      staleTimer = window.setTimeout(() => pause('Сигнал GPS потерян. Ждём обновления…'), 20000);
      directionFrom ??= point;
      const moved = distance(directionFrom, point) > Math.max(7, coords.accuracy);
      const heading =
        fix.heading !== null && Number.isFinite(fix.heading) && (coords.speed ?? 0) > 0.7
          ? fix.heading
          : moved
            ? course(directionFrom, point)
            : undefined;
      if (moved) directionFrom = point;
      update((j) => ({
        ...j,
        status: j?.status ?? '',
        weak: false,
        fix,
        heading: heading ?? j?.heading,
      }));
      follow(fix);
    }
    function listen() {
      if (!active) return;
      if (!geo?.watchPosition) {
        finish(
          'Геолокация недоступна. Откройте сайт по HTTPS и разрешите доступ к местоположению.',
          true
        );
        return;
      }
      if (document.hidden) {
        clear();
        directionFrom = undefined;
        pause('Путь на паузе. Ждём GPS…');
        return;
      }
      if (watch !== undefined) return;
      try {
        watch = geo.watchPosition(
          receive,
          (error) => {
            if (!active || document.hidden) return;
            if (error.code === 1)
              finish('Доступ к геолокации закрыт. Разрешите его в настройках сайта.', true);
            else {
              // Some devices emit POSITION_UNAVAILABLE immediately before a new fix.
              clearTimeout(lossTimer);
              lossTimer = window.setTimeout(
                () => pause('Не удалось определить место. Ждём сигнал GPS…'),
                1200
              );
            }
          },
          { enableHighAccuracy: true, maximumAge: 0, timeout: 15000 }
        );
      } catch {
        finish('Браузер заблокировал геолокацию.', true);
      }
    }
    listen();
    document.addEventListener('visibilitychange', listen);
    return () => {
      active = false;
      clear();
      document.removeEventListener('visibilitychange', listen);
    };
  }, [session, end, mode]);
  return {
    journey,
    begin: () => {
      update(starting);
      start((n) => n + 1);
    },
    stop: () => {
      start(0);
      update(undefined);
    },
  };
}
