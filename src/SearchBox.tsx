import { useEffect, useState } from 'react';
interface Props {
  submit(query: string): void;
  active: string;
}
export default function SearchBox({ submit, active }: Props) {
  const [text, setText] = useState(active);
  useEffect(() => setText(active), [active]);
  return (
    <form
      className="search"
      role="search"
      onSubmit={(e) => {
        e.preventDefault();
        submit(text.trim());
      }}
    >
      <div>
        <input
          aria-label="Поиск групп"
          type="search"
          enterKeyHint="search"
          placeholder="Группа, жанр или город"
          maxLength={200}
          value={text}
          onChange={(e) => setText(e.target.value)}
        />
        <button className="search-go" aria-label="Найти группы" type="submit">
          Найти
        </button>
      </div>
      {active && (
        <div className="search-status">
          <span>Запрос: {active}</span>
          <button
            type="button"
            onClick={() => {
              setText('');
              submit('');
            }}
          >
            Сбросить
          </button>
        </div>
      )}
    </form>
  );
}
