import Icon from './Icon';
import type { useRadio } from './useRadio';
const names = new Intl.DisplayNames(['ru'], { type: 'region' });
export default function RadioBar({ radio }: { radio: ReturnType<typeof useRadio> }) {
  const { station } = radio;
  const country =
    station && /^[A-Z]{2}$/.test(station.countrycode) ? names.of(station.countrycode) : '';
  return (
    <footer>
      <strong className="radio-title">
        <span className={radio.active ? 'equalizer playing' : 'equalizer'} aria-hidden="true">
          <i />
          <i />
          <i />
          <i />
        </span>
        Мировое радио
      </strong>
      <div className="radio-info" aria-live="polite">
        {station && (
          <b>
            {station.name.trim()}
            {country && ' · ' + country}
          </b>
        )}
        <span>{station ? radio.status : radio.catalogStatus}</span>
      </div>
      <button
        className="primary"
        onClick={radio.active ? radio.stop : () => (station ? radio.play(station) : radio.next())}
      >
        <Icon name={radio.active ? 'stop' : 'play'} />
        {radio.active ? 'Стоп' : 'Слушать'}
      </button>
      {station && (
        <button className="action" onClick={radio.next}>
          <Icon name="next" />
          <span>Следующая</span>
        </button>
      )}
    </footer>
  );
}
