import emblem from '../../public/brand/binaryduo.svg?raw';

export function Mark() {
  return <span className="ki" aria-hidden="true" dangerouslySetInnerHTML={{ __html: emblem }} />;
}
export function Authors() {
  return (
    <span className="authors">
      Ковалев Глеб <b>×</b> Иккерт Никита
    </span>
  );
}
export function Studio() {
  return (
    <span className="studio-word">
      Binary<span>DUO</span>
    </span>
  );
}
export function Wordmark() {
  return (
    <span className="orbit-word">
      ЗВУКОРБИТА
      <svg aria-hidden="true" viewBox="0 0 200 75">
        <path d="M6 57C133 -11 213 1 124 72C230 -12 114 -4 6 57" fill="currentColor" />
        <path
          d="M177 0Q176 18 195 19Q176 20 175 39Q174 20 157 19Q175 18 177 0"
          fill="currentColor"
        />
      </svg>
    </span>
  );
}
