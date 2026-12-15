import { chromium } from 'playwright-core';
import { readFile, writeFile } from 'node:fs/promises';
const file = 'data/radio-snapshot.json';
const stations = JSON.parse(await readFile(file));
const browser = await chromium.launch({
  channel: 'msedge',
  args: ['--autoplay-policy=no-user-gesture-required'],
});
try {
  const page = await browser.newPage();
  await page.route('http://localhost:8765/', (r) =>
    r.fulfill({ contentType: 'text/html', body: '<body></body>' })
  );
  await page.goto('http://localhost:8765/');
  await page.evaluate(() => {
    window.ac = new AudioContext();
  });
  for (let i = 0; i < stations.length; i += 10) {
    const rows = stations.slice(i, i + 10);
    const result = await page.evaluate(
      (urls) =>
        Promise.all(
          urls.map(async (url) => {
            const a = new Audio();
            a.crossOrigin = 'anonymous';
            const node = window.ac.createMediaElementSource(a),
              meter = window.ac.createAnalyser();
            node.connect(meter);
            const data = new Uint8Array(1024);
            a.src = url;
            let failed = false;
            a.play().catch(() => (failed = true));
            let ok = false;
            for (let j = 0; j < 40 && !failed; j++) {
              await new Promise((resolve) => setTimeout(resolve, 200));
              meter.getByteFrequencyData(data);
              if (a.currentTime > 0 && data.some((v) => v > 4)) {
                ok = true;
                break;
              }
            }
            a.pause();
            a.removeAttribute('src');
            a.load();
            node.disconnect();
            meter.disconnect();
            return ok;
          })
        ),
      rows.map((s) => s.url_resolved)
    );
    rows.forEach((s, j) => (s.analysable = result[j]));
    console.log(i, result.filter(Boolean).length);
  }
  const count = stations.filter((s) => s.analysable).length;
  console.log('Total', stations.length, count);
  if (count) await writeFile(file, JSON.stringify(stations, null, 2) + '\n');
} finally {
  await browser.close();
}
