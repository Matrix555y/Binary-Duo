import TourShare from './TourShare';
import Icon from './Icon';
import { contactHref } from './lib/contact';
import { bands, cities } from './lib/data';
import type { Tour } from './lib/tour';
interface Props {
  ids: string[];
  toggle(id: string): void;
  clear(): void;
  genre: string;
  route: Tour;
}
export default function TourPanel({ ids, toggle, genre, route, clear }: Props) {
  return (
    <section className="catalog">
      <h2>План тура</h2>
      <p>
        Выберите старт, затем остальные города на карте или в списке. Жанр меняет подбор разогрева.
      </p>
      <fieldset className="city-picks">
        <legend>Города маршрута</legend>
        {cities.map((c) => (
          <label key={c.id}>
            <input type="checkbox" checked={ids.includes(c.id)} onChange={() => toggle(c.id)} />
            {c.name}
          </label>
        ))}
      </fieldset>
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
              ? 'После каждой остановки выбран ближайший из оставшихся городов.'
              : 'Добавьте ещё город для расчёта.'}
          </p>
          {route.legs.length > 0 && (
            <TourShare key={ids.join(',') + genre} ids={ids} genre={genre} />
          )}
          <ol>
            {route.stops.map((city, i) => {
              const local = bands.filter(
                (b) => b.cityId === city.id && (!genre || b.genre === genre)
              );
              return (
                <li key={city.id}>
                  <strong>{city.name}</strong>
                  <small>
                    {i
                      ? Math.round(route.legs[i - 1].km).toLocaleString('ru') +
                        ' км от предыдущего города'
                      : 'Начало маршрута'}
                  </small>
                  {local.length ? (
                    <details>
                      <summary>На разогрев · {local.length}</summary>
                      {local.map((b) => (
                        <div key={b.id}>
                          <span>{b.name}</span>{' '}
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
