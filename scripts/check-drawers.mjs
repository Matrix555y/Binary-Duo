import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
});
try {
  for (const width of [1440, 375]) {
    const mobile = width === 375;
    const page = await browser.newPage({
      viewport: { width, height: mobile ? 812 : 900 },
      hasTouch: mobile,
      isMobile: mobile,
    });
    page.setDefaultTimeout(10000);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 100));
    });
    await page.route('**/*.api.radio-browser.info/**', (r) => r.fulfill({ json: [] }));
    await page.goto((process.env.ATLAS_URL || 'http://127.0.0.1:5173/') + '#music');
    const button = (name) => page.getByRole('button', { name, exact: true });
    const session = await page.context().newCDPSession(page);
    async function swipe(selector, dy, dx = 0) {
      await page.locator(selector).evaluate(async (el) => {
        const panel = el.closest('aside,.city-sheet,.tune-card') || el;
        await Promise.allSettled(panel.getAnimations().map((a) => a.finished));
      });
      const { x, y, width, height } = await page.locator(selector).boundingBox();
      const touch = (type, progress) =>
        session.send('Input.dispatchTouchEvent', {
          type,
          touchPoints:
            type === 'touchEnd'
              ? []
              : [{ x: x + width / 2 + progress * dx, y: y + height / 2 + progress * dy }],
        });
      await touch('touchStart', 0);
      for (let i = 1; i <= 5; i++) await touch('touchMove', i / 5);
      await touch('touchEnd', 1);
    }
    const hidden = (selector) => page.locator(selector).waitFor({ state: 'hidden' });
    const shown = (selector) => page.locator(selector).waitFor();
    await shown('.visible-map');
    if (mobile) {
      await swipe('.sheet-toggle', 80);
      await shown('aside.small');
      await swipe('.sheet-toggle', -80);
      await shown('aside.expanded');
    } else {
      await button('Скрыть каталог').click();
      await hidden('aside');
      assert.ok((await page.locator('.hero').boundingBox()).width > 1300);
      await button('Закрепить каталог').hover();
      await shown('aside.peeking');
      await page.mouse.move(300, 360);
      await hidden('aside');
      await button('Закрепить каталог').click();
      await shown('aside:not(.tucked)');
    }
    await button('Города мира').click();
    await page.getByLabel('Страна или территория').selectOption('JP');
    await page.getByLabel('Поиск города').fill('Токио');
    await page.locator('.world-list button').filter({ hasText: 'Tokyo' }).first().click();
    await shown('.place-info');
    assert.match(await page.locator('.place-info').innerText(), /Tokyo · Япония/);
    await button('Закрыть город').click();
    await button('Города мира').click();
    await page.getByLabel('Поиск города').fill('Калининград');
    await page.locator('.world-list button').filter({ hasText: 'Группы' }).first().click();
    await shown('.catalog .region-link');
    await button('Афиша').click();
    await page.locator('.event-filter').fill('нетсовпадений');
    await shown('.concert-panel .empty');
    await page.locator('.event-filter').fill('Калининград');
    await shown('.concert-cities .row');
    assert.equal(await page.locator('.concert-cities .row').count(), 1);
    await page.locator('.concert-cities .row').click();
    await button('Закрыть афишу').click();
    await button('Навигатор').click();
    await shown('.city-sheet');
    if (mobile) {
      await swipe('.city-fold', 78);
      await shown('.city-sheet.compact');
      await swipe('.city-fold', -78);
      await shown('.city-sheet:not(.compact)');
      await swipe('.city-endpoints > div:first-child', 82);
      await shown('.city-sheet.compact');
      await swipe('.city-heading small', 0, 83);
      await hidden('.city-sheet');
    } else {
      const box = async () => await page.locator('.street-view').boundingBox();
      assert.ok((await box()).width > 900);
      await button('Скрыть навигатор').click();
      await hidden('.city-sheet');
      assert.ok((await box()).width > 1300);
      await button('Закрепить навигатор').click();
      await button('← Назад').click();
    }
    assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    assert.deepEqual(errors, []);
    console.log('Панели и поиск', width, 'OK');
    await page.close();
  }
} finally {
  await browser.close();
}
