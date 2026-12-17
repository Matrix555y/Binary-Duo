import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import BandCard, { type ConcertLinks } from './BandCard';
import { bands, type Band } from './lib/data';
import { venueOf, type Destination } from './city/venues';
import Icon from './Icon';
import {
  concertCount,
  concertTitle,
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
      <h2 id="concert-heading">Концерты</h2>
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
                  <small className="gig-name">{concertTitle(events[0], city.name)}</small>
                  <small>
                    {events[0].today ? 'Сегодня · ' : ''}
                    {events[0].time} · {events[0].venue}
                  </small>
                </span>
                {events.length > 1 ? <b>{concertCount(events.length)}</b> : <Icon name="arrow" />}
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
          : 'По данным площадок и билетных сервисов.'}
      </p>
    </section>
  );
}

export function ConcertPopup({
  concertLinks,
  listing,
  close,
  openMap,
}: {
  concertLinks: ConcertLinks;
  listing: ConcertCity;
  close(): void;
  openMap(destination: Destination): void;
}) {
  const dialog = useRef<HTMLDialogElement>(null);
  const [artist, setArtist] = useState<Band>();
  const trigger = useRef<HTMLButtonElement | null>(null);
  const back = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (artist) {
      dialog.current!.scrollTop = 0;
      back.current?.focus();
    } else if (trigger.current) {
      trigger.current.focus();
      trigger.current = null;
    }
  }, [artist]);

  function returnToEvents() {
    if (artist) setArtist(undefined);
    else close();
  }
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
      aria-label={artist?.name}
      aria-labelledby={artist ? undefined : 'concert-city'}
      aria-describedby={artist ? undefined : 'concert-info'}
      onCancel={(event) => {
        event.preventDefault();
        returnToEvents();
      }}
      onClick={(event) => {
        if (event.target === event.currentTarget) returnToEvents();
      }}
    >
      {artist && (
        <div className="dialog-body">
          <button ref={back} className="list-return" onClick={returnToEvents}>
            ← Афиша · {listing.city.name}
          </button>
          <BandCard
            band={artist}
            concertLinks={{
              source: concertLinks.source,
              openConcert(next) {
                setArtist(undefined);
                concertLinks.openConcert(next);
              },
            }}
          />
        </div>
      )}
      <div className="dialog-body" hidden={!!artist}>
        <div className="dialog-title">
          <div>
            <h2 id="concert-city">{listing.city.name}</h2>
            <p id="concert-info" className="concert-meta">
              {concertCount(listing.events.length)} · Местное время
            </p>
          </div>
          <button className="action icon-button" onClick={close} aria-label="Закрыть афишу">
            <Icon name="close" />
          </button>
        </div>
        <ol className="concert-events">
          {listing.events.map((event) => (
            <li key={event.id}>
              <time dateTime={event.startsAt}>
                <Icon name="calendar" /> {event.today ? 'Сегодня' : labelDate(event.date)} ·{' '}
                {event.time}
              </time>
              <div>
                <h3>{concertTitle(event, listing.city.name)}</h3>
                {event.performer &&
                  !event.title.toLowerCase().includes(event.performer.toLowerCase()) && (
                    <p>В афише артиста · {event.performer}</p>
                  )}
                <p>{event.venue}</p>
                {event.bandIds?.map((id) => {
                  const band = bands.find((b) => b.id === id && b.verified);
                  return (
                    band && (
                      <button
                        className="action concert-artist"
                        aria-label={'Об артисте · ' + band.name}
                        key={id}
                        onClick={(e) => {
                          trigger.current = e.currentTarget;
                          setArtist(band);
                        }}
                      >
                        <Icon name="music" />
                        {concertTitle(event, listing.city.name) === band.name &&
                        event.bandIds?.length === 1
                          ? 'Об артисте'
                          : band.name}
                        <Icon name="arrow" />
                      </button>
                    )
                  );
                })}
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
                    Весь тур ↗
                  </a>
                )}
                <a
                  href={event.eventUrl || event.sourceUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  aria-label={'Открыть источник: ' + event.title}
                >
                  Сайт события <span aria-hidden="true">↗</span>
                </a>
              </div>
            </li>
          ))}
        </ol>
      </div>
    </dialog>
  );
}
