import { useEffect, useRef, useState } from 'react';
import Globe from './Globe';
import { bands, cities, byCity, GENRES, type Genre } from './lib/data';
import { loadStations, type Station } from './lib/radio';

export default function App() {
  const [genre, setGenre] = useState('');
  const [cityId, setCity] = useState('');
  const [stations, setStations] = useState<Station[]>([]);
  const [radioState, setRadioState] = useState('Ищем радиостанции…');
  const [now, setNow] = useState<Station>();
  const [status, setStatus] = useState('');
  const audio = useRef<HTMLAudioElement>(null);

  useEffect(() => {
    loadStations().then((s) => { setStations(s); setRadioState(''); })
      .catch(() => setRadioState('Радио сейчас недоступно, карта групп работает'));
  }, []);
  useEffect(() => {
    const move = (e: PointerEvent) => {
      document.body.style.setProperty('--x', e.clientX + 'px');
      document.body.style.setProperty('--y', e.clientY + 'px');
    };
    addEventListener('pointermove', move);
    return () => removeEventListener('pointermove', move);
  }, []);

  const play = (s: Station) => {
    setNow(s); setStatus('Подключаемся…');
    audio.current!.src = s.url_resolved;
    audio.current!.play().catch(() => setStatus('Станция не отвечает, выберите другую'));
  };
  const city = cities.find((c) => c.id === cityId);
  const top = byCity(bands, genre);
  const list = top.find((x) => x.city.id === cityId)?.bands ?? [];

  return (
    <>
      <Globe bands={bands} genre={genre} stations={stations} focus={cityId} onCity={setCity} onStation={play} />

      <header>
        <h1>Музыкальная карта</h1>
        <nav aria-label="Фильтр по жанру">
          <button aria-pressed={!genre} onClick={() => setGenre('')}>Все жанры</button>
          {Object.entries(GENRES).map(([id, [name, color]]) => (
            <button key={id} aria-pressed={genre === id} style={{ '--c': color } as React.CSSProperties} onClick={() => setGenre(id)}>{name}</button>
          ))}
        </nav>
      </header>
      <aside>
        {city ? (
          <>
            <button className="back" onClick={() => setCity('')}>Все города</button>
            <h2>{city.name}</h2>
            <p>{city.region}</p>
            {!list.length && <p>В этом городе пока нет групп выбранного жанра</p>}
            {list.map((b) => (
              <article key={b.id}>
                <h3>{b.name}</h3>
                <p style={{ color: GENRES[b.genre as Genre][1] }}>{GENRES[b.genre as Genre][0]}</p>
                {([['Слушать', b.yandexMusic], ['ВКонтакте', b.vk], ['Telegram', b.telegram]] as const).map(([t, url]) =>
                  url && <a key={t} href={url} target="_blank" rel="noreferrer">{t}</a>)}
                {b.bookingContact && <p>Для связи: {b.bookingContact}</p>}
              </article>
            ))}
          </>
        ) : (
          <>
            <h2>Где играют</h2>
            {!top.length && <p>Этого жанра пока нет в базе</p>}
            {top.map((x) => <button className="row" key={x.city.id} onClick={() => setCity(x.city.id)}>{x.city.name}<b>{x.bands.length}</b></button>)}
          </>
        )}
      </aside>
      <footer><strong>◉ Эфир</strong>
        <span>{now ? `${now.name}, ${now.country}. ${status}` : radioState || 'Зелёные точки — живое радио, нажмите на любую'}</span>
        <audio ref={audio} controls hidden={!now} onPlaying={() => setStatus('В эфире')} onError={() => setStatus('Станция не отвечает, выберите другую')} />
      </footer>
    </>
  );
}
