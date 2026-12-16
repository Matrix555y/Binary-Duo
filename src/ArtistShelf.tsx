import { useId } from 'react';
import { cities, GENRES, type Band } from './lib/data';
import Icon from './Icon';

// Original poster graphics, independent of artist photos or official artwork.
export function Sleeve({ band }: { band: Band }) {
  const key = useId().replaceAll(':', '');
  const seed = [...band.id].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
  const color = GENRES[band.genre][1];
  const second = ['#07ead2', '#9945ff', '#367fff', '#ff5497', '#ffab40'][seed % 5];
  const motif = (seed >>> 4) % 3;
  const sunX = 32 + (seed % 55);
  return (
    <svg
      className="sleeve"
      viewBox="0 0 128 112"
      preserveAspectRatio="xMidYMid slice"
      aria-hidden="true"
    >
      <defs>
        <radialGradient id={key} cx={sunX / 128} cy=".4" r=".72">
          <stop stopColor="#fafff3" />
          <stop offset=".18" stopColor={color} />
          <stop offset=".5" stopColor={second} stopOpacity=".68" />
          <stop offset="1" stopColor="#051028" />
        </radialGradient>
      </defs>
      <path fill="#061432" d="M0 0H128V112H0z" />
      <path fill={'url(#' + key + ')'} d="M0 0H128V112H0z" />
      <g fill="#fff">
        {Array.from({ length: 44 }, (_, i) => (
          <circle
            key={i}
            cx={(i * 173 + seed) % 128}
            cy={(i * i * 31 + seed) % 75}
            r={i % 5 === 0 ? 0.73 : 0.37}
          />
        ))}
      </g>
      {motif === 1 ? (
        <g
          fill="none"
          stroke="#f4ffff"
          strokeWidth=".8"
          transform={'translate(' + sunX + ' 43) rotate(-23)'}
        >
          {Array.from({ length: 10 }, (_, i) => (
            <ellipse
              key={i}
              cx="0"
              cy={i * 4 - 18}
              rx={30 - 0.18 * (i - 4) ** 2}
              ry="11"
              opacity={1 - i * 0.07}
            />
          ))}
        </g>
      ) : motif === 2 ? (
        <g transform={'translate(' + sunX + ' 47)'}>
          <circle cy="-10" r="19" fill="#ffffdd" />
          {Array.from({ length: 7 }, (_, i) => (
            <path
              key={i}
              d={`M-62 ${i * 5 + 30} L0 ${i * 5 - 18} L62 ${i * 5 + 30}`}
              stroke={i % 2 ? color : '#fff'}
              strokeWidth="1.25"
              fill="#05122d"
            />
          ))}
        </g>
      ) : (
        <>
          <circle
            cx={sunX}
            cy="43"
            r="23"
            fill="none"
            stroke="#fff"
            opacity=".8"
            strokeWidth=".7"
          />
          <circle cx={sunX} cy="43" r="13" fill="#060d23" opacity=".92" />
          <ellipse
            cx={sunX}
            cy="43"
            rx="33"
            ry="5"
            fill="none"
            stroke={color}
            strokeWidth="1.4"
            transform={'rotate(-28 ' + sunX + ' 43)'}
          />
        </>
      )}
      {Array.from({ length: 13 }, (_, i) => {
        const d = Array.from({ length: 33 }, (_, j) => {
          const t = ((seed % 10) + j) * 0.31;
          const h =
            65 +
            i * 4 +
            10 * Math.sin(t + i * 0.18) +
            6 * Math.cos(t * 2.7 + i * 0.15) +
            3 * Math.sin(j * 4 + seed);
          return j * 4 + ',' + Math.round(h);
        }).join(' ');
        return (
          <polyline
            key={i}
            points={'0,125 ' + d + ' 128,125'}
            fill="#040d20"
            fillOpacity=".76"
            stroke={i % 4 ? color : second}
            strokeOpacity={1 - i * 0.061}
            strokeWidth=".75"
          />
        );
      })}
    </svg>
  );
}

export function ArtistShelf({
  items,
  open,
  title = 'Откройте артистов',
}: {
  items: Band[];
  open: (b: Band) => void;
  title?: string;
}) {
  if (!items.length) return null;
  return (
    <section className="artist-shelf" aria-label={title}>
      <div className="shelf-label">
        <Icon name="wave" />
        {title}
      </div>
      <div className="shelf-track">
        {items.slice(0, 12).map((b) => (
          <button key={b.id} onClick={() => open(b)} aria-label={'Открыть артиста · ' + b.name}>
            <Sleeve band={b} />
            <span>
              <b>{b.name}</b>
              <small>{cities.find((c) => c.id === b.cityId)?.name}</small>
              <em>{GENRES[b.genre][0]}</em>
            </span>
          </button>
        ))}
      </div>
    </section>
  );
}
