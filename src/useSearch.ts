import { useEffect, useRef, useState } from 'react';
import { bands } from './lib/data';
import { keywordSearch } from './lib/search';
export function useSearch() {
  const [query, setQuery] = useState('');
  const [results, setResults] = useState(bands);
  const [status, setStatus] = useState('');
  const current = useRef<AbortController>();
  useEffect(() => () => current.current?.abort(), []);
  async function submit(value: string) {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setQuery(value);
    const local = keywordSearch(value);
    setResults(local);
    setStatus(`Локальный поиск · ${local.length}`);
    if (!value || location.protocol === 'file:' || !navigator.onLine) return;
    try {
      const r = await fetch('/api/ai-search', {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: value }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
      });
      if (!r.ok || !r.headers.get('content-type')?.includes('application/json')) return;
      const data = await r.json();
      if (controller.signal.aborted || data.mode !== 'ai' || !Array.isArray(data.ids)) return;
      const found = bands.filter((b) => data.ids.includes(b.id));
      setResults(found);
      setStatus(`Подбор по запросу · ${found.length}`);
    } catch {
      /* Результат локального поиска уже показан. */
    }
  }
  return { query, results, status, submit };
}
