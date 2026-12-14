import { useEffect, useRef, useState } from 'react';
import Catalog from './Catalog';
import Globe from './Globe';
import { bands, GENRES } from './lib/data';
import { loadStations, type Station } from './lib/radio';

export default function App() {
  const [genre, setGenre] = useState('');
  const [cityId, setCity] = useState('');
  const [region, setRegion] = useState('');
  function selectCity(id: string) { setCity(id); setRegion(''); }
  function selectRegion(name: string) { setRegion(name); setCity(''); }
  const [stations, setStations] = useState<Station[]>([]);
  const [radioState, setRadioState] = useState('Ищем радиостанции…');
  const [now, setNow] = useState<Station>();
  const [status, setStatus] = useState('');
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    loadStations().then((s) => { setStations(s); setRadioState(''); })
      .catch(() => setRadioState('Радио сейчас недоступно, карта групп работает'));
  }, []);

  const play = (s: Station) => {
    setNow(s); setStatus('Подключаемся…');
    audio.current!.src = s.url_resolved;
    audio.current!.play().catch(() => setStatus('Станция не отвечает, выберите другую'));
  };
  return (
    <>
      <Globe bands={bands} genre={genre} stations={stations} focus={cityId} region={region} onRegion={selectRegion} onCity={selectCity} onStation={play} />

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
      <footer><strong>◉ Эфир</strong>
        <span>{now ? `${now.name}, ${now.country}. ${status}` : radioState || 'Зелёные точки — живое радио, нажмите на любую'}</span>
        <audio ref={audio} controls hidden={!now} onPlaying={() => setStatus('В эфире')} onError={() => setStatus('Станция не отвечает, выберите другую')} />
      </footer>
    </>
  );
}
