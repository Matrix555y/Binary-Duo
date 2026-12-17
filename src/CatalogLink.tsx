import { useState } from 'react';
export default function CatalogLink({
  city,
  band,
  genre,
}: {
  city?: string;
  band?: string;
  genre?: string;
}) {
  const [manual, setManual] = useState(false);
  const [copied, setCopied] = useState('');
  const url = new URL(location.href);
  const params = new URLSearchParams();
  if (city) params.set('city', city);
  if (genre) params.set('genre', genre);
  if (band) params.set('band', band);
  url.hash = params.toString();
  if (location.protocol === 'file:') return null;
  return (
    <div className="catalog-link">
      <button
        className="band-link"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url.href);
            setCopied(url.href);
          } catch {
            setManual(true);
          }
        }}
      >
        {copied === url.href ? 'Скопировано' : band ? 'Ссылка на группу' : 'Ссылка на город'}
      </button>
      {manual && (
        <input
          aria-label={band ? 'Адрес группы' : 'Адрес города'}
          value={url.href}
          readOnly
          onFocus={(e) => e.target.select()}
        />
      )}
    </div>
  );
}
