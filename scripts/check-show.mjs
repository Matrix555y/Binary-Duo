import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';

export async function checkShow(browser, url, width) {
  const mobile = width === 375;
  const output = process.env.SHOW_CAPTURE ? 'demo/show' : resolve(tmpdir(), 'orbit-show');
  await mkdir(output, { recursive: true });
  const page = await browser.newPage({
    viewport: { width, height: mobile ? 812 : 900 },
    isMobile: mobile,
    hasTouch: mobile,
    reducedMotion: 'no-preference',
  });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  await page.route('**/*.api.radio-browser.info/**', (r) => r.fulfill({ json: [] }));
  try {
    const offline = process.env.SHOW_OFFLINE;
    if (offline) await page.context().setOffline(true);
    await page.goto((offline ? pathToFileURL(resolve('preview/index.html')).href : url) + '#intro');
    const show = page.locator('.presentation');
    await page.locator('.opening').waitFor();
    if (mobile) {
      const session = await page.context().newCDPSession(page);
      const touch = (type, x, y) =>
        session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: type === 'touchEnd' ? [] : [{ x, y }],
        });
      await touch('touchStart', 70, 340);
      await touch('touchMove', 260, 365);
      await touch('touchEnd', 260, 365);
      assert.ok(await page.locator('.opening').isVisible());
      await touch('touchStart', 160, 480);
      await touch('touchMove', 160, 245);
      await touch('touchEnd', 160, 245);
    } else await page.mouse.wheel(0, 120);
    await page.locator('.opening').waitFor({ state: 'detached', timeout: 3000 });
    await page.getByRole('button', { name: 'Карта', exact: true }).click();
    await page.getByRole('button', { name: 'Презентация', exact: true }).waitFor();
    await page.getByRole('button', { name: 'Быстрые команды' }).click();
    const muted = page.getByRole('button', { name: 'Презентация без звука' });
    await muted.waitFor();
    await page.evaluate(() => {
      window.samples = [];
      const measure = (t) => {
        if (document.querySelector('.presentation')) window.samples.push(t);
        requestAnimationFrame(measure);
      };
      requestAnimationFrame(measure);
    });
    await muted.click();
    await show.waitFor();
    for (const bar of [1, 4, 6, 8, 10, 12, 13]) {
      await page.locator('.presentation[data-bar="' + bar + '"]').waitFor({ timeout: 18000 });
      await page.waitForTimeout(bar === 12 ? 2620 : bar === 1 ? 2080 : 1220);
      assert.equal(await show.getAttribute('data-bar'), String(bar));
      await page.screenshot({
        path: output + '/' + width + '-' + bar + '.jpg',
        type: 'jpeg',
        quality: 90,
      });
    }
    await show.waitFor({ state: 'detached', timeout: 6000 });
    const samples = await page.evaluate(() => window.samples);
    const duration = samples.at(-1) - samples[0];
    const deltas = samples
      .slice(1)
      .map((x, i) => x - samples[i])
      .sort((a, b) => a - b);
    console.log(
      'Show',
      width,
      'ms',
      Math.round(duration),
      'frames',
      samples.length,
      'mean',
      Math.round(duration / deltas.length),
      'p95',
      Math.round(deltas[Math.floor(deltas.length * 0.95)]),
      'max',
      Math.round(deltas.at(-1))
    );
    assert.ok(Math.abs(duration - 46667) < 1200);
    const controls = page.getByRole('button', { name: 'Приблизить' });
    await controls.click();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    // Advance only the muted presentation clock, keeping UI events and the map renderer live.
    await page.evaluate(() => {
      const now = performance.now.bind(performance);
      // P requests audio. Simulate a browser that blocks it and uses the wall clock.
      AudioContext.prototype.resume = () => Promise.reject(new Error('Audio blocked'));
      window.delta = 0;
      performance.now = () => now() + window.delta;
    });
    await page.getByRole('button', { name: 'Хип-хоп', exact: true }).click();
    for (let i = 0; i < 10; i++) {
      await page.keyboard.press('p');
      await show.waitFor();
      const bar = Math.floor((((i + 1) * 0.61803398875) % 1) * 14);
      await page.evaluate(
        (ms) => {
          window.delta += ms;
        },
        (bar * 40000) / 12 + 250
      );
      await page.locator('.presentation[data-bar="' + bar + '"]').waitFor({ timeout: 3500 });
      if (i % 3 === 0) await page.keyboard.press('Escape');
      else if (i % 3 === 1) await show.click({ position: { x: 50, y: 175 } });
      else await show.getByText('Пропустить').click();
      await show.waitFor({ state: 'detached', timeout: 3000 });
      await controls.click();
      assert.equal(
        await page
          .getByRole('button', { name: 'Хип-хоп', exact: true })
          .getAttribute('aria-pressed'),
        'true'
      );
    }
    assert.deepEqual(errors, []);
    console.log(width, '10 skips, reduced motion, filter and controls OK');
  } finally {
    await page.close();
  }
}
