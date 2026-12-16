import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { tmpdir } from 'node:os';
const base = process.env.ATLAS_URL || 'http://127.0.0.1:5173/';
const out = process.env.ATLAS_SHOTS || resolve(tmpdir(), 'atlas-screens');
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--enable-unsafe-swiftshader', '--mute-audio'],
});
try {
  for (const width of [1440, 390]) {
    const mobile = width < 500;
    const page = await browser.newPage({
      viewport: { width, height: mobile ? 844 : 900 },
      isMobile: mobile,
      hasTouch: mobile,
      reducedMotion: 'reduce',
    });
    page.setDefaultTimeout(15500);
    const errors = [];
    page.on('pageerror', (e) => errors.push(e.name));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 100));
    });
    await page.route('**/*.api.radio-browser.info/**', (r) => r.fulfill({ json: [] }));
    await page.route('**/api/ai-search', (r) => r.fulfill({ json: { mode: 'local' } }));
    const btn = (name) => page.getByRole('button', { name, exact: true });
    async function shot(id, delay = 600) {
      await page.evaluate(() => document.fonts.ready);
      await page.waitForTimeout(delay);
      assert.ok(
        await page.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth &&
            [...document.querySelectorAll('.tune,.city-window[open]')].every(
              (el) => el.scrollWidth <= el.clientWidth + 1
            )
        ),
        id + ' overflow'
      );
      await page.screenshot({ path: resolve(out, id + '-' + width + '.jpg'), quality: 91 });
      console.log(id, width);
    }
    await page.goto(base + '#home');
    await page.locator('.night-planet').waitFor();
    await shot('home', 2300);
    await page.getByRole('searchbox', { name: 'Поиск групп' }).fill('постпанк из Калининграда');
    await btn('Найти группы').click();
    await page.locator('.city-result button').filter({ hasText: 'Калининград' }).click();
    await btn('Подробнее · Gibel Sada').click();
    const artist = page.locator('aside .band-card');
    assert.equal(await artist.count(), 1);
    assert.match(await artist.locator('.source').getAttribute('href'), /^https?:/);
    assert.ok((await artist.locator('.band-link').count()) >= 2);
    assert.match(await artist.locator('a.contact').getAttribute('href'), /^(mailto:|https?:)/);
    await btn('Нравится · Gibel Sada').click();
    await shot('artist');
    assert.ok(
      await artist.locator('a.contact').evaluate((link) => {
        const { left, top, width, height } = link.getBoundingClientRect();
        return link.contains(document.elementFromPoint(left + width / 2, top + height / 2));
      }),
      'Контакт должен быть видим и доступен без прокрутки'
    );
    await btn('Открыть на реальной карте').click();
    await page.locator('.street-tools').waitFor();
    await page.getByLabel('Город маршрута').selectOption('moscow');
    await page.getByLabel('Город маршрута').selectOption('kaliningrad');
    await page.locator('.street-tools').waitFor();
    await btn('Выбрать площадку · Калининградская областная филармония').click();
    await page.locator('.city-summary strong').waitFor();
    await shot('navigator', 2700);
    assert.ok(
      await page
        .locator('.city-summary')
        .getByText(/по дорогам|сохранённый маршрут/i)
        .count()
    );
    await btn('← Назад').click();
    await page.locator('aside .list-return').click();
    await btn('Все города').click();
    await btn('Сбросить').click();
    await page.locator('.visible-map').waitFor();
    await shot('map', 1300);
    await btn('ИИ-помощник').click();
    await shot('assistant');
    await btn('Закрыть ИИ-помощника').click();
    await btn('Афиша').click();
    await page.locator('.concert-panel').waitFor();
    await shot('events');
    await btn('Радио').click();
    await page.locator('.night-planet').waitFor();
    await shot('radio', 1800);
    await btn('Избранное').click();
    await page.locator('.saved-page h3').filter({ hasText: 'Gibel Sada' }).waitFor();
    await shot('favorites');
    await page.goto(base + '#tour=moscow,spb,yakutsk');
    await page.locator('.itinerary').waitFor();
    await page.locator('.visible-map').waitFor();
    await shot('tour', 1000);
    assert.deepEqual(errors, []);
    await page.close();
  }
} finally {
  await browser.close();
}
