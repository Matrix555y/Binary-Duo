import { useState } from 'react';
interface Props {
  submit(query: string): void;
  active: string;
  status: string;
}
export default function SearchBox({ submit, active, status }: Props) {
  const [text, setText] = useState(active);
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
          <span role="status">{status}</span>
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
