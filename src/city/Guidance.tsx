import { useEffect, useRef, useState } from 'react';
import { lengthLabel, timeLabel } from './labels';
import type { Journey } from './useNavigation';

function turnIcon(instruction: string) {
  if (/налево|влево/i.test(instruction)) return '↰';
  if (/направо|вправо/i.test(instruction)) return '↱';
  if (/разворот|разверни/i.test(instruction)) return '↶';
  if (/кругов|кольц/i.test(instruction)) return '↻';
  if (/прибы|назначени|конец|конца маршрута/i.test(instruction)) return '⚑';
  return '↑';
}

function Voice({ journey }: { journey: Journey }) {
  const [voice, setVoice] = useState<SpeechSynthesisVoice>();
  const [on, setOn] = useState(false);
  const last = useRef('');
  useEffect(() => {
    const speech = window.speechSynthesis;
    if (!speech) return;
    const find = () =>
      setVoice(speech.getVoices().find((v) => v.localService && /^ru\b/i.test(v.lang)));
    find();
    speech.addEventListener('voiceschanged', find);
    return () => speech.removeEventListener('voiceschanged', find);
  }, []);
  useEffect(() => {
    if (!on) return;
    return () => {
      window.speechSynthesis.cancel();
      last.current = '';
    };
  }, [on]);
  useEffect(() => {
    if (!on || !voice) return;
    const { progress, finished, status } = journey;
    if (!progress && !finished) {
      if (last.current) window.speechSynthesis.cancel();
      last.current = '';
      return;
    }
    const id = progress ? progress.instruction + (progress.nextM < 35 ? 'near' : 'far') : status;
    if (id === last.current) return;
    last.current = id;
    const text = progress
      ? 'Через ' + Math.max(1, Math.round(progress.nextM)) + ' м. ' + progress.instruction
      : status;
    const speech = new SpeechSynthesisUtterance(text);
    speech.voice = voice;
    speech.lang = voice.lang;
    window.speechSynthesis.cancel();
    window.speechSynthesis.speak(speech);
  }, [journey, on, voice]);
  return voice ? (
    <button className="action" aria-pressed={on} onClick={() => setOn(!on)}>
      Голос
    </button>
  ) : null;
}

type Props = { journey: Journey; destination: string; stop: () => void; retry: () => void };
export function Guidance({ journey, destination, stop, retry }: Props) {
  const { progress, fix, status, finished } = journey;
  const eta =
    progress && fix
      ? new Date(fix.time + progress.remainingS * 1000).toLocaleTimeString('ru', {
          hour: '2-digit',
          minute: '2-digit',
        })
      : '';
  return (
    <>
      <section className="gps-cue" aria-label="Подсказка">
        <span className="gps-symbol" aria-hidden="true">
          {progress ? turnIcon(progress.instruction) : finished ? '◎' : '◌'}
        </span>
        <div>
          {progress && <strong>Через {lengthLabel(progress.nextM)}</strong>}
          <p role="status">{progress?.instruction || status}</p>
        </div>
      </section>
      <section className="gps-dashboard" aria-label="В пути">
        {progress && (
          <div className="gps-line">
            <span style={{ transform: 'scaleX(' + progress.fraction + ')' }} />
          </div>
        )}
        <div className="gps-main">
          <div>
            <strong>
              {progress ? timeLabel(progress.remainingS) : finished ? 'Завершено' : 'В пути'}
            </strong>
            {progress && (
              <span>
                {' '}
                · {lengthLabel(progress.remainingM)} · к {eta}
              </span>
            )}
          </div>
          <small>
            {finished
              ? 'GPS выкл.'
              : fix && !journey.weak
                ? 'GPS ±' + Math.ceil(fix.accuracy) + ' м'
                : 'Поиск GPS'}
          </small>
        </div>
        <div className="gps-bottom">
          <span>{destination}</span>
          {journey.retry ? (
            <button className="primary" onClick={retry}>
              Повторить
            </button>
          ) : (
            <Voice journey={journey} />
          )}
          <button className="action" onClick={stop}>
            {finished ? 'К плану' : 'Завершить'}
          </button>
        </div>
      </section>
    </>
  );
}
