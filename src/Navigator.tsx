import { useEffect, useRef, useState } from 'react';
import { chatPlan, type ChatPlan } from './lib/chat';
import { examples } from './lib/localNavigator';
import { executeActions, type Action, type MapContext } from './lib/navigator';
import { type Band } from './lib/data';
import type { useRadio } from './useRadio';
import { stationCountry } from './lib/radio';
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
  radio: ReturnType<typeof useRadio>;
  context: MapContext;
  apply(action: Action): void;
  snapshot(): () => void;
  close(): void;
}
export default function Navigator({ context, apply, snapshot, close, radio }: Props) {
  const [query, setQuery] = useState('');
  const [plan, setPlan] = useState<ChatPlan>();
  const [history, setHistory] = useState<{ question: string; reply: string }[]>([]);
  const previous = useRef<Band[]>([]);
  const thread = useRef<HTMLDivElement>(null);
  const latest = useRef<HTMLDivElement>(null);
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
  useEffect(() => {
    if (thread.current && latest.current) thread.current.scrollTop = latest.current.offsetTop;
  }, [busy, plan]);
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
    if (plan)
      setHistory((h) => [
        ...h.slice(-4),
        {
          question: last,
          reply: plan.radio && radio.station ? plan.reply + ' ' + radio.station.name : plan.reply,
        },
      ]);
    setLast(text);
    let result = chatPlan(text, context, previous.current, plan?.radio || radio.active);
    if (result.radio && result.actions.length && !radio.stations.length && !radio.station) {
      result = {
        ...result,
        reply:
          radio.catalog === 'loading'
            ? 'Список станций ещё загружается. Попробуйте через пару секунд.'
            : 'Каталог станций недоступен. Проверьте подключение и повторите попытку.',
        actions: [],
        followups: ['Включи музыку'],
      };
    }
    try {
      const travel = result.actions.find(
        (a) => a.type === 'route_to' || a.type === 'set_travel_mode'
      );
      if (travel && navigator.onLine && location.protocol !== 'file:') {
        const r = await fetch('/api/navigator', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ messages: [{ role: 'user', text }], travel }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(2200)]),
        });
        if (r.status === 400)
          result = { ...result, reply: 'Уточните город и площадку.', actions: [] };
        else if (r.ok) {
          const checked = await r.json();
          if (checked.action?.type === travel.type)
            result = { ...result, actions: [checked.action] };
        }
      }
      if (location.protocol !== 'file:' && navigator.onLine && result.task) {
        const response = await fetch('/api/navigator', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            messages: [{ role: 'user', text }],
            discuss: { task: result.task, bandIds: result.selection.slice(0, 5).map((b) => b.id) },
          }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(8500)]),
        });
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
          const remote = await response.json();
          if (remote.mode === 'ai' && typeof remote.reply === 'string' && remote.reply.trim())
            result = { ...result, mode: 'ai', reply: remote.reply };
        }
      }
    } catch {
      /* Local results remain available offline. */
    }
    if (controller.signal.aborted) return;
    if (result.selection.length) previous.current = result.selection;
    setPlan(result);
    if (result.actions.length) {
      undo.current = snapshot();
      await executeActions(result.actions, apply, controller.signal);
    }
    setBusy(false);
    input.current?.focus({ preventScroll: true });
  }
  return (
    <section
      className="navigator"
      aria-label="ИИ-помощник"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <div className="dialog-title">
        <h2>ИИ-помощник</h2>
        <button className="action icon-button" onClick={close} aria-label="Закрыть ИИ-помощника">
          <Icon name="close" />
        </button>
      </div>
      <div className="chat-thread" ref={thread}>
        {history.map((turn, i) => (
          <div className="chat-turn" key={i}>
            <span>{turn.question}</span>
            <p>{turn.reply}</p>
          </div>
        ))}
        <div ref={latest} className="chat-turn" aria-live="polite">
          {!plan && !busy && (
            <p>
              Могу включить музыку, сравнить группы или собрать тур. Попробуйте «Включи топовое
              радио».
            </p>
          )}
          {(busy || plan) && <span>{last}</span>}
          {busy ? (
            <p className="loading">Смотрю каталог…</p>
          ) : (
            plan && (
              <>
                <p>{plan.reply}</p>
                {plan.radio && radio.station && (
                  <div className="chat-station">
                    <strong>{radio.station.name}</strong>
                    {radio.playing && <p>{radio.track || 'Название недоступно'}</p>}
                    <small>
                      {[stationCountry(radio.station.countrycode), radio.status]
                        .filter(Boolean)
                        .join(' · ')}
                    </small>
                    {!radio.active && (
                      <button className="primary" onClick={() => radio.play(radio.station!)}>
                        Слушать эфир
                      </button>
                    )}
                  </div>
                )}
                {!plan.radio && (
                  <small>{plan.mode === 'local' ? 'Локальный режим' : 'Ответ модели'}</small>
                )}
                {undo.current && (
                  <button
                    className="back"
                    onClick={() => {
                      undo.current?.();
                      undo.current = undefined;
                      previous.current = [];
                      setHistory([]);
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
            {(
              plan?.followups || [
                'Найди постпанк из Калининграда',
                'Подбери разогрев',
                'Построй тур',
                'Включи музыку',
                'Маршрут до филармонии в Калининграде',
                ...examples,
              ]
            ).map((text, i) => (
              <button key={i} onClick={() => ask(text)}>
                {text}
              </button>
            ))}
          </div>
        )}
        {!busy && plan?.selection.slice(0, 5).map((b) => <BandCard key={b.id} band={b} />)}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          void ask(query);
        }}
      >
        <input
          aria-label="Запрос ИИ-помощнику"
          ref={input}
          placeholder="Спросите о музыке…"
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
    </section>
  );
}
