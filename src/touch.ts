import { flushSync } from 'react-dom';
import type { TouchEvent as ReactTouch } from 'react';

type Direction = 'up' | 'down' | 'left' | 'right';
type Actions = Partial<Record<Direction, () => void>>;
const mobile = () => matchMedia('(max-width: 799px), (pointer: coarse)').matches;

// A drag on a grip is explicit. Else let lists scroll to their first row
// before handing a new downward gesture over to the surrounding sheet.
function scrolled(target: Element, root: HTMLElement) {
  if (target.closest('.sheet-toggle,.city-fold,.dialog-title,.player-grip')) return false;
  for (let el: Element | null = target; el; el = el.parentElement) {
    if (el.scrollTop > 1) return true;
    if (el === root) break;
  }
  return false;
}
function start(node: HTMLElement, event: TouchEvent, actions: Actions) {
  if (!mobile() || event.touches.length !== 1 || !(event.target instanceof Element)) return;
  const target = event.target;
  if (
    target.closest('input,textarea,[contenteditable],canvas,.maplibregl-map') ||
    // Touch hit testing can retarget the small city heading to its nearby select.
    // The closed picker still accepts a tap. Only a horizontal drag navigates back.
    (target.closest('select') && !node.matches('.city-heading')) ||
    target.closest('dialog') !== node.closest('dialog')
  )
    return;
  const initial = event.touches[0];
  const canPull = !scrolled(target, node);
  let direction: Direction | undefined;
  let distance = 0;
  const cancel = new AbortController();
  const signal = cancel.signal;
  const animated = !matchMedia('(prefers-reduced-motion: reduce)').matches;
  function finish(apply = false) {
    cancel.abort();
    if (!direction) return;
    const before = node.getBoundingClientRect();
    node.style.removeProperty('translate');
    if (apply) {
      const action = actions[direction];
      if (action) flushSync(action);
    }
    if (!animated) return;
    if (!node.isConnected || !node.offsetHeight) return;
    const after = node.getBoundingClientRect();
    const dx = before.x - after.x,
      dy = before.y - after.y;
    if (Math.abs(dx) + Math.abs(dy) > 1)
      node.animate([{ translate: dx + 'px ' + dy + 'px' }, { translate: '0px 0px' }], {
        duration: 185,
        easing: 'cubic-bezier(.2,.8,.2,1)',
      });
  }
  function move(e: TouchEvent) {
    if (e.touches.length !== 1 || !e.cancelable) {
      finish();
      return;
    }
    const x = e.touches[0].clientX - initial.clientX,
      y = e.touches[0].clientY - initial.clientY;
    if (!direction) {
      if (Math.max(Math.abs(x), Math.abs(y)) < 6) return;
      const next =
        Math.abs(x) > Math.abs(y) * 1.25
          ? x < 0
            ? 'left'
            : 'right'
          : Math.abs(y) > Math.abs(x) * 1.1
            ? y < 0
              ? 'up'
              : 'down'
            : null;
      if (!next || !actions[next] || (next === 'down' && !canPull)) {
        finish();
        return;
      }
      direction = next;
    }
    e.preventDefault();
    const horizontal = direction === 'left' || direction === 'right';
    const sign = direction === 'left' || direction === 'up' ? -1 : 1;
    distance = Math.max(0, sign * (horizontal ? x : y));
    if (animated) {
      const offset = sign * Math.min(100, distance * (direction === 'down' ? 0.76 : 0.36));
      node.style.translate = horizontal ? offset + 'px 0px' : '0px ' + offset + 'px';
    }
  }
  node.addEventListener('touchmove', move, { passive: false, signal });
  node.addEventListener('touchcancel', () => finish(), { signal });
  node.addEventListener(
    'touchend',
    (e) => {
      if (direction && e.cancelable) e.preventDefault();
      finish(distance >= (direction === 'left' || direction === 'right' ? 46 : 30));
    },
    { passive: false, signal }
  );
}
export const swipe = (actions: Actions) => (event: ReactTouch<HTMLElement>) =>
  start(event.currentTarget, event.nativeEvent, actions);

export function installTouch() {
  document.addEventListener(
    'touchstart',
    (event) => {
      const dialog =
        event.target instanceof Element &&
        event.target.closest<HTMLDialogElement>('dialog.dialog[open]');
      if (dialog)
        start(dialog, event, {
          down: () => {
            if (dialog.dispatchEvent(new Event('cancel', { cancelable: true }))) dialog.close();
          },
        });
    },
    { passive: true, capture: true }
  );

  const viewport = window.visualViewport;
  if (!viewport) return;
  const root = document.documentElement;
  let frame = 0;
  function sync() {
    frame = 0;
    if (!viewport) return;
    const editing = document.activeElement?.matches(
      'input:not([type=range]):not([type=checkbox]),textarea,[contenteditable=true]'
    );
    const keyboard =
      editing &&
      mobile() &&
      Math.abs(viewport.scale - 1) < 0.05 &&
      innerHeight - viewport.height > 80;
    root.toggleAttribute('data-keyboard', !!keyboard);
    root.style.setProperty('--visible-top', keyboard ? viewport.offsetTop + 'px' : '0px');
    root.style.setProperty('--visible-height', keyboard ? viewport.height + 'px' : '100dvh');
  }
  const update = () => {
    if (!frame) frame = requestAnimationFrame(sync);
  };
  viewport.addEventListener('resize', update);
  viewport.addEventListener('scroll', update);
  window.addEventListener('resize', update);
  document.addEventListener('focusin', update);
  document.addEventListener('focusout', update);
  sync();
}
