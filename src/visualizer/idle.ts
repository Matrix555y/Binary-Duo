export function watchIdle(open: () => void, blocked: () => boolean) {
  let timer: number;
  function reset() {
    clearTimeout(timer);
    timer = window.setTimeout(() => {
      if (
        blocked() ||
        document.hidden ||
        document.querySelector(
          'dialog[open],input:focus,textarea:focus,select:focus,[contenteditable]:focus'
        )
      )
        reset();
      else open();
    }, 10000);
  }
  const events = [
    'pointermove',
    'pointerdown',
    'keydown',
    'wheel',
    'touchstart',
    'focusin',
    'focusout',
    'visibilitychange',
  ];
  events.forEach((e) => document.addEventListener(e, reset, true));
  reset();
  return () => {
    clearTimeout(timer);
    events.forEach((e) => document.removeEventListener(e, reset, true));
  };
}
