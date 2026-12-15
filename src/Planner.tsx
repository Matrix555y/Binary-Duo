import { useState } from 'react';
import { cities, GENRES } from './lib/data';
import { concertPeriods, type ConcertPeriod } from './lib/concerts';
import { suggestTour } from './lib/tour';
export function Planner({
  genre,
  choose,
}: {
  genre: string;
  choose(ids: string[], genre: string, days: ConcertPeriod): void;
}) {
  const [start, setStart] = useState('kazan');
  const [finish, setFinish] = useState('');
  const [count, setCount] = useState(5);
  const [days, setDays] = useState<ConcertPeriod>(14);
  const [style, setStyle] = useState(genre || 'punk');
  const options = cities.map((c) => (
    <option key={c.id} value={c.id}>
      {c.name}
    </option>
  ));
  return (
    <form
      className="planner"
      onSubmit={(e) => {
        e.preventDefault();
        const tour = suggestTour({ start, finish, count, genre: style, days });
        choose(
          tour.stops.map((c) => c.id),
          style,
          days
        );
      }}
    >
      <label>
        Старт
        <select value={start} onChange={(e) => setStart(e.target.value)}>
          {options}
        </select>
      </label>
      <label>
        Финиш
        <select value={finish} onChange={(e) => setFinish(e.target.value)}>
          <option value="">Любой</option>
          {options}
        </select>
      </label>
      <label>
        Жанр
        <select value={style} onChange={(e) => setStyle(e.target.value)}>
          {Object.entries(GENRES).map(([id, [label]]) => (
            <option key={id} value={id}>
              {label}
            </option>
          ))}
        </select>
      </label>
      <label>
        Остановки
        <select value={count} onChange={(e) => setCount(+e.target.value)}>
          {[3, 4, 5, 6, 7, 8].map((n) => (
            <option key={n}>{n}</option>
          ))}
        </select>
      </label>
      <label>
        Концерты
        <select value={days} onChange={(e) => setDays(+e.target.value as ConcertPeriod)}>
          {concertPeriods.map((d) => (
            <option key={d} value={d}>
              {d} дней
            </option>
          ))}
        </select>
      </label>
      <button className="primary" disabled={start === finish}>
        Построить
      </button>
      {start === finish && <p>Выберите другой финиш.</p>}
    </form>
  );
}
export function Booking({ name, city }: { name: string; city: string }) {
  const [copied, setCopied] = useState(false);
  const draft =
    'Здравствуйте, ' +
    name +
    '! Планируем выступление в вашем городе (' +
    city +
    ') и хотим пригласить вас на разогрев. Подскажите, пожалуйста, доступные даты, условия выступления и требования к площадке.';
  return (
    <details>
      <summary>Черновик письма</summary>
      <textarea
        className="booking"
        aria-label="Текст письма"
        readOnly
        rows={5}
        value={draft}
        onFocus={(e) => e.target.select()}
      />
      <button
        className="action"
        onClick={async (e) => {
          const field = e.currentTarget.previousElementSibling as HTMLTextAreaElement;
          try {
            await navigator.clipboard.writeText(draft);
            setCopied(true);
          } catch {
            field.focus();
            field.select();
          }
        }}
      >
        {copied ? 'Скопировано' : 'Копировать письмо'}
      </button>
    </details>
  );
}
