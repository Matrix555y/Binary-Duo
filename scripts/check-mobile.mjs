import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

const base = process.env.ATLAS_URL || 'http://127.0.0.1:5173/';
const folder = process.env.ATLAS_SHOTS || join(tmpdir(), 'mobile-atlas');
await mkdir(folder, { recursive: true });
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
});
try {
  for (const width of [375, 320, 430]) {
    const height = width === 320 ? 640 : width === 375 ? 812 : 932;
    const p = await browser.newPage({
      viewport: { width, height },
      deviceScaleFactor: width === 430 ? 3 : 2,
      hasTouch: true,
      isMobile: true,
      reducedMotion: width === 375 ? 'no-preference' : 'reduce',
    });
    const errors = [];
    p.setDefaultTimeout(14000);
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 120));
    });
    await p.route('**/*.api.radio-browser.info/**', (r) => r.fulfill({ json: [] }));
    await p.route('**/api/navigator', (r) => r.fulfill({ json: { mode: 'local' } }));
    const session = await p.context().newCDPSession(p);
    const button = (name) => p.getByRole('button', { name, exact: true });
    const show = (selector) => p.locator(selector).waitFor();
    const hide = (selector) => p.locator(selector).waitFor({ state: 'hidden' });
    async function settle() {
      await p.evaluate(async () => {
        await document.fonts.ready;
        await Promise.allSettled(
          document
            .getAnimations()
            .filter(
              (a) =>
                a.effect.getTiming().iterations !== Infinity && a.effect.getTiming().duration <= 600
            )
            .map((a) => a.finished)
        );
      });
    }
    async function shot(name) {
      await settle();
      assert.ok(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth && visualViewport.scale === 1
        ),
        name + ' horizontal overflow or zoom'
      );
      await p.screenshot({
        path: join(folder, name + '-' + width + '.jpg'),
        quality: 92,
        scale: 'css',
      });
    }
    async function drag(selector, dx, dy) {
      await settle();
      const el = p.locator(selector).first();
      const box = await el.boundingBox();
      const x = box.x + box.width * 0.5,
        y = box.y + box.height * 0.5;
      assert.ok(y > 0 && y < height, selector + ' offscreen ' + y);
      for (let i = 0; i <= 7; i++) {
        await session.send('Input.dispatchTouchEvent', {
          type: i === 0 ? 'touchStart' : i === 7 ? 'touchEnd' : 'touchMove',
          touchPoints: i === 7 ? [] : [{ x: x + (dx * i) / 6, y: y + (dy * i) / 6 }],
        });
      }
    }
    // Simulate the visual viewport pan/resize independently from the layout viewport.
    async function keyboard(h, offset = 0) {
      await p.evaluate(
        ([h, offset]) => {
          Object.defineProperties(visualViewport, {
            height: { value: h, configurable: true },
            offsetTop: { value: offset, configurable: true },
          });
          visualViewport.dispatchEvent(new Event('resize'));
          visualViewport.dispatchEvent(new Event('scroll'));
        },
        [h, offset]
      );
      await p.waitForTimeout(140);
    }
    await p.goto(base + '#music');
    await show('.visible-map');
    await shot('catalog');
    await drag('.modes', 0, 80);
    await show('aside.small');
    await drag('.sheet-toggle', 0, -85);
    await show('aside.expanded');
    await drag('.modes', 0, 80);
    await show('aside.small');
    await button('ИИ-помощник').tap();
    const input = p.getByLabel('Запрос ИИ-помощнику');
    await input.waitFor();
    assert.equal(await input.evaluate((el) => document.activeElement === el), false);
    await input.tap();
    await input.fill('Как найти концерт в Калининграде и построить маршрут до площадки?');
    const visible = height - 320;
    await keyboard(visible, 28);
    for (const selector of ['.navigator form', '.navigator h2', '.navigator textarea']) {
      const box = await p.locator(selector).boundingBox();
      assert.ok(
        box.y >= 28 && box.y + box.height <= visible + 29,
        selector + ' behind keyboard ' + JSON.stringify(box)
      );
    }
    assert.ok(await input.evaluate((el) => parseFloat(getComputedStyle(el).fontSize) >= 16));
    await shot('keyboard');
    const question = await input.inputValue();
    await input.fill(question.repeat(4).slice(0, 300));
    await settle();
    assert.ok(
      await input.evaluate((el) => el.scrollTop + el.clientHeight >= el.scrollHeight - 2),
      'Конец вставленного сообщения не виден'
    );
    if (width === 375) {
      await p.setViewportSize({ width: height, height: width });
      await keyboard(178, 12);
      await shot('landscape');
      const box = await p.locator('.navigator form').boundingBox();
      assert.ok(box.y >= 12 && box.y + box.height <= 190, 'Клавиатура закрывает форму');
      await p.setViewportSize({ width, height });
      await keyboard(visible, 28);
    }
    await input.fill(question);
    await input.press('Enter');
    await show('.chat-turn[aria-live] > span');
    await keyboard(height);
    await drag('.navigator .dialog-title', 0, 90);
    await hide('.navigator');
    await button('Города мира').tap();
    await p.getByLabel('Поиск города').fill('Калининград');
    await keyboard(visible);
    await p.locator('.world-list button').filter({ hasText: 'Калининград' }).first().waitFor();
    await shot('world-input');
    await keyboard(height);
    await drag('.world-search .dialog-title', 0, 80);
    await hide('.world-search');
    await button('Радио').tap();
    await show('.tune-card');
    await p.waitForTimeout(1800);
    await shot('player');
    // Test station selection without depending on an external stream.
    await p.evaluate(() => {
      HTMLMediaElement.prototype.play = async () => {};
      Object.defineProperty(HTMLMediaElement.prototype, 'src', { set() {}, configurable: true });
    });
    const title = p.locator('.tune-title');
    const initial = await title.getAttribute('title');
    await drag('.tune-info', -90, 0);
    assert.notEqual(await title.getAttribute('title'), initial);
    await drag('.tune-info', 90, 0);
    assert.equal(await title.getAttribute('title'), initial);
    await button('Остановить радио').tap();
    await drag('.tune-info', 0, 82);
    await show('.compact-player');
    await shot('compact');
    await drag('.player-grip', 0, -80);
    await hide('.compact-player');
    await drag('.tune-info', 0, -82);
    await show('dialog[open] .command-list');
    await p.locator('.command-list').evaluate((el) => (el.scrollTop = 500));
    await drag('.command-list', 0, 70);
    await show('dialog[open] .command-list');
    await drag('dialog[open] .dialog-title', 0, 86);
    await hide('dialog[open]');
    await drag('.tune-dock', -86, 0);
    await show('.concert-panel');
    await shot('gigs');
    assert.deepEqual(errors, []);
    console.log(width, 'панели, прокрутка, чат, уменьшенный viewport, радио и меню OK');
    await p.close();
  }
} finally {
  await browser.close();
}
