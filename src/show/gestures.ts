// Ignore drags, long presses and secondary touches. A vertical swipe exits on release.
export function gestures(root: HTMLElement, advance: () => void, exit: () => void) {
  let down: PointerEvent | undefined,
    tap: PointerEvent | undefined,
    moved = false;
  const distance = (a: PointerEvent, b: PointerEvent) =>
    Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
  function reset() {
    down = tap = undefined;
  }
  function start(e: PointerEvent) {
    if (!e.isPrimary || e.button !== 0 || (e.target as Element).closest('button')) return reset();
    down = e;
    moved = false;
    root.setPointerCapture(e.pointerId);
  }
  function move(e: PointerEvent) {
    if (down && distance(down, e) > 12) moved = true;
  }
  function end(e: PointerEvent) {
    if (!down || down.pointerId !== e.pointerId) return;
    const origin = down;
    down = undefined;
    const dy = Math.abs(e.clientY - origin.clientY);
    if (
      e.pointerType === 'touch' &&
      dy > 78 &&
      dy > 1.6 * Math.abs(e.clientX - origin.clientX) &&
      e.timeStamp - origin.timeStamp < 650
    ) {
      reset();
      exit();
      return;
    }
    if (moved || distance(e, origin) > 12 || e.timeStamp - origin.timeStamp > 400) return reset();
    if (
      tap &&
      tap.pointerType === e.pointerType &&
      e.timeStamp - tap.timeStamp < 430 &&
      distance(tap, e) < 42
    ) {
      reset();
      advance();
    } else tap = e;
  }
  function wheel(e: WheelEvent) {
    e.preventDefault();
    if (!e.ctrlKey && Math.abs(e.deltaY) > (e.deltaMode ? 0 : 3)) exit();
  }
  root.addEventListener('pointerdown', start);
  root.addEventListener('pointermove', move);
  root.addEventListener('pointerup', end);
  root.addEventListener('pointercancel', reset);
  root.addEventListener('wheel', wheel, { passive: false });
  return () => {
    root.removeEventListener('pointerdown', start);
    root.removeEventListener('pointermove', move);
    root.removeEventListener('pointerup', end);
    root.removeEventListener('pointercancel', reset);
    root.removeEventListener('wheel', wheel);
  };
}
