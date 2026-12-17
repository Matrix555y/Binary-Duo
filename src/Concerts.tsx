import { useEffect, useRef } from 'react';
import { venueOf, type Destination } from './city/venues';
import Icon from './Icon';
import {
  concertCount,
  concertPeriods,
  tourArtists,
  type ConcertCity,
  type ConcertPeriod,
} from './lib/concerts';

const shortDate = new Intl.DateTimeFormat('ru', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});
const labelDate = (date: string) => shortDate.format(new Date(date));

export function ConcertPanel({
  longRange,
  showAll,
  feeds,
  filter,
  setFilter,
  listing,
  period,
  changePeriod,
  openCity,
}: {
  longRange: boolean;
  showAll(): void;
  feeds: number;
  filter: string;
  setFilter(value: string, exact?: boolean): void;
  listing: ConcertCity[];
  period: ConcertPeriod;
  changePeriod(days: ConcertPeriod): void;
  openCity(id: string): void;
}) {
  const artists = tourArtists(Date.now());
  const count = listing.reduce((total, { events }) => total + events.length, 0);
  return (
    <section className="catalog concert-panel" aria-labelledby="concert-heading">
      <h2 id="concert-heading">Куда на концерт?</h2>
      <p className="concert-meta" aria-live="polite">
        {concertCount(count)} · Городов: {listing.length}
      </p>
      <div className="event-search">
        <input
          type="search"
          className="event-filter"
          placeholder="Артист или город"
          aria-label="Поиск концертов"
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
        />
        {artists.length > 0 && (
          <label className="event-artists" title="Выбрать гастроли артиста">
            <Icon name="ticket" />
            <span>Туры</span>
            <span aria-hidden="true">⌄</span>
            <select
              aria-label="Гастроли артиста"
              value={artists.some(([name]) => name === filter) ? filter : ''}
              onChange={(e) => {
                setFilter(e.target.value, true);
                showAll();
              }}
            >
              <option value="">Все гастроли</option>
              {artists.map(([name, total]) => (
                <option key={name} value={name}>
                  {name} · {concertCount(total)}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      <div className="concert-periods" role="group" aria-label="Период афиши">
        {concertPeriods.map((days) => (
          <button
            key={days}
            className="action"
            aria-pressed={!longRange && period === days}
            onClick={() => changePeriod(days)}
          >
            {days} дней
          </button>
        ))}
        <button className="action" aria-pressed={longRange} onClick={showAll}>
          Все даты
        </button>
      </div>
      {listing.length ? (
        <ul className="concert-cities">
          {listing.map(({ city, events }) => (
            <li key={city.id}>
              <button
                className="row"
                aria-label={[
                  city.name,
                  concertCount(events.length),
                  events[0].title,
                  labelDate(events[0].date),
                  events[0].time,
                  events[0].venue,
                ].join(' · ')}
                onClick={() => openCity(city.id)}
                aria-haspopup="dialog"
              >
                <time className="event-date" dateTime={events[0].date}>
                  <strong>{events[0].date.slice(-2)}</strong>
                  {new Intl.DateTimeFormat('ru', { month: 'short', timeZone: 'UTC' })
                    .format(new Date(events[0].date))
                    .replace('.', '')}
                </time>
                <span>
                  <strong>{city.name}</strong>
                  <small className="gig-name">{events[0].title}</small>
                  <small>
                    {events[0].today ? 'Сегодня · ' : ''}
                    {events[0].time} · {events[0].venue}
                  </small>
                </span>
                <b>{concertCount(events.length)}</b>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="empty">
          {filter.trim()
            ? 'Совпадений нет. Измените запрос или период.'
            : longRange
              ? 'В афише пока нет предстоящих концертов.'
              : period < 30
                ? 'В подборке нет концертов на эти даты. Попробуйте выбрать более длинный период.'
                : 'На ближайшие 30 дней в подборке пока нет концертов.'}
        </p>
      )}
      <p className="concert-checked">
        {feeds
          ? 'Обновлено афиш площадок — ' + feeds + ' из 2. Остальное из подборки.'
          : 'Сохранённая подборка площадок и билетных сервисов.'}
      </p>
    </section>
  );
}

export function ConcertPopup({
  listing,
  close,
  openMap,
}: {
  listing: ConcertCity;
  close(): void;
  openMap(destination: Destination): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    const node = dialog.current!;
    const previous = document.activeElement;
    node.showModal();
    return () => {
      node.close();
      if (previous instanceof HTMLElement) previous.focus({ preventScroll: true });
    };
  }, []);

  return (
    <dialog
      className="dialog concert-popup"
      ref={dialog}
      aria-labelledby="concert-city"
      aria-describedby="concert-info"
      onCancel={(event) => {
        event.preventDefault();
        close();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) close();
      }}
    >
      <div className="dialog-body">
        <div className="dialog-title">
          <div>
            <p className="concert-popup-label">
              <Icon name="calendar" /> Афиша концертов
            </p>
            <h2 id="concert-city">{listing.city.name}</h2>
          </div>
          <button className="action icon-button" onClick={close} aria-label="Закрыть афишу">
            <Icon name="close" />
          </button>
        </div>
        <p id="concert-info" className="concert-meta">
          {concertCount(listing.events.length)} · Местное время
        </p>
        <ol className="concert-events">
          {listing.events.map((event) => (
            <li key={event.id}>
              <time dateTime={event.startsAt}>
                {event.today ? 'Сегодня' : labelDate(event.date)} <span>{event.time}</span>
              </time>
              <div>
                <h3>{event.title}</h3>
                {event.performer &&
                  !event.title.toLowerCase().includes(event.performer.toLowerCase()) && (
                    <p>В афише артиста · {event.performer}</p>
                  )}
                <p>{event.venue}</p>
                {venueOf(listing.city, event.venue) && (
                  <button
                    className="venue-map"
                    onClick={() =>
                      openMap({ city: listing.city, venue: venueOf(listing.city, event.venue) })
                    }
                  >
                    Маршрут
                  </button>
                )}
                {event.eventUrl && (
                  <a
                    className="tour-source"
                    href={event.sourceUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    Расписание тура ↗
                  </a>
                )}
                <a
                  href={event.eventUrl || event.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={'Открыть источник: ' + event.title}
                >
                  На сайте события <span aria-hidden="true">↗</span>
                </a>
              </div>
            </li>
          ))}
        </ol>
        <p className="concert-checked">Расписание и наличие билетов уточняйте у площадки.</p>
      </div>
    </dialog>
  );
}
