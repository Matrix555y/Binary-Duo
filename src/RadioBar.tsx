import type { useRadio } from './useRadio';
const names = new Intl.DisplayNames(['ru'], { type: 'region' });
export default function RadioBar({ radio }: { radio: ReturnType<typeof useRadio> }) {
  const { station } = radio;
  const country =
    station && /^[A-Z]{2}$/.test(station.countrycode) ? names.of(station.countrycode) : '';
  return (
    <footer>
      <strong className="radio-title">
        <i />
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
        className="action"
        onClick={radio.active ? radio.stop : () => (station ? radio.play(station) : radio.next())}
      >
        {radio.active ? 'Стоп' : 'Слушать'}
      </button>
      {station && (
        <button className="action" onClick={radio.next}>
          Следующая
        </button>
      )}
    </footer>
  );
}
