import { Authors, Mark, Studio, Wordmark } from './Brand';
import { story } from './camera';
import { GENRES } from '../lib/data';
import { guests, lead, styles, type Scene } from './timeline';
import { Sleeve } from '../ArtistShelf';
import Icon from '../Icon';

const plural = new Intl.PluralRules('ru');
const count = (n: number) =>
  n +
  ' ' +
  ({ one: 'группа', few: 'группы', many: 'групп' }[plural.select(n) as 'one' | 'few' | 'many'] ||
    'групп');

export function Captions({ scene }: { scene: Scene }) {
  if (scene === 'studio')
    return (
      <div className="studio-credit">
        <Mark />
        <Studio />
        <Authors />
        <small>представляют</small>
      </div>
    );
  if (scene === 'final')
    return (
      <div className="end-credit">
        <Mark />
        <h2>
          Звукорбита<span>.</span>
        </h2>
        <p>Музыка. Карта. Люди.</p>
        <Studio />
      </div>
    );
  if (scene === 'title')
    return (
      <>
        <h2>
          <Wordmark />
        </h2>
        <h3>Музыкальная карта России</h3>
        <p>Слушай город. Находи своих.</p>
      </>
    );
  if (scene === 'west' || scene === 'east') {
    const west = scene === 'west';
    const { city, bands } = west ? story.west : story.east;
    const lineup = bands.filter((b) => b.verified);
    const across =
      story.west.city.name === 'Калининград' &&
      story.east.city.name === 'Владивосток' &&
      lineup.length > 0;
    return (
      <>
        <h2>
          {west ? (
            <>
              У каждого города —
              <br />
              <em>свой звук</em>
            </>
          ) : across ? (
            <>
              От Калининграда
              <br />
              <em>до Владивостока</em>
            </>
          ) : (
            'От города к городу'
          )}
        </h2>
        <p className="place-credit">
          <Icon name="pin" />
          {city.name} · {count(lineup.length)}
        </p>
        <ul className="lineup">
          {lineup.slice(0, 3).map((b) => (
            <li key={b.id}>
              <Sleeve band={b} />
              <strong>{b.name}</strong>
              <span>{GENRES[b.genre][0]}</span>
            </li>
          ))}
        </ul>
      </>
    );
  }
  if (scene === 'region')
    return (
      <>
        <h2>
          Открой музыку
          <br />
          <em>своего региона</em>
        </h2>
        <p>Жанры · Стриминги · Контакты</p>
        {lead && (
          <div className="artist-credit">
            <Sleeve band={lead} />
            <div>
              <strong>{lead.name}</strong>
              <span>
                {[
                  GENRES[lead.genre][0],
                  lead.links.bandcamp && 'Bandcamp',
                  lead.bookingContact && 'Связаться',
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </span>
            </div>
          </div>
        )}
      </>
    );
  if (scene === 'tour')
    return (
      <>
        <h2>
          От музыки —
          <br />
          <em>к встречам</em>
        </h2>
        <p>Планируй туры. Находи артистов.</p>
        <div className="tour-credit">
          <strong>
            {story.west.city.name} → {story.east.city.name}
          </strong>
          <span>По воздуху · {story.route.km.toLocaleString('ru')} км</span>
          {guests.length > 0 && <span>На разогрев · {guests.map((b) => b.name).join(', ')}</span>}
        </div>
      </>
    );
  const style = styles[scene === 'genre' ? 0 : 1] ?? styles[0];
  return (
    <>
      <h2>
        Найди <em>свой жанр</em>
      </h2>
      {style && (
        <>
          <h3 className="genre-credit">{GENRES[style.genre][0]}</h3>
          <ol className="lineup">
            {style.rows.slice(0, 3).map(({ city, bands }, i) => (
              <li key={city.id}>
                <b>0{i + 1}</b>
                <strong>{city.name}</strong>
                <span>{count(bands.length)}</span>
              </li>
            ))}
          </ol>
        </>
      )}
    </>
  );
}
