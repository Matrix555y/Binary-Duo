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
  const { station } = radio;
  const country = station ? stationCountry(station.countrycode) : '';
  return (
    <footer>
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
      </div>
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
    </footer>
  );
}
