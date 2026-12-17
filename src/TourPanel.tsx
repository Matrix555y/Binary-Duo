import { lazy, Suspense, useState } from 'react';
import { support } from './lib/tour';
import { upcomingConcerts, type ConcertPeriod } from './lib/concerts';
import { Planner, Booking } from './Planner';
import { downloadPoster } from './lib/poster';
import TourShare from './TourShare';
import Icon from './Icon';
import { contactHref } from './lib/contact';
import { bands, cities } from './lib/data';
import type { Tour } from './lib/tour';
const TourTravel = lazy(() => import('./city/TourTravel'));
interface Props {
  autoDays?: ConcertPeriod;
  choose(ids: string[], genre: string, days: ConcertPeriod): void;
  ids: string[];
  toggle(id: string): void;
  clear(): void;
  genre: string;
  route: Tour;
}
export default function TourPanel({ ids, toggle, genre, route, clear, autoDays, choose }: Props) {
  const [travel, setTravel] = useState(false);
  const [planning, setPlanning] = useState(false);
  const [failed, setFailed] = useState(false);
  const shows = upcomingConcerts(Date.now(), autoDays || 14);
  return (
    <section className="catalog tour-plan">
      <h2>План тура</h2>
      <button className={planning ? 'action' : 'primary'} onClick={() => setPlanning(!planning)}>
        {planning ? 'Закрыть подбор' : 'Подобрать тур'}
      </button>
      {planning ? (
        <Planner
          genre={genre}
          choose={(ids, style, days) => {
            choose(ids, style, days);
            setPlanning(false);
          }}
        />
      ) : (
        !autoDays && (
          <>
            <p>
              Выберите старт, затем остальные города на карте или в списке. Жанр меняет подбор
              разогрева.
            </p>
            <fieldset className="city-picks">
              <legend>Города маршрута · выбрано {ids.length}</legend>
              {cities.map((c) => (
                <label key={c.id}>
                  <input
                    type="checkbox"
                    checked={ids.includes(c.id)}
                    onChange={() => toggle(c.id)}
                  />
                  {c.name}
                </label>
              ))}
            </fieldset>
          </>
        )
      )}
      {ids.length > 0 && (
        <button className="action" onClick={clear}>
          Очистить маршрут
        </button>
      )}
      {route.stops.length > 0 && (
        <div className="itinerary" key={route.stops.map((city) => city.id).join('/')}>
          <span className="route-signal" aria-hidden="true">
            <Icon name="route" />
          </span>
          <h3>
            {route.legs.length
              ? route.km.toLocaleString('ru') + ' км по прямой'
              : 'Старт в городе ' + route.stops[0].name}
          </h3>
          <p>
            {route.legs.length
              ? autoDays
                ? 'Подбор по жанру, расстоянию и концертам на ' + autoDays + ' дней.'
                : 'После каждой остановки выбран ближайший из оставшихся городов.'
              : 'Добавьте ещё город для расчёта.'}
          </p>
          {route.legs.length > 0 && (
            <>
              <button className="action" aria-expanded={travel} onClick={() => setTravel(!travel)}>
                {travel ? 'Скрыть переезды' : 'Рассчитать переезды'}
              </button>
              {travel && (
                <Suspense fallback={<p>Загружаем переезды…</p>}>
                  <TourTravel key={route.stops.map((s) => s.id).join(',')} stops={route.stops} />
                </Suspense>
              )}
              <TourShare key={ids.join(',') + genre} ids={ids} genre={genre} days={autoDays} />
              <button
                className="action"
                onClick={() => downloadPoster(route, genre).catch(() => setFailed(true))}
              >
                Скачать афишу PNG
              </button>
              {failed && (
                <p role="alert">Не удалось создать афишу. Скопируйте ссылку на маршрут.</p>
              )}
            </>
          )}
          <ol>
            {route.stops.map((city, i) => {
              const local = autoDays
                ? support(city.id, genre)
                : bands.filter((b) => b.cityId === city.id && (!genre || b.genre === genre));
              return (
                <li key={city.id}>
                  <strong>{city.name}</strong>
                  <small>
                    {i
                      ? Math.round(route.legs[i - 1].km).toLocaleString('ru') +
                        ' км по прямой от предыдущего города'
                      : 'Начало маршрута'}
                  </small>
                  {shows
                    .find((s) => s.city.id === city.id)
                    ?.events.slice(0, 2)
                    .map((event) => (
                      <small key={event.id}>
                        <a href={event.sourceUrl} target="_blank" rel="noreferrer">
                          {event.date.split('-').reverse().slice(0, 2).join('.')} · {event.title}
                        </a>
                      </small>
                    ))}
                  {local.length ? (
                    <details>
                      <summary>На разогрев · {local.length}</summary>
                      {local.map((b) => (
                        <div key={b.id}>
                          <span>{b.name}</span>
                          {autoDays && (
                            <small>
                              {b.genre === genre ? 'Тот же жанр' : 'Близкий жанр'} · {city.name}
                            </small>
                          )}
                          <Booking name={b.name} city={city.name} />{' '}
                          {contactHref(b.bookingContact) && (
                            <a
                              href={contactHref(b.bookingContact)}
                              target="_blank"
                              rel="noreferrer"
                              aria-label={'Написать группе ' + b.name}
                            >
                              Написать ↗
                            </a>
                          )}
                        </div>
                      ))}
                    </details>
                  ) : (
                    <p>В каталоге пока нет групп выбранного жанра.</p>
                  )}
                </li>
              );
            })}
          </ol>
        </div>
      )}
    </section>
  );
}
