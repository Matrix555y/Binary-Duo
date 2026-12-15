import type { SVGProps } from 'react';
const paths = {
  heart: <path d="M12 20.5 3.8 12A5.5 5.5 0 0 1 12 4.8 5.5 5.5 0 0 1 20.2 12Z" />,
  search: (
    <>
      <circle cx="10.8" cy="10.8" r="5.8" />
      <path d="m15 15 4 4" />
    </>
  ),
  orbit: (
    <>
      <circle cx="12" cy="12" r="6" />
      <ellipse cx="12" cy="12" rx="11" ry="4" transform="rotate(-31 12 12)" />
    </>
  ),
  play: <path d="m9 5 11 7-11 7z" />,
  stop: <rect x="7" y="7" width="10" height="10" rx="1" />,
  sun: (
    <>
      <circle cx="12" cy="12" r="4" />
      <path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2" />
    </>
  ),
  moon: <path d="M20 15a9 9 0 0 1-11-11 9 9 0 1 0 11 11Z" />,
  sound: (
    <>
      <path d="M4 10v4h3l4 4V6l-4 4zm11-2a6 6 0 0 1 0 8m3-11a10 10 0 0 1 0 14" />
    </>
  ),
  mute: <path d="M4 10v4h3l4 4V6l-4 4zm11 0 5 5m0-5-5 5" />,
  next: <path d="m7 6 8 6-8 6zm10 0v12" />,
  arrow: <path d="M5 12h14m-6-6 6 6-6 6" />,
  close: <path d="m6 6 12 12M18 6 6 18" />,
  mic: <path d="M9 5a3 3 0 0 1 6 0v6a3 3 0 0 1-6 0zM5 10v1a7 7 0 0 0 14 0v-1m-7 8v4" />,
  calendar: <path d="M4 5h16v15H4zM8 3v4m8-4v4M4 10h16m-12 5h3m3 0h2" />,
  route: (
    <>
      <circle cx="6" cy="6" r="2" />
      <circle cx="18" cy="18" r="2" />
      <path d="M8 6h7a3 3 0 0 1 0 6H9a3 3 0 0 0 0 6h7" />
    </>
  ),
  record: (
    <>
      <circle cx="12" cy="12" r="9" />
      <circle cx="12" cy="12" r="5.5" />
      <circle cx="12" cy="12" r="1" />
    </>
  ),
  home: <path d="m4 10 8-7 8 7v9h-5v-6H9v6H4z" />,
  plus: <path d="M5 12h14M12 5v14" />,
  minus: <path d="M5 12h14" />,
  pause: <path d="M9 5v14m6-14v14" />,
  spin: <path d="M19 10a7 7 0 1 0 0 4m0-7v4h-4" />,
};
export default function Icon({
  name,
  ...props
}: SVGProps<SVGSVGElement> & { name: keyof typeof paths }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    >
      {paths[name]}
    </svg>
  );
}
