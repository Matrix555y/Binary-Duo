import assert from 'node:assert/strict';
import { pathToFileURL } from 'node:url';
import { chromium } from 'playwright-core';

const browser = await chromium.launch({ channel: 'msedge', args: ['--enable-unsafe-swiftshader'] });
try {
  for (const width of [375, 1440]) {
    const p = await browser.newPage({
      viewport: { width, height: width === 375 ? 812 : 900 },
      isMobile: width === 375,
      hasTouch: width === 375,
      reducedMotion: 'reduce',
    });
    p.setDefaultTimeout(7500);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    await p.route('**/*.api.radio-browser.info/**', (r) => r.fulfill({ json: [] }));
    await p.goto(pathToFileURL('preview/index.html').href);
    const opening = p.locator('.opening[open]');
    await opening.waitFor();
    assert.match(await opening.innerText(), /перейти на главную/);
    await p.locator('.intro-skip').click();
    await p.locator('.atlas-home h1').waitFor();
    await p.reload();
    await opening.waitFor();
    await p.keyboard.press('Escape');
    await p.locator('.night-planet').waitFor();
    const button = (name) => p.getByRole('button', { name, exact: true });
    await p.locator('.home-search .explore').waitFor();
    await button('Радио').click();
    await p.locator('.tune-title').filter({ hasText: 'Relax FM' }).waitFor();
    assert.equal(
      await p
        .locator('.tune')
        .evaluate(
          (el) =>
            el.clientWidth === el.scrollWidth &&
            (innerWidth <= 710 || el.scrollHeight <= el.clientHeight + 1)
        ),
      true
    );
    await p.locator('.tune-player .like').click();
    await button('Избранное').click();
    await p.locator('.saved-page h3').filter({ hasText: 'Relax FM' }).waitFor();
    await button('Профиль').click();
    await p.locator('.saved-page').getByText('Справка').click();
    await p.keyboard.press('Escape');
    await button('Радио').click();
    await p.locator('.tune-posters button').first().click();
    await p.locator('dialog[open]').waitFor();
    await p.keyboard.press('Escape');
    await button('Карта').click();
    await p.getByRole('button', { name: 'Джаз', exact: true }).click();
    await p.goBack();
    await p.locator('.tune-card').waitFor();
    await button('Афиша').click();
    await p.locator('.concert-panel').waitFor();
    await p.goBack();
    await p.locator('.tune-cover').click();
    await p.locator('.space-view').waitFor();
    await p.keyboard.press('Escape');
    await p.locator('.tune-head').getByRole('button', { name: 'Поиск радиостанций' }).click();
    await p.getByLabel('Поиск радиостанции').fill('Intense');
    await p.keyboard.press('Escape');
    await p.locator('.tune-volume input').press('ArrowLeft');
    assert.equal(await p.locator('.tune-volume input').inputValue(), '0.71');
    assert.deepEqual(errors, []);
    console.log('Home navigation and controls OK', width);
    await p.close();
  }
} finally {
  await browser.close();
}
