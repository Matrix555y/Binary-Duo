import assert from 'node:assert/strict';
import { mkdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function checkCity(browser, width) {
  const mobile = width === 375;
  const page = await browser.newPage({
    viewport: { width, height: mobile ? 812 : 900 },
    isMobile: mobile,
    hasTouch: mobile,
    offline: true,
    reducedMotion: 'no-preference',
  });
  const errors = [];
  page.setDefaultTimeout(9500);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const root = page.locator('.city-window');
  const summary = root.locator('.city-summary');
  const url = pathToFileURL(resolve('preview/index.html')).href;
  try {
    await page.addInitScript(() => {
      window.geoRequests = 0;
      Object.defineProperty(navigator, 'geolocation', {
        value: {
          getCurrentPosition(ok, fail) {
            window.geoRequests++;
            fail();
          },
        },
      });
    });
    await page.goto(url + '#city=kaliningrad&genre=postpunk');
    await button('Открыть на реальной карте').click();
    await root.locator('.street-tools').waitFor();
    await page
      .getByLabel('Площадка')
      .selectOption({ label: 'Калининградская областная филармония' });
    const distances = new Set();
    for (const name of ['Велосипед', 'Авто', 'Пешком']) {
      await button(name).click();
      await summary.getByText(/Сохранённый маршрут/).waitFor();
      distances.add(await summary.locator('strong').innerText());
      if (!(await root.locator('details').evaluate((d) => d.open)))
        await root.locator('summary').click();
      assert.ok((await root.locator('li').count()) > 1);
      assert.match(await root.locator('li').first().innerText(), /[а-я]/);
      await root.locator('summary').click();
      await page.waitForTimeout(300);
      const visible = await root.evaluate((d) => {
        const rect = d.querySelector('.street-canvas').getBoundingClientRect();
        const pins = [...d.querySelectorAll('.city-pin')];
        return (
          pins.length === 2 &&
          pins.every((pin) => {
            const r = pin.getBoundingClientRect();
            return (
              r.top >= rect.top &&
              r.bottom <= rect.bottom &&
              r.left >= rect.left &&
              r.right <= rect.right
            );
          })
        );
      });
      assert.ok(visible, 'Метки А и Б должны помещаться на карте');
    }
    assert.equal(distances.size, 3);
    if (process.env.CITY_CAPTURE) {
      await mkdir('demo/city', { recursive: true });
      await page.screenshot({ path: 'demo/city/offline-' + width + '.jpg', quality: 90 });
    }
    for (let i = 0; i < 10; i++) {
      await root.locator('.city-fly').click();
      await page.locator('.street-skip').waitFor();
      await page.waitForTimeout(60 + ((i * 137) % 400));
      if (i % 2) await page.keyboard.press('Escape');
      else await page.locator('.street-skip').click();
      await root.locator('.city-fly').waitFor();
    }
    assert.equal(await page.evaluate(() => window.geoRequests), 0);
    await button('Моё местоположение').click();
    await root.getByText(/Не удалось определить/).waitFor();
    await button('Точка на карте').click();
    await root.locator('canvas').click({ position: { x: 120, y: 150 } });
    await summary.getByText(/По воздуху/).waitFor();
    assert.equal(await root.locator('.city-fly').count(), 0);
    await button('Сбросить').click();
    await root.locator('.city-fly').waitFor();
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await root.locator('.city-fly').waitFor({ state: 'detached' });
    await button('По воздуху').click();
    await summary.getByText(/оценка/).waitFor();
    await root.getByText('← Назад').click();
    assert.equal(await button('Постпанк').getAttribute('aria-pressed'), 'true');
    await button('ИИ-помощник').click();
    const input = page.getByLabel('Запрос ИИ-помощнику');
    await input.fill('Маршрут до филармонии в Калининграде');
    await input.press('Enter');
    await summary.getByText(/1,75/).waitFor();
    await root.locator('.walking button').click();
    await root
      .locator('.walking')
      .getByText(/недоступны/)
      .waitFor();
    await page.keyboard.press('Escape');
    await input.fill('На машине');
    await input.press('Enter');
    await summary.getByText(/2,8/).waitFor();
    await page.keyboard.press('Escape');
    await page.goto(url + '#tour=moscow,spb,yakutsk');
    await button('Рассчитать переезды').click();
    const tour = page.getByLabel('Переезды тура');
    await tour.getByText(/По дорогам · 706/).waitFor();
    await tour.getByText(/По воздуху · оценка/).waitFor();
    assert.deepEqual(errors, []);
    console.log(
      width,
      'город, три профиля, точки, 10 пропусков полёта, геолокация, оценка и возврат OK'
    );
  } finally {
    await page.close();
  }
}
