import { apiUrl } from './lib/api';
import { swipe } from './touch';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { chatPlan, type ChatPlan } from './lib/chat';
import { canDiscuss, topicOf, guide } from './lib/siteGuide.mjs';
import { refusal } from './lib/topic.mjs';
import { examples } from './lib/localNavigator';
import { executeActions, type Action, type MapContext } from './lib/navigator';
import { bands, type Band } from './lib/data';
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
  const subject = useRef<string>();
  const [notice, setNotice] = useState('');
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
  const input = useRef<HTMLTextAreaElement>(null);
  useLayoutEffect(() => {
    const field = input.current;
    if (!field) return;
    if (!CSS.supports('field-sizing', 'content')) {
      field.style.height = 'auto';
      field.style.height = field.scrollHeight + 'px';
    }
    // Pasting and voice input can exceed the field height in a single update.
    // Keep an edit in the middle of the message where the user left it.
    if (field.selectionStart === field.value.length) field.scrollTop = field.scrollHeight;
  }, [query]);
  useEffect(() => {
    if (matchMedia('(pointer:fine)').matches) input.current?.focus({ preventScroll: true });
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
    setNotice('');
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
    const topic = topicOf(text);
    const contextual = !!subject.current || !!previous.current.length;
    const named = result.selection.some((b) => text.toLowerCase().includes(b.name.toLowerCase()));
    const allowed = canDiscuss(text, contextual, named);
    const talk =
      allowed &&
      !result.radio &&
      !result.actions.some(
        (a) =>
          ['route_to', 'set_travel_mode', 'plan_tour', 'show_concerts', 'fly_to_city'].includes(
            a.type
          ) && !result.selection.length
      );
    const section = topic || subject.current;
    if (talk && section && !result.selection.length && result.reply === refusal) {
      result = { ...result, reply: guide[section] };
    }
    const focus = result.selection.length
      ? result.selection
      : topic || subject.current
        ? []
        : previous.current;
    try {
      const travel = result.actions.find(
        (a) => a.type === 'route_to' || a.type === 'set_travel_mode'
      );
      if (travel && navigator.onLine && location.protocol !== 'file:') {
        const r = await fetch(apiUrl('/api/navigator'), {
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
      if (talk && (location.protocol === 'file:' || !navigator.onLine)) {
        setNotice('Без сети · ответ приложения');
      } else if (talk) {
        const response = await fetch(apiUrl('/api/navigator'), {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            messages: [{ role: 'user', text }],
            chat: {
              task: result.task,
              topic: subject.current,
              bandIds: focus.slice(0, 5).map((b) => b.id),
            },
          }),
          signal: AbortSignal.any([controller.signal, AbortSignal.timeout(9500)]),
        });
        if (response.ok && response.headers.get('content-type')?.includes('application/json')) {
          const remote = await response.json();
          if (remote.mode === 'ai' && typeof remote.reply === 'string' && remote.reply.trim()) {
            result = { ...result, mode: 'ai', reply: remote.reply };
            const picks = Array.isArray(remote.bandIds)
              ? bands.filter((b) => remote.bandIds.includes(b.id)).slice(0, 5)
              : [];
            if (picks.length && !result.actions.length && !result.selection.length) {
              result = {
                ...result,
                selection: picks,
                actions: [{ type: 'show_bands', bandIds: picks.map((b) => b.id) }],
                followups: ['Расскажи про первую', 'Похожие', 'Как связаться?'],
              };
            }
          } else if (remote.reason === 'scope') {
            result = {
              reply: refusal,
              mode: 'local',
              actions: [],
              selection: [],
              followups: examples.slice(0, 2),
            };
          } else if (!controller.signal.aborted) setNotice('ИИ не ответил · ответ приложения');
        } else if (!controller.signal.aborted)
          setNotice(
            response.status === 429
              ? 'Слишком много запросов · ответ приложения'
              : 'Сервис недоступен · ответ приложения'
          );
      }
    } catch {
      if (talk && !controller.signal.aborted) setNotice('Нет связи с ИИ · ответ приложения');
    }
    if (controller.signal.aborted) return;
    if (talk && result.reply !== refusal) {
      if (result.selection.length) subject.current = undefined;
      else if (topic) subject.current = topic;
    }
    if (result.selection.length) previous.current = result.selection;
    setPlan(result);
    if (result.actions.length) {
      undo.current = snapshot();
      await executeActions(result.actions, apply, controller.signal);
    }
    setBusy(false);
    if (matchMedia('(pointer:fine)').matches) input.current?.focus({ preventScroll: true });
  }
  return (
    <section
      className="navigator"
      onTouchStart={swipe({ down: close })}
      aria-label="ИИ-помощник"
      onKeyDown={(e) => {
        if (e.key === 'Escape') close();
      }}
    >
      <div className="dialog-title">
        <h2>
          <i aria-hidden="true">✦</i> ИИ-помощник
        </h2>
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
            <p>Что хочется послушать? Могу включить радио, найти концерт или помочь собрать тур.</p>
          )}
          {(busy || plan) && <span>{last}</span>}
          {busy ? (
            <p className="loading">Подбираю ответ…</p>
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
                  <small>
                    {plan.mode === 'ai' ? 'Ответ модели' : notice || 'Ответ приложения'}
                  </small>
                )}
                {undo.current && (
                  <button
                    className="back"
                    onClick={() => {
                      undo.current?.();
                      undo.current = undefined;
                      previous.current = [];
                      subject.current = undefined;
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
                'Как поделиться музыкой с друзьями?',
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
        <textarea
          rows={1}
          enterKeyHint="send"
          onKeyDown={(event) => {
            if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
              event.preventDefault();
              void ask(query);
            }
          }}
          aria-label="Запрос ИИ-помощнику"
          ref={input}
          placeholder="О музыке и Звукорбите…"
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
          onPointerDown={(e) => {
            if (document.activeElement === input.current) e.preventDefault();
          }}
          disabled={!query.trim() || busy}
        >
          <Icon name="arrow" />
        </button>
      </form>
      {voice && <p role="status">{voice}</p>}
    </section>
  );
}
