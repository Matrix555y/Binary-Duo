import { apiUrl } from './lib/api';
import { useEffect, useRef, useState } from 'react';
import { bands } from './lib/data';
import { keywordSearch } from './lib/search';
export function useSearch(initial?: (typeof bands)[number]) {
  const [query, setQuery] = useState(initial?.name || '');
  const [results, setResults] = useState(initial ? [initial] : bands);
  const current = useRef<AbortController>();
  useEffect(() => () => current.current?.abort(), []);
  async function submit(value: string) {
    current.current?.abort();
    const controller = new AbortController();
    current.current = controller;
    setQuery(value);
    const local = keywordSearch(value);
    setResults(local);
    if (!value || location.protocol === 'file:' || !navigator.onLine) return;
    try {
      const r = await fetch(apiUrl('/api/ai-search'), {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ query: value }),
        signal: AbortSignal.any([controller.signal, AbortSignal.timeout(6000)]),
      });
      if (!r.ok || !r.headers.get('content-type')?.includes('application/json')) return;
      const data = await r.json();
      if (controller.signal.aborted || data.mode !== 'ai' || !Array.isArray(data.ids)) return;
      const found = bands.filter((b) => data.ids.includes(b.id));
      if (found.length) setResults(found);
    } catch {
      /* Результат локального поиска уже показан. */
    }
  }
  function restore(value: string, list: typeof bands) {
    current.current?.abort();
    setQuery(value);
    setResults(list);
  }
  return { query, results, submit, restore, cancelRefinement: () => current.current?.abort() };
}
