import { useRef, type PointerEvent } from 'react';
import { Like, SearchLinks } from './Favorites';
import { Sleeve } from './ArtistShelf';
import CatalogLink from './CatalogLink';
import Icon from './Icon';
import { bandConcerts, type Listing, type ConcertCity } from './lib/concerts';
import { contactHref } from './lib/contact';
import { cities, GENRES, type Band } from './lib/data';

const linkNames = {
  bandcamp: 'Bandcamp',
  yandexMusic: 'Яндекс Музыка',
  vkMusic: 'VK Музыка',
  youtube: 'YouTube',
  spotify: 'Spotify',
  vk: 'ВКонтакте',
  telegram: 'Telegram',
  website: 'Сайт',
  instagram: 'Instagram',
  community: 'Сообщество Bandcamp',
} as const;

export interface ConcertLinks {
  source?: Listing[];
  openConcert(listing: ConcertCity): void;
}

const concertDate = new Intl.DateTimeFormat('ru', {
  day: 'numeric',
  month: 'long',
  year: 'numeric',
  timeZone: 'UTC',
});

export default function BandCard({
  band,
  focus,
  concertLinks,
}: {
  band: Band;
  focus?: () => void;
  concertLinks?: ConcertLinks;
}) {
  const upcoming =
    concertLinks && band.verified ? bandConcerts(band.id, Date.now(), concertLinks.source) : [];
  const glow = useRef<HTMLSpanElement>(null);
  function follow(event: PointerEvent<HTMLElement>) {
    if (event.pointerType !== 'mouse' || matchMedia('(prefers-reduced-motion: reduce)').matches)
      return;
    const rect = event.currentTarget.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    event.currentTarget.style.transform =
      'perspective(760px) rotateX(' + -y * 4 + 'deg) rotateY(' + x * 5 + 'deg)';
    if (glow.current)
      glow.current.style.transform =
        'translate3d(' +
        (event.clientX - rect.left - 95) +
        'px, ' +
        (event.clientY - rect.top - 95) +
        'px, 0)';
  }
  return (
    <article
      className="band-card"
      onPointerMove={follow}
      onPointerLeave={(event) => {
        event.currentTarget.style.transform = '';
      }}
    >
      <span className="card-glow" ref={glow} aria-hidden="true" />
      <Sleeve band={band} />
      <Like item={{ kind: 'band', id: 'band:' + band.id, name: band.name }} />
      <p className="genre">
        <i style={{ background: GENRES[band.genre][1] }} />
        {cities.find((city) => city.id === band.cityId)?.name} · {GENRES[band.genre][0]}
        {band.formedYear && ' · с ' + band.formedYear}
      </p>
      <h3>
        {focus ? (
          <button onClick={focus} aria-label={'Подробнее · ' + band.name}>
            {band.name} <Icon name="arrow" />
          </button>
        ) : (
          band.name
        )}
      </h3>
      <p className="band-bio">{band.description}</p>
      {!band.verified && <small className="crumb">Данные ожидают проверки команды</small>}
      <div className="band-services">
        {Object.entries(linkNames).map(([key, title]) => {
          const url = band.links[key as keyof typeof linkNames];
          return (
            url && (
              <a className="band-link" key={key} href={url} target="_blank" rel="noreferrer">
                {concertLinks &&
                  ['bandcamp', 'yandexMusic', 'vkMusic', 'youtube', 'spotify'].includes(key) && (
                    <Icon name="music" />
                  )}
                {title}
              </a>
            )
          );
        })}
      </div>
      {contactHref(band.bookingContact) && (
        <a
          className="contact band-link"
          href={contactHref(band.bookingContact)}
          target="_blank"
          rel="noreferrer"
        >
          <Icon name="arrow" /> Написать группе
        </a>
      )}
      <details className="find-track">
        <summary>Найти музыку</summary>
        <SearchLinks name={band.name} />
      </details>
      {concertLinks && upcoming.length > 0 && (
        <section className="band-concerts">
          <h4>{upcoming.length === 1 ? 'Ближайший концерт' : 'Ближайшие концерты'}</h4>
          {upcoming.map((listing) => {
            const event = listing.events[0];
            return (
              <button
                className="action"
                key={event.id}
                onClick={() => concertLinks.openConcert(listing)}
              >
                <span>
                  {listing.city.name}
                  <time dateTime={event.startsAt}>
                    {concertDate.format(new Date(event.date))} · {event.time}
                  </time>
                </span>
                <Icon name="arrow" />
              </button>
            );
          })}
        </section>
      )}
      <div className="band-utilities">
        <CatalogLink band={band.id} />
        {band.sourceUrl && (
          <a className="source" href={band.sourceUrl} target="_blank" rel="noreferrer">
            Источник ↗
          </a>
        )}
      </div>
    </article>
  );
}
