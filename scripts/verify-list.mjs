import { readFileSync, writeFileSync } from 'node:fs';
import { parse } from 'csv-parse/sync';
const read = (name) =>
  parse(readFileSync('data/' + name + '.csv'), {
    columns: true,
    trim: true,
    skip_empty_lines: true,
  });
const cities = new Map(read('cities').map((city) => [city.id, city.name]));
const rows = read('bands').map((band) => {
  const links = Object.entries(band)
    .filter(([key, value]) => key !== 'sourceUrl' && /^https?:/.test(value))
    .map(([key, value]) => '[' + key + '](<' + value + '>)')
    .join(' · ');
  return (
    '| ☐ | ' +
    [
      band.id,
      band.name,
      cities.get(band.cityId),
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
    'Сверьте город, жанр и ссылки. Результат проверки внесите в поле verified файла bands.csv. Этот список для печати.',
    '',
    '| Проверено | ID | Группа | Город | sourceUrl | Ссылки |',
    '| --- | --- | --- | --- | --- | --- |',
    ...rows,
    '',
  ].join('\n')
);
