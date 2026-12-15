// Render the offline presentation frame by frame so slow WebGL cannot drop the musical cues.
import { chromium } from 'playwright-core';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { mkdir } from 'node:fs/promises';
const fps = 24,
  seconds = (14 * 4 * 60) / 72;
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
});
await mkdir('demo/show', { recursive: true });
const encoder = spawn(
  process.env.FFMPEG || 'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    'image2pipe',
    '-vcodec',
    'mjpeg',
    '-framerate',
    String(fps),
    '-i',
    'pipe:0',
    '-i',
    'preview/show.wav',
    '-c:v',
    'libx264',
    '-preset',
    'veryfast',
    '-crf',
    '17',
    '-pix_fmt',
    'yuv420p',
    '-c:a',
    'aac',
    '-b:a',
    '192k',
    '-movflags',
    '+faststart',
    '-shortest',
    'demo/show/zvukorbita.mp4',
  ],
  { stdio: ['pipe', 'ignore', 'inherit'], windowsHide: true }
);
const finished = once(encoder, 'close');
try {
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 }, offline: true });
  page.on('pageerror', (e) => console.error(e.message));
  await page.goto(pathToFileURL(resolve('preview/index.html')).href + '#intro');
  await page.locator('.opening').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.opening').waitFor({ state: 'detached' });
  await page.getByRole('button', { name: 'Карта', exact: true }).click();
  await page.getByRole('button', { name: 'Презентация', exact: true }).waitFor();
  await page.getByRole('button', { name: 'Быстрые команды' }).click();
  const start = page.getByRole('button', { name: 'Презентация без звука' });
  await start.waitFor();
  await page.addStyleTag({ content: '.show-controls{display:none!important}' });
  await page.evaluate(() => {
    const now = performance.now.bind(performance);
    window.addEventListener(
      'click',
      () => {
        const origin = now();
        window.frameTime = 0;
        performance.now = () => origin + window.frameTime;
      },
      { once: true, capture: true }
    );
  });
  await start.click();
  await page.locator('.presentation').waitFor();
  for (let i = 0; i < Math.ceil((seconds + 5) * fps); i++) {
    await page.evaluate(
      (t) =>
        new Promise((resolve) => {
          window.frameTime = t;
          requestAnimationFrame(() => requestAnimationFrame(() => resolve()));
        }),
      (1000 * i) / fps
    );
    const jpg = await page.screenshot({ type: 'jpeg', quality: 94 });
    if (!encoder.stdin.write(jpg)) await once(encoder.stdin, 'drain');
    if (i % (fps * 5) === 0) console.log(i / fps, 's');
  }
  encoder.stdin.end();
  if ((await finished)[0] !== 0) throw Error('FFmpeg failed');
} finally {
  encoder.stdin.end();
  await browser.close();
}
