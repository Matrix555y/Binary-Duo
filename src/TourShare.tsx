import { useRef, useState } from 'react';
import { tourUrl } from './lib/tourLink';

export default function TourShare({
  ids,
  genre,
  days,
}: {
  ids: string[];
  genre: string;
  days?: number;
}) {
  const [copied, setCopied] = useState(false);
  const [showUrl, setShowUrl] = useState(false);
  const field = useRef<HTMLInputElement>(null);
  const url = tourUrl(location.href, ids, genre) + (days ? '&window=' + days : '');
  if (location.protocol === 'file:') return null;
  async function copy() {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      setShowUrl(true);
      requestAnimationFrame(() => {
        field.current?.focus();
        field.current?.select();
      });
    }
  }
  return (
    <div className="tour-share">
      <button className="action" onClick={copy}>
        Скопировать ссылку на маршрут
      </button>
      {copied && <span role="status">Ссылка скопирована</span>}
      {showUrl && (
        <input
          aria-label="Ссылка на маршрут"
          ref={field}
          readOnly
          value={url}
          onFocus={(event) => event.currentTarget.select()}
        />
      )}
    </div>
  );
}
