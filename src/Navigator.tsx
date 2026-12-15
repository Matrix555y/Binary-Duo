import { useEffect, useRef, useState } from 'react';
import { examples, localNavigator } from './lib/localNavigator';
import { executeActions, type Action, type MapContext, type ResponsePlan } from './lib/navigator';
import { bands } from './lib/data';
import BandCard from './BandCard';
import Icon from './Icon';
type Speech = {
  lang: string;
  start(): void;
  abort(): void;
  onresult: (event: { results: { transcript: string }[][] }) => void;
  onerror: () => void;
  onend: () => void;
};
type SpeechConstructor = new () => Speech;
const speechWindow = window as Window & {
  SpeechRecognition?: SpeechConstructor;
  webkitSpeechRecognition?: SpeechConstructor;
};
const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
interface Props {
  context: MapContext;
  apply(action: Action): void;
  snapshot(): () => void;
  close(): void;
}
export default function Navigator({ context, apply, snapshot, close }: Props) {
  const [query, setQuery] = useState('');
  const [plan, setPlan] = useState<ResponsePlan>();
  const [busy, setBusy] = useState(false);
  const [voice, setVoice] = useState('');
  const [last, setLast] = useState('');
  const undo = useRef<() => void>();
  const pending = useRef<AbortController>();
  const mic = useRef<Speech>();
  const input = useRef<HTMLInputElement>(null);
  useEffect(() => {
    input.current?.focus();
    return () => {
      pending.current?.abort();
      mic.current?.abort();
    };
  }, []);
  function listen() {
    if (!Recognition) return;
    if (mic.current) {
      mic.current.abort();
      return;
    }
    const speech = new Recognition();
    mic.current = speech;
    speech.lang = 'ru-RU';
    setVoice('Слушаю…');
    speech.onresult = (e) => setQuery(e.results[0][0].transcript.slice(0, 300));
    speech.onend = () => {
      mic.current = undefined;
      setVoice((v) => (v === 'Слушаю…' ? '' : v));
    };
    speech.onerror = () => setVoice('Голосовой ввод недоступен. Введите запрос.');
    try {
      speech.start();
    } catch {
      speech.onerror();
      speech.onend();
    }
  }
  async function ask(raw: string) {
    const text = raw.trim();
    if (!text || busy) return;
    const controller = new AbortController();
    pending.current = controller;
    setBusy(true);
    setQuery('');
    setLast(text);
    let result = localNavigator(text, context);
    try {
      if (
        location.protocol !== 'file:' &&
        navigator.onLine &&
        result.actions.length &&
        !result.actions.some((a) =>
          ['plan_tour', 'show_concerts', 'play_radio_near'].includes(a.type)
        )
      ) {
        const response = await fetch('/api/navigator', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ messages: [{ role: 'user', text }], context }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8500)]),
        });
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
          const remote = await response.json();
          if (
            remote.mode === 'ai' &&
            Array.isArray(remote.actions) &&
            remote.actions.length === result.actions.length &&
            result.actions.every((action, index) => {
              const next = remote.actions[index];
              if (action.type !== next?.type) return false;
              if (action.type === 'show_bands')
                return (
                  next.bandIds?.length &&
                  next.bandIds.every((id: string) => action.bandIds.includes(id))
                );
              return JSON.stringify(action) === JSON.stringify(next);
            })
          )
            result = remote;
        }
      }
    } catch {
      /* Local results remain available offline. */
    }
    if (controller.signal.aborted) return;
    setPlan(result);
    if (result.actions.length) {
      undo.current = snapshot();
      await executeActions(result.actions, apply, controller.signal);
    }
    setBusy(false);
  }
  const selected =
    plan?.actions.flatMap((a) =>
      a.type === 'show_bands' ? a.bandIds : a.type === 'open_band' ? [a.bandId] : []
    ) || [];
  return (
    <section
      className="navigator"
      aria-label="Музыкальный навигатор"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <div className="dialog-title">
        <h2>Навигатор</h2>
        <button className="action icon-button" onClick={close} aria-label="Закрыть навигатор">
          <Icon name="close" />
        </button>
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(query);
        }}
      >
        <input
          aria-label="Запрос навигатору"
          ref={input}
          placeholder="Город, жанр или маршрут"
          maxLength={300}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
        />
        {Recognition && (
          <button type="button" className="action" aria-label="Голосовой ввод" onClick={listen}>
            <Icon name="mic" />
          </button>
        )}
        <button
          type="submit"
          className="primary"
          aria-label="Спросить"
          disabled={!query.trim() || busy}
        >
          <Icon name="arrow" />
        </button>
      </form>
      {voice && <p role="status">{voice}</p>}
      <div aria-live="polite">
        {busy ? (
          <p className="loading">Собираю подборку…</p>
        ) : (
          plan && (
            <>
              <small>{last}</small>
              <p>{plan.reply}</p>
              <small>{plan.mode === 'local' ? 'Локальный режим' : 'Ответ модели'}</small>
              {undo.current && (
                <button
                  className="back"
                  onClick={() => {
                    undo.current?.();
                    undo.current = undefined;
                    setPlan(undefined);
                  }}
                >
                  Вернуть как было
                </button>
              )}
            </>
          )
        )}
      </div>
      {!busy && (
        <div className="suggestions">
          {(plan?.followups || examples).map((text, i) => (
            <button key={i} onClick={() => ask(text)}>
              {text}
            </button>
          ))}
        </div>
      )}
      {!busy &&
        bands
          .filter((b) => selected.includes(b.id))
          .slice(0, 5)
          .map((b) => <BandCard key={b.id} band={b} />)}
    </section>
  );
}
