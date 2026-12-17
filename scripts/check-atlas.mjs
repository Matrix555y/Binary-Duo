import { chromium } from 'playwright-core';
import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
});
const base = pathToFileURL('preview/index.html').href;
try {
  for (const width of [375, 430, 768, 1280, 1440]) {
    const mobile = width <= 430;
    const page = await browser.newPage({
      viewport: { width, height: mobile ? 812 : 900 },
      isMobile: mobile,
      hasTouch: mobile,
      offline: true,
      reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.setDefaultTimeout(7500);
    const button = (name) => page.getByRole('button', { name, exact: true });
    await page.goto(base + '#radio');
    if (mobile) {
      const dock = page.locator('.tune-dock');
      await dock.waitFor();
      await page.evaluate(() => document.fonts.ready);
      assert.ok(await dock.evaluate((el) => el.getBoundingClientRect().bottom <= innerHeight));
    }
    await page.locator('.explore').click();
    assert.ok(page.url().endsWith('#music'));
    if (mobile) {
      const handle = page.locator('.sheet-toggle');
      for (const state of ['expanded', 'small', 'middle']) {
        await handle.click();
        await page.locator('aside.' + state).waitFor();
      }
    }
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), width);
    await button('Фильтры карты').click();
    await page.getByLabel('Есть контакт для связи').check();
    await button('Сбросить фильтры').click();
    await button('Закрыть фильтры').click();
    await button('Постпанк').click();
    await page.locator('.city-result button').filter({ hasText: 'Калининград' }).click();
    await button('Открыть на реальной карте').click();
    await page
      .getByLabel('Площадка')
      .selectOption({ label: 'Калининградская областная филармония' });
    await page.getByText(/Сохранённый маршрут/).waitFor();
    await page.getByRole('button', { name: /Назад/ }).click();
    assert.equal(await button('Постпанк').getAttribute('aria-pressed'), 'true');
    await button('Нравится · Gibel Sada').click();
    await button('Моя подборка').click();
    await button('Поделиться группами').click();
    const url = await page.getByLabel('Ссылка на группы').inputValue();
    assert.ok(url.includes('#orbit='));
    await page.keyboard.press('Escape');
    if (width === 375) {
      const friend = await browser.newPage({ offline: true });
      await friend.goto(url + ',missing');
      await friend.getByText('В этом каталоге недоступно групп · 1').waitFor();
      await friend.getByText('Добавить все в избранное').click();
      await friend.getByText('Добавить все в избранное').click();
      await friend.getByText('Все группы уже в избранном').waitFor();
      await friend.getByText('Моё избранное').click();
      await friend.locator('.saved-page h3').filter({ hasText: 'Gibel Sada' }).waitFor();
      await friend.close();
    }
    await page.goto(base + '#profile');
    await page.reload();
    const select = page.getByLabel('Оформление');
    await select.selectOption('Solar Pulse');
    await page.reload();
    assert.equal(await select.inputValue(), 'Solar Pulse');
    await page.getByRole('button', { name: 'Афиша', exact: true }).click();
    await page.locator('.concert-cities button').filter({ hasText: 'Калининград' }).click();
    await page.locator('.venue-map').first().click();
    await page.getByText(/Сохранённый маршрут/).waitFor();
    await page.keyboard.press('Escape');
    await page.locator('.concert-popup[open]').waitFor();
    assert.deepEqual(errors, []);
    console.log(width, 'offline map, sharing, theme, venue OK');
    await page.close();
  }

  const fallback = await browser.newPage({ offline: true, viewport: { width: 375, height: 812 } });
  await fallback.addInitScript(() => {
    const get = HTMLCanvasElement.prototype.getContext;
    HTMLCanvasElement.prototype.getContext = function (name, ...args) {
      return name.includes('webgl') ? null : get.call(this, name, ...args);
    };
  });
  await fallback.goto(base + '#music');
  await fallback.getByText('3D-карта недоступна на этом устройстве.', { exact: false }).waitFor();
  const city = fallback.locator('.city-result button').filter({ hasText: 'Калининград' });
  await city.focus();
  await fallback.keyboard.press('Enter');
  await fallback.getByRole('heading', { name: 'Gibel Sada' }).waitFor();
  console.log('Keyboard and catalog without WebGL OK');
} finally {
  await browser.close();
}
