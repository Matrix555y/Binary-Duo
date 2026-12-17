import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { preview } from 'vite';
import { join } from 'node:path';

const server = await preview({ preview: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
const url = server.resolvedUrls.local[0];
const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-swiftshader'] });
try {
  for (const width of [375, 1440]) {
    const mobile = width === 375;
    const page = await browser.newPage({
      viewport: { width, height: mobile ? 812 : 900 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: 'reduce',
    });
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (e) => {
      if (e.type() === 'error') errors.push(e.text());
    });
    await page.clock.setFixedTime(new Date('2026-12-17T06:00:00Z'));
    await page.route('**/*.api.radio-browser.info/**', (r) => r.fulfill({ json: [] }));
    await page.route('**/api/concerts', (r) => r.fulfill({ json: { events: [] } }));
    page.setDefaultTimeout(5800);
    const shot = async (n) => {
      if (process.env.SCENE)
        await page.screenshot({
          path: join(process.env.SCENE, n + '-' + width + '.jpg'),
          quality: 90,
        });
    };
    try {
      await page.goto(url + '#concerts');
      const tours = page.getByLabel('Гастроли артиста');
      await tours.selectOption({ value: 'The Hatters' });
      const city = page.locator('.concert-cities .row').filter({ hasText: 'Калининград' });
      await city.scrollIntoViewIfNeeded();
      await shot('tour');
      await city.click();
      const popup = page.locator('.concert-popup[open]');
      const artist = popup.locator('.concert-artist');
      await artist.waitFor();
      await shot('event');
      await artist.click();
      const card = popup.locator('.band-card');
      await card.waitFor();
      await shot('artist');
      assert.equal(
        await card.locator('.contact').getAttribute('href'),
        'mailto:booking.thehatters@gmail.com'
      );
      assert.match(await card.locator('.source').getAttribute('href'), /The_Hatters/);
      assert.equal(
        await card.locator('a[href="https://www.youtube.com/c/THEHATTERSBAND/"]').count(),
        1
      );
      assert.ok(await popup.evaluate((el) => el.scrollWidth <= el.clientWidth));
      await popup.locator('.list-return').click();
      assert.ok(await artist.evaluate((el) => el === document.activeElement));
      await artist.click();
      await page.keyboard.press('Escape');
      await artist.waitFor();
      await artist.click();
      await card.locator('.band-concerts button').click();
      await artist.waitFor();
      await popup.getByLabel('Закрыть афишу').click();
      assert.equal(await tours.inputValue(), 'The Hatters');
      await page.locator('.event-filter').fill('Калининград');
      await page.getByRole('button', { name: '7 дней', exact: true }).click();
      await city.click();
      await popup.locator('.concert-events li').first().waitFor();
      assert.equal(await artist.count(), 0);
      await page.keyboard.press('Escape');
      await page.addInitScript(() => {
        const original = HTMLCanvasElement.prototype.getContext;
        HTMLCanvasElement.prototype.getContext = function (name, ...args) {
          return name.includes('webgl') ? null : original.call(this, name, ...args);
        };
      });
      await page.goto(url + '#city=spb&genre=folk');
      await page.reload();
      await page.getByText('3D-карта недоступна на этом устройстве.', { exact: false }).waitFor();
      const details = page.getByRole('button', { name: 'Подробнее · The Hatters' });
      await details.click();
      const upcoming = page.locator('.focused-artist .band-concerts button');
      await upcoming.scrollIntoViewIfNeeded();
      await shot('catalog');
      await upcoming.click();
      await artist.waitFor();
      assert.match(await popup.innerText(), /Калининград/);
      await page.keyboard.press('Escape');
      await upcoming.waitFor();
      await page.locator('.focused-artist .list-return').click();
      await details.waitFor();
      assert.ok(await page.locator('[aria-pressed=true]').filter({ hasText: 'Фолк' }).count());
      await page.goto(url + '#band=hatters');
      await upcoming.waitFor();
      await upcoming.click();
      await artist.waitFor();
      await page.keyboard.press('Escape');
      assert.deepEqual(errors, []);
      console.log(
        width,
        'concert, artist, contact, return, filters, unlinked event, catalog without WebGL OK'
      );
    } catch (e) {
      await shot('failed');
      console.log(errors, (await page.locator('body').innerText()).slice(0, 490));
      throw e;
    } finally {
      await page.close();
    }
  }
} finally {
  await browser.close();
  await server.close();
}
