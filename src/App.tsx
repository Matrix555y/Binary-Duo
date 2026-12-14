import { useState } from 'react';
import Catalog from './Catalog';
import Globe from './Globe';
import { bands, GENRES } from './lib/data';
import { useRadio } from './useRadio';
import RadioBar from './RadioBar';

export default function App() {
  const [genre, setGenre] = useState('');
  const [cityId, setCity] = useState('');
  const [region, setRegion] = useState('');
  function selectCity(id: string) { setCity(id); setRegion(''); }
  function selectRegion(name: string) { setRegion(name); setCity(''); }
  const radio = useRadio();
  return (
    <>
      <Globe bands={bands} genre={genre} stations={radio.stations} focus={cityId} region={region} onRegion={selectRegion} onCity={selectCity} onStation={radio.play} />

      <header>
        <h1>Музыкальная карта</h1>
        <nav aria-label="Фильтр по жанру">
          <button aria-pressed={!genre} onClick={() => setGenre('')}>Все жанры</button>
          {Object.entries(GENRES).map(([id, [name, color]]) => (
            <button key={id} aria-pressed={genre === id} style={{ '--c': color } as React.CSSProperties} onClick={() => setGenre(id)}>{name}</button>
          ))}
        </nav>
      </header>
      <aside><Catalog genre={genre} cityId={cityId} region={region} selectCity={selectCity} selectRegion={selectRegion} clear={() => selectCity('')} /></aside>
      <RadioBar radio={radio} />
    </>
  );
}
