import { useEffect, useRef, useState } from 'react';
import { loadStations, normalizeStations, reserve, type Station } from './lib/radio';

const stationStatus = {
  idle: '',
  connecting: 'Подключение…',
  playing: 'В эфире',
  buffering: 'Буферизация…',
  blocked: 'Браузер заблокировал звук · нажмите «Слушать»',
  failed: 'Нет сигнала · попробуйте следующую станцию',
  stopped: 'Эфир остановлен',
} as const;

export function useRadio() {
  const [stations, setStations] = useState(reserve);
  const [catalogStatus, setCatalogStatus] = useState('Обновляем список станций…');
  const [station, setStation] = useState<Station>();
  const [state, setState] = useState<keyof typeof stationStatus>('idle');
  const release = useRef<() => void>(() => {});
  useEffect(() => {
    const controller = new AbortController();
    loadStations(controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (result.length) setStations(normalizeStations([...result, ...reserve]));
      setCatalogStatus(
        result.length ? 'Выберите станцию или точку на карте' : 'Доступны сохранённые станции'
      );
    });
    return () => {
      controller.abort();
      release.current();
    };
  }, []);

  function play(chosen: Station) {
    release.current();
    setStation(chosen);
    setState('connecting');
    const audio = new Audio();
    let closed = false;
    let last = 0;
    let timer: ReturnType<typeof setTimeout>;
    function cleanup() {
      if (closed) return;
      closed = true;
      clearTimeout(timer);
      audio.onplaying = audio.onerror = audio.onwaiting = audio.onended = audio.ontimeupdate = null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    function failed(reason: 'failed' | 'blocked') {
      if (closed) return;
      cleanup();
      setState(reason);
    }
    function watchdog() {
      clearTimeout(timer);
      timer = setTimeout(() => failed('failed'), 9500);
    }
    release.current = cleanup;
    audio.preload = 'none';
    audio.onplaying = () => {
      setState('playing');
      watchdog();
    };
    audio.ontimeupdate = () => {
      if (audio.currentTime <= last) return;
      last = audio.currentTime;
      setState('playing');
      watchdog();
    };
    audio.onwaiting = () => setState((current) => (current === 'playing' ? 'buffering' : current));
    audio.onerror = audio.onended = () => failed('failed');
    audio.src = chosen.url_resolved;
    watchdog();
    audio.play().catch((error) => failed(error?.name === 'NotAllowedError' ? 'blocked' : 'failed'));
  }

  function stop() {
    release.current();
    setState('stopped');
  }

  function next() {
    if (!stations.length) return;
    const index = stations.findIndex((s) => s.stationuuid === station?.stationuuid);
    play(stations[(index + 1) % stations.length]);
  }

  const active = state === 'connecting' || state === 'playing' || state === 'buffering';
  return {
    stations,
    station,
    status: stationStatus[state],
    active,
    playing: state === 'playing',
    play,
    stop,
    next,
    catalogStatus,
  };
}
