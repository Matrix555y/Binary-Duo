import { checkCity } from './check-city.mjs';
import { checkNavigation } from './check-navigation.mjs';
import { checkSpace } from './check-space.mjs';
import { checkShow } from './check-show.mjs';
import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const artists = JSON.parse(await readFile('src/data/bands.json', 'utf8'));
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  const url = server.resolvedUrls.local[0];
  browser = await chromium.launch({
    ...(process.env.BROWSER_PATH
      ? { executablePath: process.env.BROWSER_PATH }
      : { channel: 'msedge' }),
    args: ['--enable-unsafe-swiftshader'],
  });
  for (const width of [1440, 375]) {
    await checkSpace(browser, url, width);
    if (process.env.SPACE_ONLY) continue;
    const mobile = width === 375;
    const context = await browser.newContext({
      viewport: { width, height: mobile ? 812 : 900 },
      hasTouch: mobile,
      isMobile: mobile,
      deviceScaleFactor: mobile ? 2 : 1,
      reducedMotion: 'reduce',
    });
    try {
      const page = await context.newPage();
      if (mobile)
        await page.addInitScript(() =>
          Object.defineProperty(navigator, 'hardwareConcurrency', { value: 4 })
        );
      const errors = [];
      page.on('pageerror', (e) => errors.push(e.message));
      page.on('console', (m) => {
        if (m.type() === 'error') errors.push(m.text());
      });
      // Keep these checks reproducible without third-party services or an AI key.
      await page.route('**/api/now-playing?*', (r) =>
        r.fulfill({ json: { title: 'TEST BAND 1 - TEST TRACK' } })
      );
      let radioRequests = 0;
      let radioDirectory = [];
      await page.route('**/*.api.radio-browser.info/**', (r) => {
        radioRequests++;
        return r.fulfill({ json: radioDirectory });
      });
      await page.route('**/api/ai-search', (r) => r.fulfill({ json: { mode: 'local' } }));
      await page.addInitScript(() => {
        let attempts = 0;
        window.Audio = class {
          pause() {}
          removeAttribute() {}
          load() {}
          play() {
            attempts++;
            if (attempts === 1) {
              return Promise.reject(new DOMException('Playback was blocked', 'NotAllowedError'));
            }
            if (attempts === 3) return Promise.reject(new Error('Fixture stream unavailable'));
            this.onplaying?.();
            return Promise.resolve();
          }
        };
      });
      await page.addInitScript(() => {
        Object.defineProperty(navigator, 'clipboard', {
          value: { writeText: () => Promise.reject(new Error('Clipboard disabled in this test')) },
        });
      });
      await page.addInitScript(() => {
        const proto = WebGLRenderingContext.prototype;
        const drawArrays = proto.drawArrays;
        proto.drawArrays = function (...args) {
          if (this.canvas instanceof HTMLCanvasElement && this.canvas.closest('.opening')) {
            const program = this.getParameter(this.CURRENT_PROGRAM);
            const pointer = this.getUniform(program, this.getUniformLocation(program, 'pointer'));
            const time = this.getUniform(program, this.getUniformLocation(program, 'time'));
            document.documentElement.dataset.galaxyFrame = JSON.stringify([[...pointer], time]);
          }
          return drawArrays.apply(this, args);
        };
      });
      await page.goto(url + '#intro');
      const opening = page.locator('.opening');
      await opening.waitFor();
      const galaxyFrame = () => page.locator('html').getAttribute('data-galaxy-frame');
      await page.waitForFunction(() => document.documentElement.dataset.galaxyFrame);
      const initialFrame = await galaxyFrame();
      if (mobile) {
        const input = await context.newCDPSession(page);
        await input.send('Input.dispatchTouchEvent', {
          type: 'touchStart',
          touchPoints: [{ x: 70, y: 190 }],
        });
        await input.send('Input.dispatchTouchEvent', {
          type: 'touchMove',
          touchPoints: [{ x: 255, y: 200 }],
        });
        await input.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        await input.detach();
      } else {
        await page.mouse.move(1100, 250);
      }
      await page.waitForFunction(
        (initial) => document.documentElement.dataset.galaxyFrame !== initial,
        initialFrame
      );
      const [pointer, elapsed] = JSON.parse(await galaxyFrame());
      assert.ok(pointer.some((axis) => Math.abs(axis) > 0.05));
      assert.equal(elapsed, 0);
      assert.match(await opening.innerText(), /Двойной клик/);
      const tap = () => (mobile ? page.touchscreen.tap(155, 350) : page.mouse.click(655, 350));
      await tap();
      assert.ok(await opening.isVisible());
      await tap();
      const cinema = page.locator('.cinema');
      await cinema.waitFor();
      assert.equal(await cinema.locator('button:visible').count(), 2);
      assert.ok(await cinema.getByRole('button', { name: 'Пропустить' }).isVisible());
      await tap();
      assert.ok(await cinema.isVisible());
      await tap();
      await cinema.waitFor({ state: 'detached' });
      await page.locator('.tune .night-planet').waitFor();
      await page.getByRole('button', { name: 'Карта', exact: true }).click();
      await page.getByRole('button', { name: 'Приблизить' }).click();
      await page.reload();
      await page.getByRole('button', { name: 'Хип-хоп', exact: true }).click();
      await page
        .getByRole('button', {
          name: new RegExp(
            'Хип-хоп · ' +
              artists.filter((b) => b.genre === 'hiphop').length +
              ' из ' +
              artists.length +
              '.*Все группы'
          ),
        })
        .click();
      assert.deepEqual(await page.locator('.catalog .summary b').allTextContents(), [
        String(new Set(artists.map((b) => b.cityId)).size),
        String(artists.length),
      ]);
      await page.getByRole('button', { name: 'Презентация', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Быстрые команды' }).click();
      await page.getByRole('button', { name: 'Презентация без звука' }).click();
      await page.getByRole('dialog', { name: 'Презентация' }).waitFor();
      await page.keyboard.press('Escape');
      await page.locator('.presentation').waitFor({ state: 'detached' });
      await page.getByRole('button', { name: 'Приблизить' }).click();
      await page.getByRole('link', { name: 'Звукорбита — обзор' }).click();
      await page.locator('.atlas-home h1').waitFor();
      await page.getByRole('button', { name: 'Карта', exact: true }).click();
      await page.getByRole('button', { name: 'Выбрать радиостанцию' }).click();
      await page.getByRole('textbox', { name: 'Поиск радиостанции' }).fill('Италия');
      await page.getByRole('button', { name: /Radio Armisa/ }).click();
      await page.getByText('Браузер заблокировал звук', { exact: false }).waitFor();
      await page.getByRole('button', { name: 'Слушать', exact: true }).click();
      await page.getByText('В эфире', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Стоп', exact: true }).click();
      await page.getByText('Эфир остановлен', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Слушать', exact: true }).click();
      await page.getByText('В эфире', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Нравится · TEST BAND 1 - TEST TRACK' }).click();
      await page.getByRole('button', { name: /Найти трек · TEST BAND/ }).click();
      const trackDialog = page.getByRole('dialog', { name: 'Найти трек' });
      assert.equal(await trackDialog.locator('.track-links a').count(), 3);
      await trackDialog.getByRole('button', { name: 'Закрыть поиск трека' }).click();
      const fallbackName = await page.locator('.radio-info b').textContent();
      assert.doesNotMatch(fallbackName, /Radio Armisa/);
      assert.match(fallbackName, /Италия/);
      await page.getByRole('button', { name: 'Выбрать радиостанцию' }).click();
      await page.getByText('Сохранённый каталог', { exact: true }).waitFor();
      radioDirectory = [
        {
          stationuuid: 'test-fresh',
          name: 'TEST RADIO FRESH',
          url_resolved: 'https://example.test/stream',
          countrycode: 'IT',
          geo_lat: 45,
          geo_long: 10,
          hls: 0,
        },
      ];
      const callsBefore = radioRequests;
      await page.getByRole('button', { name: 'Обновить', exact: true }).click();
      await page.getByRole('button', { name: /TEST RADIO FRESH/ }).waitFor();
      assert.equal(radioRequests - callsBefore, 3);
      await page.getByRole('button', { name: 'Закрыть', exact: true }).click();
      await page.getByText('В эфире', { exact: true }).waitFor();
      assert.equal(await page.locator('.radio-info b').textContent(), fallbackName);
      await page.getByRole('button', { name: 'Стоп', exact: true }).click();
      await page.getByRole('button', { name: 'Быстрые команды' }).waitFor();
      await page.keyboard.press('Control+k');
      await page.getByRole('textbox', { name: 'Поиск команды' }).fill('якутск');
      await page.keyboard.press('Enter');
      await page.getByRole('heading', { name: 'Neriberry' }).waitFor();
      await page.getByRole('button', { name: 'Все города', exact: true }).click();
      if (mobile) {
        await page.getByRole('button', { name: 'Профиль', exact: true }).click();
        await page.locator('.saved-page').getByText('Светлая тема').click();
        await page.locator('.saved-page').getByText('Тёмная тема').click();
        await page.locator('.saved-page').getByText('Справка').click();
      } else {
        await page.locator('.atlas-tools summary').click();
        await page.getByRole('button', { name: 'Светлая тема' }).click();
        await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
        await page.locator('.atlas-tools summary').click();
        await page.getByRole('button', { name: 'Тёмная тема' }).click();
        await page.locator('.atlas-tools summary').click();
        await page.getByRole('button', { name: 'Помощь' }).click();
      }
      await page.getByRole('heading', { name: 'Как поймать волну' }).waitFor();
      await page.keyboard.press('Escape');
      await page.getByRole('dialog').waitFor({ state: 'hidden' });
      if (mobile) await page.getByRole('button', { name: 'Карта', exact: true }).click();
      await page.getByRole('searchbox', { name: 'Поиск групп' }).fill('постпанк из Калининграда');
      await page.getByRole('button', { name: 'Найти группы' }).click();
      await page.getByRole('button', { name: /^Калининград/ }).click();
      await page.getByRole('heading', { name: 'Gibel Sada' }).waitFor();
      await page.getByRole('button', { name: 'Нравится · Gibel Sada' }).click();
      await page.getByRole('button', { name: 'Все города', exact: true }).click();
      await page.getByRole('button', { name: 'Сбросить' }).click();
      await page.getByRole('button', { name: /^Якутск/ }).click();
      await page.getByRole('heading', { name: 'Neriberry' }).waitFor();
      // The centre marker is Yakutsk. A click just east of it hits the polygon.
      const canvas = page.locator('.maplibregl-canvas');
      await page.locator('.selected-dot').waitFor();
      await page.waitForFunction(() => !document.querySelector('.map-notice'));
      const rect = await canvas.boundingBox();
      const clickRegion = () =>
        page.mouse.click(rect.x + rect.width / 2 + 39, rect.y + rect.height / 2 + 5);
      await clickRegion();
      await page.getByRole('heading', { name: 'Якутия', exact: true }).waitFor();
      await page.getByRole('button', { name: 'Джаз', exact: true }).click();
      await page.getByText('Здесь пока нет групп выбранного жанра.').waitFor();
      await page.getByRole('button', { name: 'План тура', exact: true }).click();
      if (mobile) await page.getByRole('button', { name: 'Свернуть панель' }).waitFor();
      const firstStop = page.getByRole('checkbox', { name: 'Калининград', exact: true });
      await firstStop.check();
      await page.getByText('Старт в городе Калининград').waitFor();
      for (let attempt = 0; attempt < 12 && (await firstStop.isChecked()); attempt++) {
        const box = await canvas.boundingBox();
        const x = box.x + box.width / 2,
          y = box.y + box.height / 2;
        if (mobile) await page.touchscreen.tap(x, y);
        else await page.mouse.click(x, y);
        if (await firstStop.isChecked()) await page.waitForTimeout(150);
      }
      assert.equal(await firstStop.isChecked(), false);
      await firstStop.check();
      await page.getByRole('checkbox', { name: 'Якутск', exact: true }).check();
      assert.match(await page.locator('.itinerary h3').innerText(), /5\s?652 км/);
      await page.getByRole('button', { name: 'Скопировать ссылку на маршрут' }).click();
      const link = page.getByRole('textbox', { name: 'Ссылка на маршрут' });
      await link.waitFor();
      const shared = await link.inputValue();
      assert.match(shared, /genre=jazz/);
      // A shared URL must open the same plan in a fresh document.
      await page.goto(shared);
      await page.reload();
      await page.locator('.itinerary h3').waitFor();
      assert.match(await page.locator('.itinerary h3').innerText(), /5\s?652 км/);
      assert.equal(
        await page.getByRole('button', { name: 'Джаз', exact: true }).getAttribute('aria-pressed'),
        'true'
      );
      await page.getByRole('button', { name: 'Очистить маршрут' }).click();
      await page.locator('.itinerary').waitFor({ state: 'hidden' });
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth > innerWidth),
        false
      );
      await page.clock.setFixedTime(new Date('2026-12-14T12:00:00Z'));
      await page.getByRole('button', { name: 'Афиша', exact: true }).click();
      const afisha = page.getByRole('dialog', { name: 'Якутск' });
      const cityConcerts = page.getByRole('button', { name: /^Якутск/ });
      await cityConcerts.click();
      await afisha.waitFor();
      await afisha.getByRole('heading', { name: 'Юбилейный концерт Германа Хатылаева' }).waitFor();
      assert.equal(
        await afisha.locator('time').first().getAttribute('datetime'),
        '2026-12-19T16:00+09:00'
      );
      assert.match(await afisha.getByRole('link').first().getAttribute('href'), /^https:\/\//);
      await page.keyboard.press('Escape');
      await afisha.waitFor({ state: 'hidden' });
      assert.equal(await cityConcerts.evaluate((node) => node === document.activeElement), true);
      await page.getByRole('button', { name: '30 дней', exact: true }).click();
      await cityConcerts.click();
      await afisha.getByRole('heading', { name: 'Зима начинается с Якутии' }).waitFor();
      await afisha.getByRole('button', { name: 'Закрыть афишу' }).click();
      await afisha.waitFor({ state: 'hidden' });
      await page.clock.setFixedTime(new Date('2100-03-01T00:00:00Z'));
      await page.getByRole('button', { name: 'Каталог', exact: true }).click();
      await page.getByRole('button', { name: 'Афиша', exact: true }).click();
      await page.getByText('На ближайшие 30 дней в подборке пока нет концертов.').waitFor();
      await page.route('**/api/navigator', (r) => r.fulfill({ json: { mode: 'local' } }));
      await page.getByRole('button', { name: 'ИИ-помощник', exact: true }).click();
      await page.getByRole('button', { name: /Составь тур для панк/ }).click();
      await page
        .locator('.chat-turn[aria-live]')
        .getByText('Ответ приложения', { exact: true })
        .waitFor();
      assert.equal(await page.locator('.itinerary ol > li').count(), 5);
      assert.equal(await page.locator('.itinerary ol > li strong').first().textContent(), 'Казань');
      assert.ok((await page.locator('.itinerary summary').count()) > 0);
      await page.getByRole('button', { name: 'Вернуть как было' }).click();
      await page.getByRole('button', { name: 'Закрыть ИИ-помощника' }).click();
      await page.getByText('На ближайшие 30 дней в подборке пока нет концертов.').waitFor();
      await page.getByRole('button', { name: 'План тура', exact: true }).click();
      await page.getByRole('button', { name: 'Подобрать тур' }).click();
      await page.getByRole('combobox', { name: 'Финиш' }).selectOption('novosibirsk');
      await page.locator('.planner select').nth(2).selectOption('punk');
      await page.getByRole('button', { name: 'Построить', exact: true }).click();
      assert.equal(await page.locator('.itinerary li strong').last().textContent(), 'Новосибирск');
      const download = page.waitForEvent('download');
      await page.getByRole('button', { name: 'Скачать афишу PNG' }).click();
      const png = await (await download).path();
      const bytes = await readFile(png);
      assert.equal(bytes.readUInt32BE(16), 1080);
      assert.equal(bytes.readUInt32BE(20), 1350);
      await page.goto(url + '#city=yakutsk&genre=jazz');
      await page.getByText('Здесь пока нет групп выбранного жанра.').waitFor();
      await page.getByText('Ближайшие регионы с группами').waitFor();
      await page.goto(url + '#band=neriberry');
      await page.getByRole('heading', { name: 'Neriberry' }).waitFor();
      assert.equal(await page.locator('.band-card').count(), 1);
      if (mobile) assert.equal(await page.locator('html.lightweight').count(), 1);
      await page.getByRole('button', { name: 'Звук города' }).click();
      await page
        .getByText(/Браузер заблокировал звук|^В эфире$/)
        .first()
        .waitFor();
      if (await page.getByText('Браузер заблокировал звук', { exact: false }).isVisible())
        await page.getByRole('button', { name: 'Слушать', exact: true }).click();
      await page.getByText('В эфире', { exact: true }).waitFor();
      await page.getByRole('button', { name: 'Стоп', exact: true }).click();
      await page.goto(url + '#map');
      await page.getByText('Добавить группу', { exact: true }).click();
      const form = page.locator('.add-band form');
      await form.locator('[name=name]').fill('TEST BAND 1');
      await form.locator('[name=id]').fill('test-band-1');
      await form.locator('[name=description]').fill('Проверка, "текст"');
      await form.locator('[name=source]').fill('https://example.test/');
      await form.getByRole('button').click();
      const draft = new URL(await form.locator('a').getAttribute('href'));
      assert.equal(draft.pathname, '/Matrix555y/Binary-Duo/issues/new');
      assert.match(draft.searchParams.get('body'), /"false"/);
      // In-page navigation keeps radio state. Reset the mock playback counter for the chat.
      await page.reload();
      await page.getByRole('button', { name: 'ИИ-помощник', exact: true }).click();
      const chatInput = page.getByLabel('Запрос ИИ-помощнику');
      const reply = page.locator('.chat-turn[aria-live] p:not(.loading)');
      await chatInput.fill('Как поделиться музыкой с друзьями?');
      await chatInput.press('Enter');
      await reply.filter({ hasText: 'Поделиться группами' }).waitFor();
      await page.getByText('ИИ не ответил · ответ приложения').waitFor();
      for (const [text, expected] of [
        ['Постпанк из Калининграда', 'Gibel Sada'],
        ['Сравни их', 'blind seagull'],
        ['Сделай мне промпт про рок', 'только со Звукорбитой'],
        ['Расскажи про вторую', 'blind seagull'],
      ]) {
        await chatInput.fill(text);
        await chatInput.press('Enter');
        await reply.filter({ hasText: expected }).waitFor();
      }
      assert.equal(await page.locator('.chat-turn').count(), 5);
      const sendToRadio = async (text) => {
        await chatInput.fill(text);
        await chatInput.press('Enter');
        await page.locator('.chat-turn[aria-live] > span').filter({ hasText: text }).waitFor();
      };
      const station = page.locator('.chat-station');
      await sendToRadio('Привет, а ты можешь мне включить топовое радио пожалуйста');
      await station.filter({ hasText: 'заблокировал' }).waitFor();
      await station.getByRole('button', { name: 'Слушать эфир' }).click();
      await station.filter({ hasText: 'В эфире' }).waitFor();
      for (const text of [
        'любой город на твое усмотрение',
        'выбери любой город',
        'включи музыку',
        'следующая станция',
      ]) {
        const before = await station.locator('strong').innerText();
        await sendToRadio(text);
        await station.filter({ hasText: 'В эфире' }).waitFor();
        if (text !== 'включи музыку')
          assert.notEqual(before, await station.locator('strong').innerText());
        assert.equal(
          await station.locator('strong').innerText(),
          (await page.locator('.radio-info b').innerText()).split(' · ')[0]
        );
      }
      await sendToRadio('стоп');
      await station.filter({ hasText: 'Эфир остановлен' }).waitFor();
      await page.reload();
      await page.getByRole('button', { name: 'Моя подборка' }).click();
      const favorites = page.getByRole('dialog', { name: 'Моя подборка' });
      await favorites.getByText('Gibel Sada', { exact: true }).waitFor();
      await favorites.getByText('TEST BAND 1 - TEST TRACK', { exact: true }).waitFor();
      assert.equal(await favorites.locator('.track-links a').count(), 6);
      await favorites.getByText('Копировать список').click();
      assert.match(await favorites.getByLabel('Текст подборки').inputValue(), /Gibel Sada/);
      await favorites.getByRole('button', { name: 'Нравится · Gibel Sada' }).click();
      await favorites.getByRole('button', { name: 'Нравится · TEST BAND 1 - TEST TRACK' }).click();
      await favorites.getByText(/Нажмите сердечко/).waitFor();
      await page.keyboard.press('Escape');
      assert.deepEqual(errors, []);
      console.log(
        `${width} px: поиск, город, полигон, радио, презентация, ссылка на тур и афиша — пройдены`
      );
    } finally {
      await context.close();
    }
    if (process.env.SHOW_OFFLINE) await checkCity(browser, width);
    await checkNavigation(browser, url, width);
    await checkShow(browser, url, width);
  }
} finally {
  await browser?.close();
  await server.close();
}
