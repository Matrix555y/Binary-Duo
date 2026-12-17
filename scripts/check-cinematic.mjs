// Exercise the actual offline build. Freeze only the silent score's clock for the contact sheets.
import { chromium } from 'playwright-core';
import { resolve } from 'node:path';
import { mkdir } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const url = pathToFileURL(resolve('preview/index.html')).href + '#intro';
const out = resolve('preview/cinematic');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
});
const errors = [];
async function create(width, height) {
  const page = await browser.newPage({
    viewport: { width, height },
    offline: true,
    isMobile: width < 600,
    hasTouch: width < 600,
  });
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  page.setDefaultTimeout(10500);
  return page;
}
const shots = [
  [2.42, 'studio'],
  [7.25, 'title'],
  [14.35, 'west'],
  [21.6, 'region'],
  [28, 'east'],
  [35, 'genre'],
  [38, 'genre2'],
  [42.45, 'tour'],
  [45.3, 'final'],
];
try {
  for (const [width, height] of [
    [1440, 900],
    [375, 812],
    [1920, 1080],
    [430, 932],
  ]) {
    const page = await create(width, height);
    const shot = async (n) =>
      page.screenshot({ path: resolve(out, width + '-' + n + '.jpg'), quality: 92 });
    const btn = (name) => page.getByRole('button', { name, exact: true });
    await page.goto(url);
    await page.locator('.visible-map').waitFor();
    await page.evaluate(() => document.fonts.ready);
    await shot('opening');
    await btn('Без звука').click();
    await page.evaluate(() => {
      const real = performance.now.bind(performance);
      window.testClock = { real };
      performance.now = () => window.testClock.fixed ?? real();
    });
    await btn('Смотреть презентацию').click();
    const film = page.locator('.cinema');
    await film.waitFor();
    await page.evaluate(() => {
      window.testClock.origin = performance.now();
    });
    await page.waitForTimeout(720);
    await page.keyboard.press('Tab');
    assert.ok(await film.locator('.sound-toggle').evaluate((el) => el === document.activeElement));
    await page.keyboard.press('Shift+Tab');
    assert.equal(await page.evaluate(() => document.activeElement.innerText.trim()), 'Пропустить');
    for (const [t, n] of shots) {
      await page.evaluate((t) => {
        window.testClock.fixed = window.testClock.origin + t * 1000;
      }, t);
      await film.locator('[data-scene="' + n + '"]').waitFor();
      await page.waitForTimeout(435);
      assert.ok(
        await film.locator('.show-caption').evaluate((el) =>
          [...el.querySelectorAll('h2,li,p,.authors')].every((e) => {
            const r = e.getBoundingClientRect();
            return r.left >= -1 && r.right <= innerWidth + 1 && r.bottom <= innerHeight + 1;
          })
        ),
        width + ' overflow ' + n
      );
      await shot(n);
    }
    await page.evaluate(() => {
      window.testClock.fixed = window.testClock.origin + 47000;
    });
    await film.waitFor({ state: 'detached' });
    await page.evaluate(() => {
      performance.now = window.testClock.real;
    });
    await page.locator('.film-invite button').first().click();
    const deck = page.locator('.defense');
    await deck.waitFor();
    for (let i = 1; i <= 6; i++) {
      if (i > 1) await page.keyboard.press('ArrowRight');
      await page.waitForTimeout(i === 1 ? 850 : 470);
      assert.equal(await deck.getByRole('progressbar').getAttribute('aria-valuenow'), String(i));
      assert.ok(
        await deck.locator('.brief-content').evaluate((el) => el.scrollWidth <= el.clientWidth + 1)
      );
      if (i === 2)
        assert.match(await deck.locator('.band-card a.source').getAttribute('href'), /^https?:/);
      await shot('brief-' + i);
    }
    await page.keyboard.press('ArrowLeft');
    await btn('Далее →').click();
    await btn('Открыть карту').click();
    await page.getByLabel('Приблизить', { exact: true }).first().waitFor();
    assert.equal(await page.locator('.film-sky,[data-film],.film-aura').count(), 0);
    assert.deepEqual(errors, []);
    console.log(width, 'offline intro, nine scenes, keyboard and six chapters OK');
    await page.close();
  }
  const audio = await create(1440, 900);
  await audio.addInitScript(() => {
    const original = AudioContext.prototype.createAnalyser;
    const contexts = new Set();
    window.meters = [];
    AudioContext.prototype.createAnalyser = function () {
      const node = original.call(this);
      contexts.add(this);
      window.contexts = contexts.size;
      window.meters.push(node);
      return node;
    };
  });
  await audio.goto(url);
  await audio.locator('.visible-map').waitFor();
  await audio.keyboard.press('Enter');
  await audio.locator('.cinema').waitFor();
  await audio.waitForFunction(() =>
    window.meters.some((node) => {
      const arr = new Uint8Array(node.frequencyBinCount);
      node.getByteFrequencyData(arr);
      return arr.some((v) => v > 20);
    })
  );
  await audio.keyboard.press('m');
  await audio.getByLabel('Включить музыку', { exact: true }).waitFor();
  await audio.keyboard.press('m');
  await audio.getByLabel('Выключить музыку', { exact: true }).waitFor();
  const count = await audio.evaluate(() => window.meters.length);
  await audio.evaluate(async () => {
    await window.meters.at(-1).context.suspend();
  });
  await audio.waitForTimeout(400);
  await audio.evaluate(async () => {
    await window.meters.at(-1).context.resume();
  });
  assert.equal(await audio.evaluate(() => window.meters.length), count);
  await audio.keyboard.press('Escape');
  await audio.locator('.cinema').waitFor({ state: 'detached' });
  await audio.keyboard.press('p');
  await audio.locator('.presentation').waitFor();
  await audio.getByLabel('Выключить музыку', { exact: true }).waitFor();
  assert.equal(await audio.evaluate(() => window.contexts), 1);
  await audio.keyboard.press('Escape');
  await audio.locator('.presentation').waitFor({ state: 'detached' });
  await audio.close();
  console.log('Web Audio, M, suspend/resume and replay in one context OK');
  const blocked = await create(375, 812);
  await blocked.addInitScript(() => {
    AudioContext.prototype.resume = () =>
      Promise.reject(new DOMException('Denied', 'NotAllowedError'));
  });
  await blocked.goto(url);
  await blocked.locator('.visible-map').waitFor();
  await blocked.touchscreen.tap(188, 245);
  await blocked.touchscreen.tap(188, 245);
  await blocked.locator('.cinema .sound-toggle[aria-label="Включить музыку"]').waitFor();
  await blocked.locator('.cinema [data-scene="title"]').waitFor();
  const cdp = await blocked.context().newCDPSession(blocked);
  for (const [type, y] of [
    ['touchStart', 420],
    ['touchMove', 270],
    ['touchEnd', 0],
  ]) {
    await cdp.send('Input.dispatchTouchEvent', { type, touchPoints: y ? [{ x: 195, y }] : [] });
  }
  await blocked.locator('.cinema').waitFor({ state: 'detached' });
  await blocked.close();
  assert.deepEqual(errors, []);
  console.log('Denied audio, double tap, advancing clock and swipe OK');
  const page = await create(375, 812);
  await page.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name.includes('webgl') ? null : get.call(this, name, ...args);
    };
  });
  await page.goto(url);
  await page.getByRole('button', { name: 'Как это реализовано' }).first().click();
  await page.locator('.defense.film-flat').waitFor();
  await page.getByRole('button', { name: 'Автопоказ' }).click();
  await page.locator('.brief-demo').waitFor({ timeout: 13500 });
  await page.getByRole('button', { name: 'Пауза' }).click();
  await page.keyboard.press('Escape');
  await page.keyboard.press('p');
  await page.locator('.presentation.film-flat .studio-credit').waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.presentation').waitFor({ state: 'detached' });
  assert.deepEqual(errors, []);
  console.log('Fallback without WebGL, autoplay and pause OK');
} finally {
  await browser.close();
}
