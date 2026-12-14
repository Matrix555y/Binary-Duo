import { contactHref } from './lib/contact';
import { GENRES, type Band } from './lib/data';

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

export default function BandCard({ band }: { band: Band }) {
  return (
    <article>
      <p className="genre">
        <i style={{ background: GENRES[band.genre][1] }} />
        {GENRES[band.genre][0]}
        {band.formedYear && ' · с ' + band.formedYear}
      </p>
      <h3>{band.name}</h3>
      <p>{band.description}</p>
      <div>
        {Object.entries(linkNames).map(([key, title]) => {
          const url = band.links[key as keyof typeof linkNames];
          return (
            url && (
              <a key={key} href={url} target="_blank" rel="noreferrer">
                {title}
              </a>
            )
          );
        })}
      </div>
      {contactHref(band.bookingContact) && (
        <a
          className="contact"
          href={contactHref(band.bookingContact)}
          target="_blank"
          rel="noreferrer"
        >
          Написать группе ↗
        </a>
      )}
      {band.sourceUrl && (
        <a className="source" href={band.sourceUrl} target="_blank" rel="noreferrer">
          Источник
        </a>
      )}
    </article>
  );
}
