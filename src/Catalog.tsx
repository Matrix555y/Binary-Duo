import CatalogLink from './CatalogLink';
import AddBand from './AddBand';
import Icon from './Icon';
import BandCard, { type ConcertLinks } from './BandCard';
import { bands, byCity, cities, GENRES, type Genre, type Band } from './lib/data';

interface Props {
  concertLinks: ConcertLinks;
  selected?: Band;
  openBand(b: Band): void;
  backToList(): void;
  filtered: boolean;
  resetFilters(): void;
  openMap(destination: import('./city/venues').Destination): void;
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
  openMap,
  selected,
  concertLinks,
  openBand,
  backToList,
  filtered,
  resetFilters,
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
    genre || query || filtered ? (
      <div className="filter-recovery">
        {filtered && (
          <button className="action" onClick={resetFilters}>
            Сбросить фильтры
          </button>
        )}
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
    <section
      className={selected ? 'catalog focused-artist' : 'catalog'}
      key={cityId || region || 'all'}
    >
      {selected && (
        <>
          <button className="list-return" onClick={backToList}>
            ← К списку групп
          </button>
          <BandCard band={selected} concertLinks={concertLinks} />
        </>
      )}
      {!selected && (query || genre) && (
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
          {selected && <span className="crumb"> / {city?.name || region}</span>}
          {!selected && <h2>{city?.name || region}</h2>}
          <div className="local-actions">
            {city && (
              <button className="action" onClick={() => openMap({ city })}>
                <Icon name="pin" /> Открыть на реальной карте
              </button>
            )}
            {city && (
              <button className="action" disabled={!canPlay} onClick={() => playNearby(city.id)}>
                <Icon name="sound" />
                Звук города
              </button>
            )}
            {city && <CatalogLink city={city.id} genre={genre} />}
          </div>
          {city && city.name !== city.region && (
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
          {!selected &&
            groups.map((x) => (
              <section key={x.city.id}>
                {!city && (
                  <button className="row" onClick={() => selectCity(x.city.id)}>
                    {x.city.name}
                    <b>{x.bands.length}</b>
                  </button>
                )}
                {x.bands.map((b) => (
                  <BandCard key={b.id} band={b} focus={() => openBand(b)} />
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
          {filtered && (
            <button className="list-return" onClick={resetFilters}>
              Сбросить фильтры ×
            </button>
          )}
          <div className="rank-title">Города по числу групп</div>
          {ranking.map((x, index) => (
            <div className="city-result" key={x.city.id}>
              <button className="row" onClick={() => selectCity(x.city.id)}>
                <span className="rank-name">
                  <i aria-hidden="true">{String(index + 1).padStart(2, '0')}</i>
                  {x.city.name}
                </span>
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
          <AddBand />
        </>
      )}
    </section>
  );
}
