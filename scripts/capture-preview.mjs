import { readFile } from 'node:fs/promises';
import { chromium } from 'playwright-core';
import { createServer } from 'vite';

const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
let browser;
try {
  await server.listen();
  browser = await chromium.launch({
    ...(process.env.BROWSER_PATH
      ? { executablePath: process.env.BROWSER_PATH }
      : { channel: 'msedge' }),
    args: ['--enable-unsafe-swiftshader'],
  });
  const url = server.resolvedUrls.local[0];
  const art = Buffer.from(await readFile('src/assets/orbit-poster.webp')).toString('base64');
  const og = await browser.newPage({ viewport: { width: 1200, height: 630 } });
  await og.goto(url);
  const fonts = await Promise.all(
    ['cyrillic', 'latin'].map((subset) =>
      readFile('node_modules/@fontsource/unbounded/files/unbounded-' + subset + '-600-normal.woff2')
    )
  );
  const fontFaces = fonts
    .map(
      (font, i) =>
        `@font-face{font-family:Unbounded;src:url(data:font/woff2;base64,${font.toString('base64')});font-weight:600;unicode-range:${i ? 'U+0000-024F' : 'U+0400-052F'}}`
    )
    .join('');
  await og.setContent(`<!doctype html><meta charset="UTF-8"><style>${fontFaces}
  *{box-sizing:border-box}body{margin:0;color:#f9f6ff;background:#0b0b13;font-family:Arial,sans-serif}
  main{position:relative;width:1200px;height:630px;display:grid;align-content:center;padding-left:68px;isolation:isolate}
  img{position:absolute;inset:0;width:100%;height:100%;object-fit:cover;z-index:-2}
  main:before{content:'';position:absolute;inset:0;background:linear-gradient(90deg,#0b0b13 1%,#0b0b13eb 33%,transparent 63%);z-index:-1}
  p{margin:0}strong{font:600 52px/1 Unbounded,sans-serif;letter-spacing:-.07em;margin:19px 0}
  strong span{color:#e5ff65}.label{color:#e5ff65;letter-spacing:.13em;font-weight:600;text-transform:uppercase}
  .sub{font-size:24px;line-height:1.35;color:#e3daf6;width:325px}</style>
  <main><img src="data:image/webp;base64,${art}" alt=""><p class="label">Музыкальный атлас</p>
  <strong>Звукорбита<span>.</span></strong><p class="sub">Группы из городов России<br>и радио со всего мира</p></main>`);
  await og.evaluate(() => document.fonts.ready);
  await og.screenshot({ path: 'public/orbit-og.jpg', type: 'jpeg', quality: 86 });
  await og.close();

  for (const [width, height] of [
    [1440, 900],
    [375, 812],
  ]) {
    const page = await browser.newPage({
      viewport: { width, height },
      reducedMotion: 'reduce',
      isMobile: width === 375,
      hasTouch: width === 375,
    });
    await page.route('**/*.api.radio-browser.info/**', (route) => route.fulfill({ json: [] }));
    await page.goto(url + '#music');
    await page.locator('.visible-map').waitFor();
    await page.locator('.map-notice').waitFor({ state: 'hidden' });
    await page.evaluate(() => document.fonts.ready);
    await page.screenshot({ path: `demo/zvukorbita-${width}.jpg`, type: 'jpeg', quality: 88 });
    await page.close();
  }
} finally {
  await browser?.close();
  await server.close();
}
