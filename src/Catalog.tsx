import Icon from './Icon';
import BandCard from './BandCard';
import { bands, byCity, cities, type Band } from './lib/data';

interface Props {
  genre: string;
  cityId: string;
  region: string;
  catalog?: Band[];
  selectCity(id: string): void;
  selectRegion(name: string): void;
  clear(): void;
}
export default function Catalog({
  genre,
  cityId,
  region,
  catalog = bands,
  selectCity,
  selectRegion,
  clear,
}: Props) {
  const city = cities.find((c) => c.id === cityId);
  const ranking = byCity(catalog, genre);
  const groups = ranking.filter((x) => (city ? x.city.id === cityId : x.city.region === region));
  const count = ranking.reduce((sum, x) => sum + x.bands.length, 0);
  return (
    <section className="catalog" key={cityId || region || 'all'}>
      {city || region ? (
        <>
          <button className="back" aria-label="Все города" onClick={clear}>
            Все города
          </button>
          <h2>{city?.name || region}</h2>
          {city && (
            <button className="region-link" onClick={() => selectRegion(city.region)}>
              {city.region} ↗
            </button>
          )}
          {!groups.length && (
            <p className="empty">
              <Icon name="orbit" /> <br />
              {genre
                ? 'Здесь пока нет групп выбранного жанра.'
                : 'В этой части карты пока нет записей по вашему выбору.'}
            </p>
          )}
          {groups.map((x) => (
            <section key={x.city.id}>
              {!city && (
                <button className="row" onClick={() => selectCity(x.city.id)}>
                  {x.city.name}
                  <b>{x.bands.length}</b>
                </button>
              )}
              {x.bands.map((b) => (
                <BandCard key={b.id} band={b} />
              ))}
            </section>
          ))}
        </>
      ) : (
        <>
          <h2>Где играют</h2>
          <p className="summary">
            <span>
              Городов · <b key={ranking.length}>{ranking.length}</b>
            </span>
            <span>
              Групп · <b key={count}>{count}</b>
            </span>
          </p>
          {!ranking.length && (
            <p className="empty">
              <Icon name="search" />
              <br />
              Совпадений пока нет. Измените жанр или запрос.
            </p>
          )}
          {ranking.map((x) => (
            <button className="row" key={x.city.id} onClick={() => selectCity(x.city.id)}>
              {x.city.name}
              <span className="rank">
                <i
                  aria-hidden="true"
                  style={{ width: (x.bands.length / ranking[0].bands.length) * 48 + 'px' }}
                />
                <b>{x.bands.length}</b>
              </span>
            </button>
          ))}
        </>
      )}
    </section>
  );
}
