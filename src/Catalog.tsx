import CatalogLink from './CatalogLink';
import AddBand from './AddBand';
import Icon from './Icon';
import BandCard from './BandCard';
import { bands, byCity, cities, GENRES, type Genre, type Band } from './lib/data';

interface Props {
  regionPoint?: { lat: number; lon: number };
  playNearby(id: string): void;
  canPlay: boolean;
  genre: string;
  cityId: string;
  region: string;
  catalog?: Band[];
  query: string;
  clearGenre(): void;
  clearQuery(): void;
  selectCity(id: string): void;
  selectRegion(name: string): void;
  clear(): void;
}
export default function Catalog({
  regionPoint,
  playNearby,
  canPlay,
  genre,
  cityId,
  region,
  catalog = bands,
  query,
  clearGenre,
  clearQuery,
  selectCity,
  selectRegion,
  clear,
}: Props) {
  const city = cities.find((c) => c.id === cityId);
  const ranking = byCity(catalog, genre);
  const groups = ranking.filter((x) => (city ? x.city.id === cityId : x.city.region === region));
  const count = ranking.reduce((sum, x) => sum + x.bands.length, 0);
  const origin = city || cities.find((c) => c.region === region) || regionPoint;
  const nearby: string[] = [];
  if (!groups.length && origin) {
    const rad = Math.PI / 180;
    const distance = (c: (typeof cities)[number]) =>
      Math.sin(((c.lat - origin.lat) * rad) / 2) ** 2 +
      Math.cos(c.lat * rad) *
        Math.cos(origin.lat * rad) *
        Math.sin(((c.lon - origin.lon) * rad) / 2) ** 2;
    for (const { city: other } of [...ranking].sort(
      (a, b) => distance(a.city) - distance(b.city)
    )) {
      if (other.region !== (city?.region || region) && !nearby.includes(other.region))
        nearby.push(other.region);
      if (nearby.length === 3) break;
    }
  }
  const reset =
    genre || query ? (
      <div className="filter-recovery">
        {genre && (
          <button className="action" onClick={clearGenre}>
            Показать все жанры
          </button>
        )}
        {query && (
          <button className="action" onClick={clearQuery}>
            Очистить запрос
          </button>
        )}
      </div>
    ) : null;
  return (
    <section className="catalog" key={cityId || region || 'all'}>
      {(query || genre) && (
        <button
          className="catalog-reset"
          onClick={() => {
            clearGenre();
            clearQuery();
            clear();
          }}
        >
          <span>
            {genre ? GENRES[genre as Genre]?.[0] : 'Поиск'} · {count} из {bands.length}
          </span>
          <strong>Все группы ×</strong>
        </button>
      )}
      {city || region ? (
        <>
          <button className="back" aria-label="Все города" onClick={clear}>
            Все города
          </button>
          <span className="crumb"> / {city?.name || region}</span>
          <h2>{city?.name || region}</h2>
          {city && (
            <a
              className="band-link"
              href={'https://yandex.ru/maps/?ll=' + city.lon + ',' + city.lat + '&z=13'}
              target="_blank"
              rel="noreferrer"
            >
              Улицы города ↗
            </a>
          )}
          {city && (
            <a
              className="band-link"
              href={'https://yandex.ru/maps/?rtext=~' + city.lat + ',' + city.lon}
              target="_blank"
              rel="noreferrer"
            >
              Маршрут до центра ↗
            </a>
          )}
          {city && (
            <button className="action" disabled={!canPlay} onClick={() => playNearby(city.id)}>
              <Icon name="sound" />
              Звук города
            </button>
          )}
          {city && <CatalogLink city={city.id} genre={genre} />}
          {city && (
            <button className="region-link" onClick={() => selectRegion(city.region)}>
              {city.region} ↗
            </button>
          )}
          {!groups.length && (
            <div className="empty">
              <Icon name="orbit" /> <br />
              {genre
                ? 'Здесь пока нет групп выбранного жанра.'
                : 'В этой части карты пока нет записей по вашему выбору.'}
              {reset}
              {nearby.length > 0 && (
                <div className="suggestions">
                  <p>Ближайшие регионы с группами</p>
                  {nearby.map((name) => (
                    <button key={name} onClick={() => selectRegion(name)}>
                      {name} ↗
                    </button>
                  ))}
                </div>
              )}
            </div>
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
          <h2>{query ? 'Результаты поиска' : 'Музыкальная карта России'}</h2>
          <p className="summary" role="status">
            <span>
              Городов · <b key={ranking.length}>{ranking.length}</b>
            </span>
            <span>
              Групп · <b key={count}>{count}</b>
            </span>
          </p>
          {!ranking.length && (
            <div className="empty">
              <Icon name="search" />
              <br />
              Совпадений пока нет. Измените жанр или запрос.
              {reset}
            </div>
          )}
          <AddBand />
          {ranking.map((x) => (
            <div className="city-result" key={x.city.id}>
              <button className="row" onClick={() => selectCity(x.city.id)}>
                {x.city.name}
                <span className="rank">
                  <i
                    aria-hidden="true"
                    style={{ width: (x.bands.length / ranking[0].bands.length) * 92 + 'px' }}
                  />
                  <b>{x.bands.length}</b>
                </span>
              </button>
              {query && <p className="city-matches">{x.bands.map((b) => b.name).join(' · ')}</p>}
            </div>
          ))}
        </>
      )}
    </section>
  );
}
