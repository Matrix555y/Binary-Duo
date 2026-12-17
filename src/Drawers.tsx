import { useCallback, useEffect, useRef, useState, type ReactNode } from 'react';

export function useDrawer(label: string) {
  const [folded, setFolded] = useState(false);
  const [peek, setPeek] = useState(false);
  const timer = useRef<number>();
  const cancel = () => window.clearTimeout(timer.current);
  useEffect(() => cancel, []);
  const pin = useCallback(() => {
    cancel();
    setPeek(false);
    setFolded(false);
  }, []);
  const leave = () => {
    cancel();
    timer.current = window.setTimeout(() => setPeek(false), 260);
  };
  const hold = { onMouseEnter: cancel, onMouseLeave: leave, onFocus: pin };
  const state = folded ? ' tucked' + (peek ? ' peeking' : '') : '';
  const grip = (
    <button
      type="button"
      className={'drawer-edge' + state}
      aria-label={(folded ? 'Закрепить ' : 'Скрыть ') + label}
      title={(folded ? 'Закрепить ' : 'Скрыть ') + label}
      aria-expanded={!folded || peek}
      onPointerEnter={(e) => {
        if (folded && e.pointerType === 'mouse') {
          cancel();
          timer.current = window.setTimeout(() => setPeek(true), 160);
        }
      }}
      onPointerLeave={leave}
      onClick={() => {
        if (folded) pin();
        else {
          cancel();
          setFolded(true);
        }
      }}
    >
      <svg viewBox="0 0 20 20" aria-hidden="true">
        <path
          d="m8 5 5 5-5 5"
          fill="none"
          stroke="currentColor"
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth="2"
        />
      </svg>
    </button>
  );
  return { state, grip, pin, hold };
}

export function Tools({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const close = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) ref.current.open = false;
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && ref.current?.open) {
        ref.current.open = false;
        ref.current.querySelector('summary')?.focus();
      }
    };
    document.addEventListener('pointerdown', close);
    document.addEventListener('focusin', close);
    document.addEventListener('keydown', escape);
    return () => {
      document.removeEventListener('pointerdown', close);
      document.removeEventListener('focusin', close);
      document.removeEventListener('keydown', escape);
    };
  }, []);
  return (
    <details className="atlas-tools" ref={ref}>
      <summary className="action" aria-label="Ещё" title="Ещё">
        <svg viewBox="0 0 24 24" width="22" fill="currentColor" aria-hidden="true">
          {[5, 12, 19].map((x) => (
            <circle key={x} cx={x} cy="12" r="2" />
          ))}
        </svg>
      </summary>
      <div
        onClick={(e) => {
          if ((e.target as Element).closest('button') && ref.current) ref.current.open = false;
        }}
      >
        {children}
      </div>
    </details>
  );
}
