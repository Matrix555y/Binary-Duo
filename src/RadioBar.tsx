import { useRef, useState } from 'react';
import { Like, SearchLinks } from './Favorites';
import Icon from './Icon';
import type { useRadio } from './useRadio';
import { stationCountry } from './lib/radio';
export default function RadioBar({
  radio,
  openStations,
}: {
  radio: ReturnType<typeof useRadio>;
  openStations(): void;
}) {
  const trackDialog = useRef<HTMLDialogElement>(null);
  const [picked, setPicked] = useState({ name: '', station: '' });
  const { station } = radio;
  const country = station ? stationCountry(station.countrycode) : '';
  return (
    <footer className={station ? 'has-station' : ''}>
      <button
        className="radio-title action"
        type="button"
        onClick={openStations}
        aria-haspopup="dialog"
        aria-label="Выбрать радиостанцию"
        title="Выбрать радиостанцию"
      >
        <span className={radio.playing ? 'equalizer playing' : 'equalizer'} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        <span className="radio-title-text">Мировое радио</span>
      </button>
      <div className="radio-info" aria-live="polite">
        {station && (
          <b>
            {station.name.trim()}
            {country && ' · ' + country}
          </b>
        )}
        <span>
          {station
            ? radio.status
            : radio.catalog === 'loading'
              ? 'Обновляем список станций…'
              : radio.stations.length
                ? `Станций ${radio.stations.length} · Стран ${radio.countryCount}${radio.catalog === 'cached' ? ' · сохранено' : ''}`
                : 'Каталог недоступен · попробуйте обновить'}
        </span>
        {radio.playing &&
          (radio.track ? (
            <button
              className="now-playing"
              title={radio.track}
              aria-label={'Найти трек · ' + radio.track}
              onClick={() => {
                setPicked({ name: radio.track, station: station?.name || '' });
                trackDialog.current?.showModal();
              }}
            >
              {radio.track}
            </button>
          ) : (
            <span>Название недоступно</span>
          ))}
      </div>
      {station && (
        <Like
          item={
            radio.track
              ? {
                  kind: 'track',
                  id: 'track:' + radio.track,
                  name: radio.track,
                  station: station.name,
                }
              : { kind: 'station', id: 'station:' + station.stationuuid, name: station.name }
          }
        />
      )}
      <button
        className="primary"
        disabled={!station && !radio.stations.length}
        onClick={radio.active ? radio.stop : () => (station ? radio.play(station) : radio.next())}
      >
        <Icon name={radio.active ? 'stop' : 'play'} />
        {radio.active ? 'Стоп' : 'Слушать'}
      </button>
      {station && (
        <button
          className="action radio-next"
          onClick={radio.next}
          aria-label="Следующая"
          title="Следующая станция"
        >
          <Icon name="next" />
          <span>Следующая</span>
        </button>
      )}
      <dialog ref={trackDialog} className="dialog favorites" aria-labelledby="track-heading">
        <div className="dialog-title">
          <h2 id="track-heading">Найти трек</h2>
          <button
            className="action icon-button"
            aria-label="Закрыть поиск трека"
            onClick={() => trackDialog.current?.close()}
          >
            <Icon name="close" />
          </button>
        </div>
        <article>
          <Like item={{ kind: 'track', id: 'track:' + picked.name, ...picked }} />
          <small>{picked.station}</small>
          <h3>{picked.name}</h3>
          <SearchLinks name={picked.name} />
        </article>
      </dialog>
    </footer>
  );
}
