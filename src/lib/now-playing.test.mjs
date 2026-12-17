import { test, expect } from 'vitest';
import { Readable } from 'node:stream';
import { allowedStream, publicAddress, readFirst, parseTitle } from '../../api/now-playing.mjs';
test('адрес вне каталога и непубличные IP отклоняются', () => {
  for (const id of ['https://example.org', 'https://127.0.0.1', 'unknown'])
    expect(allowedStream(id)).toBeUndefined();
  for (const ip of [
    '127.0.0.1',
    '192.168.0.4',
    '10.1.1.1',
    '169.254.169.254',
    '::1',
    '::ffff:127.0.0.1',
  ])
    expect(publicAddress(ip)).toBe(false);
  expect(publicAddress('8.8.8.8')).toBe(true);
});
test('читает один блок ICY на границе фрагментов', async () => {
  const data = Buffer.alloc(64);
  data.write("StreamTitle='Кино - Звезда';");
  const stream = Readable.from([
    Buffer.alloc(10),
    Buffer.from([4]),
    data.subarray(0, 6),
    data.subarray(6),
    Buffer.alloc(50),
  ]);
  stream.headers = { 'icy-metaint': '10' };
  expect(await readFirst(stream)).toBe('Кино - Звезда');
  expect(parseTitle(Buffer.from("StreamTitle='';"))).toBeNull();
});
