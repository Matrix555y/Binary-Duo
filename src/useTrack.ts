import { apiUrl } from './lib/api';
import { useState, useEffect } from 'react';
export function useTrack(id?: string) {
  const [track, setTrack] = useState<{ id: string; title: string }>();
  useEffect(() => {
    setTrack(undefined);
    if (!id || location.protocol === 'file:') return;
    const controller = new AbortController();
    async function load() {
      const stations = await import('../data/radio-snapshot.json')
        .then((m) => m.default)
        .catch(() => []);
      if (controller.signal.aborted || !stations.some((s) => s.stationuuid === id)) return;
      if (document.hidden) return;
      let title = '';
      try {
        const response = await fetch(apiUrl('/api/now-playing?id=') + encodeURIComponent(id!), {
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(5000)]),
        });
        if (response.ok) {
          const data = await response.json();
          if (typeof data.title === 'string') title = data.title;
        }
      } catch {
        /* Station playback is independent of metadata. */
      }
      if (!controller.signal.aborted) setTrack({ id: id!, title });
    }
    void load();
    const timer = setInterval(load, 20000);
    document.addEventListener('visibilitychange', load);
    return () => {
      controller.abort();
      clearInterval(timer);
      document.removeEventListener('visibilitychange', load);
    };
  }, [id]);
  return track && track.id === id ? track.title : '';
}
