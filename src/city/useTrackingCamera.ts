import { useEffect, useRef, useState } from 'react';
import { Marker, type Map as StreetMap } from 'maplibre-gl';
import type { Journey } from './useNavigation';
import type { Point } from './routing.mjs';

export function useTrackingCamera(
  map: StreetMap | undefined,
  journey: Journey | undefined,
  reduced: boolean
) {
  const [following, follow] = useState(true);
  const marker = useRef<Marker>();
  const navigating = !!journey;
  const fix = journey?.fix;
  const heading = journey?.heading;
  const fraction = journey?.progress?.fraction;
  const approach = journey?.approach;
  useEffect(() => {
    if (!map || !approach) return;
    const el = document.createElement('span');
    el.className = 'city-pin';
    el.textContent = 'А';
    const origin = new Marker({ element: el }).setLngLat(approach).addTo(map);
    return () => {
      origin.remove();
    };
  }, [map, approach]);
  useEffect(() => {
    if (!map || !navigating) return;
    const free = () => follow(false);
    map.on('dragstart', free);
    map.on('rotatestart', onGesture);
    map.on('zoomstart', onGesture);
    function onGesture(e: { originalEvent?: unknown }) {
      if (e.originalEvent) free();
    }
    return () => {
      map.off('dragstart', free);
      map.off('rotatestart', onGesture);
      map.off('zoomstart', onGesture);
      marker.current?.remove();
      marker.current = undefined;
      follow(true);
    };
  }, [map, navigating]);
  useEffect(() => {
    if (!map || !navigating || !journey?.route || !map.getLayer('journey')) return;
    if (fraction !== undefined)
      map.setPaintProperty('journey', 'line-gradient', [
        'step',
        ['line-progress'],
        '#8296b1',
        fraction,
        '#d9ff45',
      ]);
  }, [map, navigating, journey?.route, fraction, reduced]);
  useEffect(() => {
    if (!fix || !map) {
      marker.current?.remove();
      marker.current = undefined;
      return;
    }
    const fresh = !marker.current;
    if (!marker.current) {
      const el = document.createElement('span');
      el.className = 'gps-pin';
      el.setAttribute('role', 'img');
      el.setAttribute('aria-label', 'Вы здесь');
      marker.current = new Marker({ element: el, rotationAlignment: 'map' })
        .setLngLat(fix.point)
        .addTo(map);
    }
    const pin = marker.current;
    pin.getElement().classList.toggle('has-course', heading !== undefined);
    const from = pin.getLngLat();
    const bearing = map.getBearing();
    const direction = (heading ?? 0) - bearing;
    const delta = direction - 360 * Math.round(direction / 360);
    const t0 = performance.now();
    const duration = reduced || fresh ? 0 : 600;
    let frame = 0;
    function move(now: number) {
      const t = duration ? Math.min(1, (now - t0) / duration) : 1;
      const center: Point = [
        from.lng + (fix!.point[0] - from.lng) * t,
        from.lat + (fix!.point[1] - from.lat) * t,
      ];
      const angle = bearing + delta * t;
      pin.setLngLat(center).setRotation(following ? angle : (heading ?? 0));
      if (following) map!.jumpTo({ center, bearing: angle, pitch: reduced ? 0 : 43, zoom: 16.5 });
      if (t < 1) frame = requestAnimationFrame(move);
    }
    move(t0);
    return () => cancelAnimationFrame(frame);
  }, [map, fix, heading, following, reduced]);
  return { following, follow };
}
