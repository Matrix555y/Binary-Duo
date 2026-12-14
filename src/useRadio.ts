import { useEffect, useRef, useState } from 'react';
import { loadStations, reserve, type Station } from './lib/radio';

export function useRadio() {
  const [stations, setStations] = useState(reserve);
  const [catalogStatus, setCatalogStatus] = useState('Обновляем список станций…');
  const [station, setStation] = useState<Station>();
  const [status, setStatus] = useState('');
  const [active, setActive] = useState(false);
  const release = useRef<() => void>(() => {});
  useEffect(() => {
    const controller = new AbortController();
    loadStations(controller.signal).then((result) => {
      if (controller.signal.aborted) return;
      if (result.length) setStations(result);
      setCatalogStatus(
        result.length
          ? 'Выберите точку на карте или включите эфир'
          : 'Каталог недоступен · сохранённые станции'
      );
    });
    return () => {
      controller.abort();
      release.current();
    };
  }, []);
  function play(s: Station) {
    release.current();
    setStation(s);
    setStatus('Подключение…');
    setActive(true);
    const audio = new Audio();
    let closed = false;
    let timer: ReturnType<typeof setTimeout>;
    function cleanup() {
      closed = true;
      clearTimeout(timer);
      audio.onplaying =
        audio.onerror =
        audio.onwaiting =
        audio.onstalled =
        audio.onended =
        audio.ontimeupdate =
          null;
      audio.pause();
      audio.removeAttribute('src');
      audio.load();
    }
    function failed() {
      if (closed) return;
      cleanup();
      setActive(false);
      setStatus('Нет сигнала · попробуйте следующую станцию');
    }
    function watchdog() {
      clearTimeout(timer);
      timer = setTimeout(failed, 9500);
    }
    release.current = cleanup;
    audio.preload = 'none';
    audio.onplaying = () => {
      setStatus('В эфире');
      watchdog();
    };
    let last = -1;
    audio.ontimeupdate = () => {
      if (audio.currentTime !== last) {
        last = audio.currentTime;
        watchdog();
      }
    };
    audio.onwaiting = () => setStatus('Буферизация…');
    audio.onerror = audio.onended = failed;
    audio.src = s.url_resolved;
    watchdog();
    audio.play().catch(failed);
  }
  function stop() {
    release.current();
    setActive(false);
    setStatus('Эфир остановлен');
  }
  function next() {
    const index = stations.findIndex((s) => s.stationuuid === station?.stationuuid);
    const candidate = stations[(index + 1) % stations.length];
    if (candidate) play(candidate);
  }
  return { stations, station, status, active, play, stop, next, catalogStatus };
}
