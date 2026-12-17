import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
const read = (name) =>
  parse(readFileSync('data/' + name + '.csv'), {
    columns: true,
    trim: true,
    skip_empty_lines: true,
  });
const cities = new Map(read('cities').map((city) => [city.id, city.name]));
const bands = read('bands');
const pending = bands.filter((b) => b.verified === 'false');
const rows = [...pending, ...bands.filter((b) => b.verified === 'true')].map((band) => {
  const links = Object.entries(band)
    .filter(([key, value]) => key !== 'sourceUrl' && /^https?:/.test(value))
    .map(([key, value]) => '[' + key + '](<' + value + '>)')
    .join(' · ');
  return (
    (band.verified === 'true' ? '| ☑ | ' : '| ☐ | ') +
    [
      band.id,
      band.name,
      cities.get(band.cityId),
      band.genre,
      '[Источник](<' + band.sourceUrl + '>)',
      links,
    ].join(' | ') +
    ' |'
  );
});
writeFileSync(
  'data/VERIFY.md',
  [
    '# Ручная проверка каталога',
    '',
    `Проверено командой — ${bands.length - pending.length} из ${bands.length}. Ждут проверки — ${pending.length}. Они идут в начале таблицы.`,
    '',
    'Сверьте город, жанр и ссылки. Результат проверки внесите в поле verified файла bands.csv. Этот список для печати.',
    '',
    '| Проверено | ID | Артист | Город | Жанр | Источник | Ссылки |',
    '| --- | --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n')
);
