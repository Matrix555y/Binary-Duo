import { useState, type FormEvent } from 'react';
import { cities, GENRES } from './lib/data';

export default function AddBand() {
  const [url, setUrl] = useState('');
  function prepare(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const read = (key: string) => String(form.get(key) || '').trim();
    const name = read('name');
    const city = read('city');
    const slug = read('id');
    const source = read('source');
    const values = [
      slug,
      name,
      city,
      read('genre'),
      '',
      read('description'),
      ...Array(11).fill(''),
      source,
      '',
      'false',
      '',
    ];
    const row = values.map((value) => '"' + value.replaceAll('"', '""') + '"').join(',');
    const issue = new URL('https://github.com/Matrix555y/Binary-Duo/issues/new');
    issue.searchParams.set('title', 'Добавить группу «' + name + '»');
    issue.searchParams.set(
      'body',
      'Источник: ' + source + '\n\nСтрока для проверки:\n\n```csv\n' + row + '\n```'
    );
    setUrl(issue.href);
  }
  return (
    <details className="add-band">
      <summary>Добавить группу</summary>
      <form onSubmit={prepare} onInput={() => setUrl('')}>
        <p>Укажите публичный источник с городом и жанром. Команда проверит заявку на GitHub.</p>
        <label>
          Название
          <input name="name" required maxLength={70} pattern=".*\S.*" />
        </label>
        <label>
          Идентификатор латиницей
          <input
            name="id"
            required
            maxLength={50}
            pattern="[a-z0-9]+(-[a-z0-9]+)*"
            placeholder="group-city"
          />
        </label>
        <label>
          Город
          <select name="city">
            {cities.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Жанр
          <select name="genre">
            {Object.entries(GENRES).map(([id, [label]]) => (
              <option key={id} value={id}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Описание
          <input name="description" maxLength={140} required pattern=".*\S.*" />
        </label>
        <label>
          Источник
          <input
            type="url"
            name="source"
            required
            maxLength={300}
            pattern="https://.+"
            placeholder="https://…"
          />
        </label>
        <button className="action">Подготовить заявку</button>
        {url && (
          <a href={url} target="_blank" rel="noreferrer">
            Открыть черновик на GitHub ↗
          </a>
        )}
      </form>
    </details>
  );
}
