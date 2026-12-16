import assert from 'node:assert/strict';
import demo from '../data/routes/demo.json' with { type: 'json' };

export async function checkNavigation(browser, url, width) {
  const mobile = width === 375;
  const page = await browser.newPage({
    viewport: { width, height: mobile ? 812 : 900 },
    isMobile: mobile,
    hasTouch: mobile,
    permissions: ['geolocation'],
    reducedMotion: mobile ? 'no-preference' : 'reduce',
  });
  const errors = [];
  page.setDefaultTimeout(10500);
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  const button = (name) => page.getByRole('button', { name, exact: true });
  const gps = ([longitude, latitude], accuracy = 5) =>
    page.context().setGeolocation({ longitude, latitude, accuracy });
  const road = demo['foot-walking:20.51,54.71,20.5096743,54.6978146'];
  const coords = road.geometry.coordinates;
  const requests = [];
  try {
    await page.route('**/*.api.radio-browser.info/**', (r) => r.fulfill({ json: [] }));
    await page.route('https://tiles.openfreemap.org/styles/liberty', (r) =>
      r.fulfill({
        json: { version: 8, sources: {}, layers: [{ id: 'background', type: 'background' }] },
      })
    );
    await page.route('**/api/route', (r) => {
      const body = r.request().postDataJSON();
      if (body.privateStart) requests.push(body);
      const route = structuredClone(road);
      if (requests.length > 1) route.geometry.coordinates[0] = [20.5051, 54.71095];
      return r.fulfill({ json: route });
    });
    await page.addInitScript(() => {
      const geo = navigator.geolocation;
      const watch = geo.watchPosition.bind(geo),
        clear = geo.clearWatch.bind(geo);
      window.watches = new Set();
      geo.watchPosition = (...args) => {
        const id = watch(...args);
        window.watches.add(id);
        return id;
      };
      geo.clearWatch = (id) => {
        window.watches.delete(id);
        clear(id);
      };
    });
    const watches = () => page.evaluate(() => window.watches.size);
    await gps(coords[1]);
    await page.goto(url + '#city=kaliningrad');
    await button('Открыть на реальной карте').click();
    await page
      .getByLabel('Площадка')
      .selectOption({ label: 'Калининградская областная филармония' });
    await page.locator('.street-tools').waitFor();
    assert.equal(await watches(), 0);
    await button('В путь с GPS').click();
    await page.locator('.gps-pin').waitFor();
    await page.getByText('Поверните налево', { exact: true }).waitFor();
    assert.equal(await watches(), 1);
    assert.deepEqual(requests[0].coordinates[0], coords[1]);
    await gps(coords[5]);
    await page.locator('.gps-pin.has-course').waitFor();
    await page.waitForTimeout(800);
    assert.equal(await button('Следить за мной').getAttribute('aria-pressed'), 'true');
    const centered = () =>
      page.evaluate(() => {
        const a = document.querySelector('.street-canvas').getBoundingClientRect();
        const p = document.querySelector('.gps-pin').getBoundingClientRect();
        return (
          Math.hypot(
            p.x + p.width / 2 - a.x - a.width / 2,
            p.y + p.height / 2 - a.y - a.height / 2
          ) < 4
        );
      });
    assert.ok(await centered());
    await button('Обзор маршрута').click();
    await gps(coords[7]);
    await page.waitForTimeout(700);
    assert.equal(await button('Следить за мной').getAttribute('aria-pressed'), 'false');
    assert.ok(!(await centered()));
    await button('Следить за мной').click();
    await page.waitForTimeout(700);
    assert.ok(await centered());
    assert.equal(requests.length, 1);
    await gps([20.505, 54.71], 120);
    await page.getByText(/Слабый сигнал/).waitFor();
    await gps([20.505, 54.71]);
    await page.getByText(/вне маршрута/).waitFor();
    assert.equal(requests.length, 1);
    await page.waitForTimeout(3100);
    await gps([20.5051, 54.71]);
    await page.getByText(/До начала маршрута/).waitFor();
    await gps([20.5051, 54.71095]);
    await page.locator('.gps-cue strong').waitFor();
    assert.equal(requests.length, 2);
    await gps([20.5096743, 54.6978146]);
    await page.getByText('Вы у площадки', { exact: true }).waitFor();
    assert.equal(await watches(), 0);
    await button('К плану').click();
    await gps(coords[4]);
    await button('В путь с GPS').click();
    await page.locator('.gps-pin').waitFor();
    await button('Завершить').click();
    await button('В путь с GPS').waitFor();
    assert.equal(await watches(), 0);
    await page.route('**/api/route', (r) => r.fulfill({ status: 200, json: {} }));
    await button('В путь с GPS').click();
    await page.getByText(/Нет пути по дорогам/).waitFor();
    assert.equal(await watches(), 0);
    await button('К плану').click();
    await page.context().clearPermissions();
    await button('В путь с GPS').click();
    await page.getByText(/Доступ к геолокации закрыт/).waitFor();
    assert.equal(await watches(), 0);
    await page.keyboard.press('Escape');
    await button('В путь с GPS').waitFor();
    assert.deepEqual(errors, []);
    console.log(width, 'GPS: движение, камера, точность, пересчёт, прибытие, остановка и отказ OK');
  } catch (e) {
    console.log(
      (
        await page
          .locator('.city-window')
          .innerText({ timeout: 500 })
          .catch(() => '')
      ).slice(0, 500),
      errors.slice(0, 2),
      requests.length
    );
    throw e;
  } finally {
    await page.close();
  }
}
