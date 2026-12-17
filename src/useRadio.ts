import { useEffect, useRef, useState } from 'react';
import {
  backupStation,
  musicQueue,
  loadStations,
  normalizeStations,
  loadReserve,
  stationCountryCount,
  type Station,
} from './lib/radio';

import { useTrack } from './useTrack';
const stationStatus = {
  idle: '',
  connecting: 'Подключение…',
  switching: 'Подключаем запасную станцию…',
  playing: 'В эфире',
  buffering: 'Буферизация…',
  blocked: 'Браузер заблокировал звук · нажмите «Слушать»',
  failed: 'Нет сигнала · попробуйте следующую станцию',
  stopped: 'Эфир остановлен',
} as const;
const refreshInterval = 180_000;

export function useRadio(paused = false, context?: () => AudioContext) {
  const [volume, setVolume] = useState(0.72);
  const player = useRef<HTMLAudioElement>();
  const level = useRef(volume);
  function changeVolume(value: number) {
    level.current = value;
    setVolume(value);
    if (player.current) player.current.volume = value;
  }
  const [stations, setStations] = useState<Station[]>([]);
  const [catalog, setCatalog] = useState<'cached' | 'loading' | 'online'>('loading');
  const [updated, setUpdated] = useState<Date>();
  const [station, setStation] = useState<Station>();
  const [state, setState] = useState<keyof typeof stationStatus>('idle');
  const graph = useRef<{ audio: HTMLAudioElement; source: MediaElementAudioSourceNode }>();
  const verified = useRef(new Set<string>());
  const [signal, setSignal] = useState<MediaElementAudioSourceNode>();
  const rhythm = useRef<import('./visualizer/audio').Analysis>();
  useEffect(() => {
    if (!signal || state !== 'playing') return;
    let disposed = false,
      frame = 0;
    const meter = signal.context.createAnalyser();
    meter.fftSize = 2048;
    meter.smoothingTimeConstant = 0.48;
    meter.maxDecibels = -12;
    signal.connect(meter);
    void import('./visualizer/audio').then(({ Analysis }) => {
      if (disposed) return;
      const current = new Analysis();
      rhythm.current = current;
      let last = 0;
      function measure(now: number) {
        if (now - last >= 12) {
          current.read(Math.min(0.15, (now - last) / 1000), meter);
          last = now;
        }
        frame = requestAnimationFrame(measure);
      }
      frame = requestAnimationFrame(measure);
    });
    return () => {
      disposed = true;
      cancelAnimationFrame(frame);
      signal.disconnect(meter);
      rhythm.current = undefined;
    };
  }, [signal, state, station]);
  const release = useRef<() => void>(() => {});
  const refreshList = useRef<() => void>(() => {});
  const latestStations = useRef(stations);
  latestStations.current = stations;

  useEffect(() => {
    if (paused) return;
    const controller = new AbortController();
    let reserve: Station[] = [];
    const fallback = loadReserve().then((list) => {
      reserve = list;
      verified.current = new Set(list.filter((s) => s.analysable).map((s) => s.url_resolved));
      if (!controller.signal.aborted)
        setStations((current) => normalizeStations([...current, ...reserve]));
    });
    let loading = false;
    let lastAttempt = 0;
    async function refresh() {
      if (loading || document.hidden || controller.signal.aborted) return;
      if (!navigator.onLine) {
        setCatalog('cached');
        return;
      }
      loading = true;
      lastAttempt = Date.now();
      setCatalog('loading');
      try {
        const result = await loadStations(controller.signal);
        await fallback;
        if (controller.signal.aborted) return;
        if (result.length) {
          setStations(normalizeStations([...result, ...reserve]));
          setUpdated(new Date());
        }
        setCatalog(result.length && navigator.onLine ? 'online' : 'cached');
      } finally {
        loading = false;
      }
    }
    const resume = () => {
      if (Date.now() - lastAttempt >= refreshInterval) void refresh();
    };
    const online = () => {
      void refresh();
    };
    const offline = () => setCatalog('cached');
    refreshList.current = online;
    const interval = setInterval(resume, refreshInterval);
    document.addEventListener('visibilitychange', resume);
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    void refresh();
    return () => {
      controller.abort();
      clearInterval(interval);
      document.removeEventListener('visibilitychange', resume);
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      release.current();
    };
  }, [paused]);

  function connect(chosen: Station, allowBackup: boolean, queue?: Station[], plain = false) {
    release.current();
    setStation(chosen);
    setState(allowBackup ? 'connecting' : 'switching');
    let output;
    if (!plain && context && chosen.analysable !== false && window.AudioContext) {
      try {
        const ctx = context();
        void ctx.resume().catch(() => {});
        if (!graph.current) {
          const audio = new Audio();
          audio.crossOrigin = 'anonymous';
          const source = ctx.createMediaElementSource(audio);
          source.connect(ctx.destination);
          graph.current = { audio, source };
        }
        output = graph.current;
      } catch {
        /* Plain playback remains available. */
      }
    }
    const audio = output?.audio ?? new Audio();
    player.current = audio;
    audio.volume = level.current;
    const routed = !!output;
    setSignal(output?.source);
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
      if (routed && reason === 'failed') return connect(chosen, allowBackup, queue, true);
      const spare =
        reason === 'failed' &&
        (queue ? queue[0] : allowBackup && backupStation(chosen, latestStations.current));
      if (spare) connect(spare, false, queue?.slice(1));
      else setState(reason);
    }
    function watchdog() {
      clearTimeout(timer);
      timer = setTimeout(() => failed('failed'), queue?.length && !last ? 5500 : 9500);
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

  function mix(mode: 'top' | 'random' | 'next') {
    const [chosen, ...rest] = musicQueue(
      stations,
      mode === 'top' ? undefined : station,
      mode === 'random'
    );
    if (chosen) connect(chosen, true, rest.slice(0, 2));
    else if (stations[0]) play(stations[0]);
  }
  function play(chosen: Station) {
    connect(chosen, true);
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
  const track = useTrack(
    state === 'playing' || state === 'buffering' ? station?.stationuuid : undefined
  );
  const active = ['connecting', 'switching', 'playing', 'buffering'].includes(state);
  return {
    stations,
    track,
    rhythm,
    preferred: stations.find((s) => verified.current.has(s.url_resolved)),
    station,
    status: stationStatus[state],
    active,
    playing: state === 'playing',
    volume,
    changeVolume,
    mix,
    play,
    stop,
    next,
    catalog,
    updated,
    countryCount: stationCountryCount(stations),
    refresh: () => refreshList.current(),
  };
}
