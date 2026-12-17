import { useEffect, useRef } from 'react';
import type { useRadio } from '../useRadio';
import { direct } from './director';
import { demo } from './audio';
import './space.css';

type Props = {
  radio: ReturnType<typeof useRadio>;
  context: () => AudioContext;
  accent: string;
  close: () => void;
};
export default function Overlay(props: Props) {
  const canvas = useRef<HTMLCanvasElement>(null),
    modal = useRef<HTMLDialogElement>(null);
  const latest = useRef(props);
  latest.current = props;
  useEffect(() => {
    const dialog = modal.current!;
    dialog.showModal();
    dialog.focus();
    let meter: AnalyserNode | undefined,
      cleanup = () => {},
      generation = 0;
    function reset() {
      generation++;
      cleanup();
      cleanup = () => {};
      meter?.disconnect();
      meter = undefined;
    }
    async function play(kind: 'demo' | 'mic' | File) {
      const { radio, context } = latest.current;
      if (radio.active) radio.stop();
      reset();
      const key = generation;
      try {
        const ctx = context();
        await ctx.resume();
        if (key !== generation) return;
        const node = ctx.createAnalyser();
        node.fftSize = 2048;
        node.smoothingTimeConstant = 0.48;
        meter = node;
        if (kind === 'mic') {
          const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
          const stop = () => stream.getTracks().forEach((t) => t.stop());
          if (key !== generation) {
            stop();
            return;
          }
          cleanup = stop;
          const input = ctx.createMediaStreamSource(stream);
          input.connect(node);
          cleanup = () => {
            input.disconnect();
            stop();
          };
        } else {
          node.connect(ctx.destination);
          if (kind === 'demo') cleanup = demo(ctx, node);
          else {
            const url = URL.createObjectURL(kind),
              player = new Audio(url);
            cleanup = () => URL.revokeObjectURL(url);
            const input = ctx.createMediaElementSource(player);
            input.connect(node);
            cleanup = () => {
              player.pause();
              input.disconnect();
              player.onended = null;
              player.removeAttribute('src');
              player.load();
              URL.revokeObjectURL(url);
            };
            player.onended = reset;
            await player.play();
          }
        }
      } catch {
        if (key === generation) reset();
      }
    }
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = 'audio/*';
    input.hidden = true;
    input.onchange = () => {
      if (dialog.open && input.files?.[0]) void play(input.files[0]);
      input.value = '';
    };
    input.onclick = (e) => e.stopPropagation();
    dialog.append(input);
    const engine = direct(
      canvas.current!,
      props.accent,
      () => meter,
      () => latest.current.radio
    );
    function key(e: KeyboardEvent) {
      if (e.ctrlKey || e.altKey || e.metaKey || e.key === 'Shift') return;
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      const { radio, close } = latest.current;
      if (e.code === 'ArrowRight' || e.code === 'ArrowLeft')
        engine.step(e.code === 'ArrowRight' ? 1 : -1);
      else if (e.code === 'KeyD') void play('demo');
      else if (e.code === 'KeyM' && e.shiftKey) void play('mic');
      else if (e.code === 'KeyF') {
        input.click();
      } else if (e.code === 'Space' || e.code === 'KeyR') {
        if (meter) {
          reset();
          return;
        }
        reset();
        if (radio.active) radio.stop();
        else if (radio.preferred || radio.station) radio.play((radio.preferred ?? radio.station)!);
        else radio.next();
      } else if (e.code === 'KeyN') {
        reset();
        radio.next();
      } else close();
    }
    function exit() {
      latest.current.close();
    }
    function hide() {
      if (document.hidden) exit();
    }
    window.addEventListener('keydown', key, true);
    document.addEventListener('visibilitychange', hide);
    dialog.addEventListener('wheel', exit);
    return () => {
      window.removeEventListener('keydown', key, true);
      document.removeEventListener('visibilitychange', hide);
      dialog.removeEventListener('wheel', exit);
      reset();
      engine.dispose();
      input.remove();
      dialog.close();
    };
  }, []);
  return (
    <dialog
      ref={modal}
      className="space-view"
      aria-label="Космос. Стрелки переключают сцены, пробел управляет радио, Escape возвращает карту"
      onClick={props.close}
    >
      <canvas ref={canvas} />
      <span className="ambient-notice" hidden role="status">Атмосферный режим</span>
    </dialog>
  );
}
