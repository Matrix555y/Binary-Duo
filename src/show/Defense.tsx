import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Map as LibreMap } from 'maplibre-gl';
import { bands, GENRES } from '../lib/data';
import BandCard from '../BandCard';
import Icon from '../Icon';
import { Mark, Authors, Studio } from './Brand';
import { cast, story } from './camera';
import { lead, ranking } from './timeline';
import { scenes } from './scenes';
import { focusStage } from './stage';

const chapters = ['Задача', 'Решение', 'Данные', 'Технологии', 'За пределами карты', 'Итог'];
const poses = [2.45, 4.2, 2.4, 2.4, 12.76, 2.4];

function Content({ index }: { index: number }) {
  switch (index) {
    case 0:
      return (
        <>
          <h2>
            Музыкальная
            <br />
            карта <em>России</em>
          </h2>
          <ul>
            <li>Города и области на глобусе</li>
            <li>Фильтр по жанру и рейтинг городов</li>
            <li>Музыка, соцсети и контакты артистов</li>
          </ul>
        </>
      );
    case 1:
      return (
        <>
          <h2>
            От точки на карте
            <br />
            <em>к артисту</em>
          </h2>
          <p>
            {story.west.city.name} → {lead?.name || 'Артисты города'}
          </p>
          <p>Откройте музыку или напишите группе прямо из карточки.</p>
        </>
      );
    case 2:
      return (
        <>
          <h2>
            Данные <em>карты</em>
          </h2>
          <p>
            CSV → <code>scripts/build-data.mjs</code> → JSON → фильтры → карта
          </p>
          <dl>
            {[
              [cast.length, 'подтверждено'],
              [bands.length, 'всего в базе'],
              [ranking.length, 'городов с проверенными артистами'],
            ].map(([n, s]) => (
              <div key={s}>
                <dt>{n}</dt>
                <dd>{s}</dd>
              </div>
            ))}
          </dl>
          <p>
            Срез на 17.12.2026 · Источники указаны в карточках. Для показа отобраны подтверждённые
            записи.
          </p>
        </>
      );
    case 3:
      return (
        <>
          <h2>
            Как это <em>устроено</em>
          </h2>
          <ul>
            <li>React 18 · TypeScript · Vite</li>
            <li>MapLibre GL JS · Natural Earth / world-atlas</li>
            <li>Рельеф и огни · NASA Blue Marble и Black Marble</li>
            <li>Three.js · визуализатор, Web Audio · музыка</li>
            <li>Эфир · Radio Browser</li>
            <li>ИИ · функции Vercel, Gemini при настройке ключа. Без сервиса — локальный поиск.</li>
          </ul>
        </>
      );
    case 4:
      return (
        <>
          <h2>
            От сцены
            <br />
            <em>до маршрута</em>
          </h2>
          <ul>
            <li>Афиша по городам и исполнителям</li>
            <li>План тура и подбор разогрева по жанру</li>
            <li>
              Навигатор к площадке · openrouteservice при доступном ключе, иначе сохранённый путь
              или оценка по воздуху
            </li>
            <li>ИИ-помощник с проверкой ответов по каталогу</li>
            <li>Подборками можно делиться по ссылке. Орбиты друзей — следующий этап.</li>
          </ul>
        </>
      );
    default:
      return (
        <>
          <h2>
            Слушай город.
            <br />
            <em>Находи своих.</em>
          </h2>
          <p>
            <Studio />
          </p>
          <Authors />
        </>
      );
  }
}
export default function Defense({
  map,
  close,
  replay,
  openMap,
}: {
  map?: LibreMap;
  close(): void;
  replay(): void;
  openMap(): void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const [auto, setAuto] = useState(false);
  const last = index === chapters.length - 1;
  const change = (step: number) =>
    setIndex((i) => Math.max(0, Math.min(chapters.length - 1, i + step)));
  const update = useRef(() => {});
  const current = useRef(index);
  current.current = index;
  const leave = useRef(close);
  leave.current = close;
  useLayoutEffect(() => {
    const root = ref.current!;
    const stage = scenes(root, map, true);
    const release = focusStage(root, (e) => {
      if (e.key === 'Escape') leave.current();
      if (e.key === 'ArrowRight') change(1);
      if (e.key === 'ArrowLeft') change(-1);
      if (e.code === 'Space' && e.target === root) {
        e.preventDefault();
        setAuto((a) => !a);
      }
    });
    update.current = () => stage.frame(poses[current.current]);
    const resize = new ResizeObserver(() => update.current());
    resize.observe(root);
    return () => {
      resize.disconnect();
      stage.close();
      release();
    };
  }, [map]);
  useLayoutEffect(() => {
    update.current();
    ref.current!.querySelector('.brief-content')!.scrollTop = 0;
  }, [index]);
  useEffect(() => {
    if (last) {
      setAuto(false);
      return;
    }
    if (!auto) return;
    const timer = setTimeout(() => change(1), 10000);
    return () => clearTimeout(timer);
  }, [auto, index, last]);
  return (
    <div
      ref={ref}
      className={'presentation defense' + (!map ? ' film-flat' : '')}
      role="dialog"
      aria-modal="true"
      tabIndex={-1}
      aria-label="Как это реализовано"
    >
      <canvas aria-hidden="true" />
      <div className="show-caption" hidden />
      <div className="show-progress" hidden>
        <i />
      </div>
      <div className="brief-head">
        <Mark />
        Как это реализовано
      </div>
      <div className="show-controls">
        <button onClick={close} aria-label="Закрыть разбор">
          <Icon name="close" />
        </button>
      </div>
      <section className={'brief-content' + (index === 1 ? ' brief-demo' : '')} aria-live="polite">
        <div key={index} className="brief-copy">
          <strong>
            0{index + 1} / 06 · {chapters[index]}
          </strong>
          <Content index={index} />
          {last && (
            <div className="film-actions">
              <button className="show-primary" onClick={openMap}>
                Открыть карту
              </button>
              <button onClick={replay}>Повторить презентацию</button>
            </div>
          )}
        </div>
        {index === 1 && lead && (
          <div className="live-example" aria-label={'Карточка · ' + GENRES[lead.genre][0]}>
            <BandCard band={lead} />
          </div>
        )}
      </section>
      <div className="brief-footer film-actions">
        <button disabled={!index} onClick={() => change(-1)}>
          ← Назад
        </button>
        <div
          role="progressbar"
          aria-label="Кадр"
          aria-valuenow={index + 1}
          aria-valuemax={chapters.length}
        >
          {chapters.map((s, i) => (
            <i key={s} className={index === i ? 'current' : ''} />
          ))}
        </div>
        <button
          aria-pressed={auto && !last}
          disabled={last}
          onClick={() => setAuto(!auto)}
          aria-label={auto && !last ? 'Пауза' : 'Автопоказ'}
        >
          <Icon name={auto && !last ? 'pause' : 'play'} />
          <span>{auto && !last ? 'Пауза' : 'Автопоказ'}</span>
        </button>
        <button disabled={last} onClick={() => change(1)}>
          Далее →
        </button>
      </div>
    </div>
  );
}
