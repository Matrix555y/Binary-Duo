import { lazy, Suspense, useState } from 'react';
import Catalog from './Catalog';
const Globe = lazy(() => import('./Globe').catch(() => ({ default: () => <div className="map-stage"><p className="map-notice">Карта не загрузилась. Каталог доступен справа или ниже. <button className="action" onClick={() => location.reload()}>Повторить</button></p></div> })));
import { GENRES } from './lib/data';
import { useRadio } from './useRadio';
import SearchBox from './SearchBox';
import { useSearch } from './useSearch';
import RadioBar from './RadioBar';

export default function App() {
  const [genre, setGenre] = useState('');
  const [cityId, setCity] = useState('');
  const [region, setRegion] = useState('');
  function selectCity(id: string) { setCity(id); setRegion(''); }
  function selectRegion(name: string) { setRegion(name); setCity(''); }
  const radio = useRadio();
  const search = useSearch();
  return (
    <>
      <Suspense fallback={<div className="map-stage"><p className="map-notice">Загружаем глобус…</p></div>}><Globe bands={search.results} genre={genre} stations={radio.stations} focus={cityId} region={region} onRegion={selectRegion} onCity={selectCity} onStation={radio.play} /></Suspense>

      <header>
        <h1>Музыкальная карта</h1>
        <nav aria-label="Фильтр по жанру">
          <button aria-pressed={!genre} onClick={() => setGenre('')}>Все жанры</button>
          {Object.entries(GENRES).map(([id, [name, color]]) => (
            <button key={id} aria-pressed={genre === id} style={{ '--c': color } as React.CSSProperties} onClick={() => setGenre(id)}>{name}</button>
          ))}
        </nav>
      </header>
      <aside>{!cityId && !region && <SearchBox active={search.query} status={search.status} submit={q=>{selectCity('');search.submit(q);}} />}<Catalog catalog={search.results} genre={genre} cityId={cityId} region={region} selectCity={selectCity} selectRegion={selectRegion} clear={() => selectCity('')} /></aside>
      <RadioBar radio={radio} />
    </>
  );
}
