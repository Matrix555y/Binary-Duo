import { mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import assert from 'node:assert/strict';
export async function checkSpace(browser, url, width) {
  const page = await browser.newPage({
    viewport: { width, height: width === 375 ? 812 : 900 },
    isMobile: width === 375,
    hasTouch: width === 375,
  });
  try {
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await page.route('**/*.api.radio-browser.info/**', (r) => r.fulfill({ json: [] }));
    await page.goto(url + '#radio');
    await page.getByRole('button', { name: 'Карта', exact: true }).click();
    await page.locator('.atlas-tools summary').click();
    await page.getByRole('button', { name: 'Космос', exact: true }).click();
    const view = page.locator('.space-view');
    await view.waitFor();
    const canvas = view.locator('canvas');
    await canvas.waitFor();
    assert.equal(await view.locator('button,select').count(), 0);
    assert.equal(await view.innerText(), '');
    const count = 10;
    const names = new Set();
    const output =
      process.env.CLIPS || process.env.SHOW_CAPTURE
        ? 'demo/scenes'
        : join(tmpdir(), 'orbit-scenes');
    await mkdir(output, { recursive: true });
    for (let i = 0; i < count; i++) {
      if (i) await page.keyboard.press('ArrowRight');
      names.add(await canvas.getAttribute('data-scene'));
      await page.mouse.move(width * 0.58, 335);
      await page.waitForTimeout(1400);
      const ms = await page.evaluate(
        () =>
          new Promise((resolve) => {
            let frames = 0;
            requestAnimationFrame((start) => {
              function measure(now) {
                if (++frames === 12) resolve(((now - start) / frames).toFixed(2));
                else requestAnimationFrame(measure);
              }
              requestAnimationFrame(measure);
            });
          })
      );
      console.log(width, i + 1, ms);
      await page.screenshot({ path: join(output, width + '-' + (i + 1) + '.jpg'), quality: 90 });
      if (process.env.CLIPS && width === 1440 && i < 3) {
        const bytes = await page.evaluate(async () => {
          const stream = document.querySelector('.space-view canvas').captureStream(24);
          const recorder = new MediaRecorder(stream, { videoBitsPerSecond: 6000000 });
          const chunks = [];
          recorder.ondataavailable = (e) => chunks.push(e.data);
          recorder.start();
          await new Promise((resolve) => setTimeout(resolve, 5000));
          await new Promise((resolve) => {
            recorder.onstop = resolve;
            recorder.stop();
          });
          stream.getTracks().forEach((t) => t.stop());
          return new Promise((resolve) => {
            const reader = new FileReader();
            reader.onload = () => resolve(reader.result.split(',')[1]);
            reader.readAsDataURL(new Blob(chunks));
          });
        });
        await writeFile('demo/scenes/scene-' + (i + 1) + '.webm', Buffer.from(bytes, 'base64'));
      }
    }
    assert.equal(names.size, count);
    if (width === 1440) {
      const { default: stations } = await import('../data/radio-snapshot.json', {
        with: { type: 'json' },
      });
      const beat = Buffer.alloc(44 + 16000 * 16);
      beat.write('RIFF');
      beat.writeUInt32LE(beat.length - 8, 4);
      beat.write('WAVEfmt ', 8);
      beat.writeUInt32LE(16, 16);
      beat.writeUInt16LE(1, 20);
      beat.writeUInt16LE(1, 22);
      beat.writeUInt32LE(8000, 24);
      beat.writeUInt32LE(16000, 28);
      beat.writeUInt16LE(2, 32);
      beat.writeUInt16LE(16, 34);
      beat.write('data', 36);
      beat.writeUInt32LE(beat.length - 44, 40);
      for (let j = 0; j < (beat.length - 44) / 2; j++) {
        const t = (j % 4000) / 8000;
        beat.writeInt16LE(
          Math.round(18000 * Math.exp(-32 * t) * Math.sin(2 * Math.PI * 94 * t)),
          44 + j * 2
        );
      }
      await page.route(stations.find((s) => s.analysable).url_resolved, (r) =>
        r.fulfill({
          body: beat,
          contentType: 'audio/wav',
          headers: { 'Access-Control-Allow-Origin': '*' },
        })
      );
      await page.route('**/api/now-playing?*', (r) => r.fulfill({ json: {} }));
      await page.keyboard.press('Space');
      await page.waitForFunction(
        () => {
          const d = document.querySelector('.space-view canvas')?.dataset;
          return d?.source === 'radio' && Math.abs(Number(d.bpm) - 120) <= 3;
        },
        null,
        { timeout: 8500 }
      );
      console.log('radio BPM', await canvas.getAttribute('data-bpm'));
      await page.keyboard.press('Space');
    }
    await page.keyboard.press('KeyD');
    await view.locator('canvas[data-source=local]').waitFor();
    await page.keyboard.press('Space');
    await view.locator('canvas[data-source=simulation]').waitFor();
    // Local WAV, generated without reading personal media.
    const wav = Buffer.alloc(44 + 16000 * 4);
    wav.write('RIFF');
    wav.writeUInt32LE(wav.length - 8, 4);
    wav.write('WAVEfmt ', 8);
    wav.writeUInt32LE(16, 16);
    wav.writeUInt16LE(1, 20);
    wav.writeUInt16LE(1, 22);
    wav.writeUInt32LE(8000, 24);
    wav.writeUInt32LE(16000, 28);
    wav.writeUInt16LE(2, 32);
    wav.writeUInt16LE(16, 34);
    wav.write('data', 36);
    wav.writeUInt32LE(wav.length - 44, 40);
    for (let k = 44; k < wav.length; k += 2)
      wav.writeInt16LE(Math.round(4000 * Math.sin(k * 0.17)), k);
    const input = view.locator('input[type=file]');
    await input.evaluate((el) =>
      el.addEventListener(
        'click',
        (e) => {
          e.preventDefault();
          el.dataset.opened = '1';
        },
        { once: true }
      )
    );
    await page.keyboard.press('KeyF');
    assert.equal(await input.getAttribute('data-opened'), '1');
    await input.setInputFiles({ name: 'tone.wav', mimeType: 'audio/wav', buffer: wav });
    await view.locator('canvas[data-source=local]').waitFor();
    await page.evaluate(() => {
      navigator.mediaDevices.getUserMedia = async () => {
        const track = new MediaStreamTrackGenerator({ kind: 'audio' });
        window.testMic = track;
        return new MediaStream([track]);
      };
    });
    await page.keyboard.press('Shift+KeyM');
    await page.waitForFunction(() => window.testMic?.readyState === 'live');
    await page.keyboard.press('Escape');
    await view.waitFor({ state: 'detached' });
    assert.equal(await page.evaluate(() => window.testMic.readyState), 'ended');
    await page.keyboard.press('Control+k');
    await page.getByLabel('Поиск команды').fill('Космос');
    await page.keyboard.press('Enter');
    await view.waitFor();
    await page.keyboard.press('Escape');
    await view.waitFor({ state: 'detached' });
    if (width === 1440) {
      await view.waitFor({ timeout: 13500 });
      await page.mouse.move(350, 200);
      assert.ok(await view.isVisible());
      await page.mouse.click(350, 200);
      await view.waitFor({ state: 'detached' });
    }
    const cdp = await page.context().newCDPSession(page);
    const heap = async () => {
      await cdp.send('HeapProfiler.collectGarbage');
      return (await cdp.send('Runtime.getHeapUsage')).usedSize;
    };
    for (let n = 0; n < 5; n++) {
      await page.keyboard.press('v');
      await view.waitFor();
      await page.keyboard.press('Escape');
      await view.waitFor({ state: 'detached' });
    }
    const before = await heap();
    for (let n = 0; n < 20; n++) {
      await page.keyboard.press('v');
      await view.waitFor();
      await page.keyboard.press('Escape');
      await view.waitFor({ state: 'detached' });
    }
    console.log('heap', width, before, await heap());
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
}
