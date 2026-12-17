import { chromium } from 'playwright-core';
import { createServer } from 'vite';
import { mkdir, writeFile } from 'node:fs/promises';
await mkdir('preview', { recursive: true });
const server = await createServer({ server: { host: '127.0.0.1', port: 0 }, logLevel: 'error' });
const browser = await chromium.launch({ channel: 'msedge' });
try {
  await server.listen();
  const p = await browser.newPage();
  await p.route('**/*.radio-browser.info/**', (r) => r.fulfill({ json: [] }));
  await p.goto(server.resolvedUrls.local[0]);
  p.on('console', (m) => {
    if (m.text().startsWith('dB')) console.log(m.text());
  });
  const data = await p.evaluate(async () => {
    function wavBlob(buf) {
      const n = buf.length,
        d = new DataView(new ArrayBuffer(44 + n * 4)),
        w = (o, s) => [...s].forEach((c, i) => d.setUint8(o + i, c.charCodeAt(0)));
      w(0, 'RIFF');
      d.setUint32(4, 36 + n * 4, true);
      w(8, 'WAVEfmt ');
      d.setUint32(16, 16, true);
      d.setUint16(20, 1, true);
      d.setUint16(22, 2, true);
      d.setUint32(24, buf.sampleRate, true);
      d.setUint32(28, buf.sampleRate * 4, true);
      d.setUint16(32, 4, true);
      d.setUint16(34, 16, true);
      w(36, 'data');
      d.setUint32(40, n * 4, true);
      const L = buf.getChannelData(0),
        Rr = buf.getChannelData(1);
      for (let i = 0; i < n; i++) {
        d.setInt16(44 + i * 4, Math.max(-1, Math.min(1, L[i])) * 32767, true);
        d.setInt16(46 + i * 4, Math.max(-1, Math.min(1, Rr[i])) * 32767, true);
      }
      return new Blob([d], { type: 'audio/wav' });
    }

    const { play, composeEvents } = await import('/src/show/music.ts');
    const { BARS, BAR } = await import('/src/show/show.config.ts');
    const sr = 44100,
      ctx = new OfflineAudioContext(2, Math.ceil(sr * (BARS * BAR + 5)), sr);
    play(ctx, 0, composeEvents());
    const buf = await ctx.startRendering();
    let peak = 0,
      sum = 0;
    const power = [];
    for (let c = 0; c < 2; c++)
      buf.getChannelData(c).forEach((v, i) => {
        peak = Math.max(peak, Math.abs(v));
        sum += v * v;
        const s = Math.floor(i / sr);
        power[s] = (power[s] || 0) + v * v;
      });
    const db = (x) => +(20 * Math.log10(x)).toFixed(2);
    const rms = db(Math.sqrt(sum / (2 * buf.length)));
    const secs = power.map((x) => db(Math.sqrt(x / (2 * sr))));
    console.log(
      'dBFS peak ' + db(peak) + ' RMS (0–52 s) ' + rms + ' per second ' + secs.join(', ')
    );
    if (db(peak) > -3 || rms < -22 || rms > -16 || Math.min(...secs.slice(1, 47)) < -50)
      throw Error('audio levels');
    return await new Promise((resolve) => {
      const r = new FileReader();
      r.onload = () => resolve(r.result.split(',')[1]);
      r.readAsDataURL(wavBlob(buf));
    });
  });
  await writeFile(process.argv[2] || 'preview/show.wav', Buffer.from(data, 'base64'));
} finally {
  await browser.close();
  await server.close();
}
