import { useEffect, useRef, useState } from 'react';

function stored(key: string) {
  try {
    return localStorage.getItem('orbit-' + key);
  } catch {
    return null;
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem('orbit-' + key, value);
  } catch {
    /* Local settings are optional. */
  }
}
export function useStudioPreferences() {
  const [camera, setCamera] = useState(() => {
    const value = stored('camera');
    return value === 'flight' || value === 'still' ? value : 'system';
  });
  function changeCamera(value: string) {
    save('camera', value);
    setCamera(value);
  }
  const [light, setLight] = useState(() => stored('theme') === 'light');
  const [sound, setSound] = useState(() => stored('sound') === 'on');
  const context = useRef<AudioContext>();
  useEffect(() => {
    document.documentElement.dataset.theme = light ? 'light' : 'dark';
    save('theme', light ? 'light' : 'dark');
  }, [light]);
  useEffect(
    () => () => {
      void context.current?.close();
    },
    []
  );
  const audioContext = () => (context.current ??= new AudioContext());
  function tone(enabled = sound, secret = false) {
    if (!enabled || !window.AudioContext) return;
    const audio = audioContext();
    void audio
      .resume()
      .then(() => {
        const now = audio.currentTime;
        (secret ? [220, 330, 440, 660] : [480, 720]).forEach((frequency, i) => {
          const pitch = audio.createOscillator(),
            gain = audio.createGain(),
            start = now + i * 0.055;
          pitch.frequency.value = frequency;
          gain.gain.setValueAtTime(0.034, start);
          gain.gain.exponentialRampToValueAtTime(0.001, start + 0.15);
          pitch.connect(gain);
          gain.connect(audio.destination);
          pitch.onended = () => {
            pitch.disconnect();
            gain.disconnect();
          };
          pitch.start(start);
          pitch.stop(start + 0.16);
        });
      })
      .catch(() => {});
  }
  function toggleSound() {
    save('sound', sound ? 'off' : 'on');
    if (!sound) tone(true);
    setSound(!sound);
  }
  function toggleTheme() {
    const next = !light;
    const apply = () => {
      document.documentElement.dataset.theme = next ? 'light' : 'dark';
      setLight(next);
    };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches)
      document.startViewTransition(apply);
    else apply();
  }
  return { audioContext, light, sound, toggleTheme, toggleSound, tone, camera, changeCamera };
}
