import { expect, test } from 'vitest';
import { readTourLink, tourUrl } from './tourLink';

test('ссылка сохраняет старт и жанр и отбрасывает неизвестные параметры', () => {
  const link = tourUrl('https://example.test/#other', ['kaliningrad', 'yakutsk'], 'postpunk');
  expect(readTourLink(new URL(link).hash)).toEqual({
    ids: ['kaliningrad', 'yakutsk'],
    genre: 'postpunk',
  });
  expect(readTourLink('#tour=yakutsk,test,yakutsk,kaliningrad&genre=__proto__')).toEqual({
    ids: ['yakutsk', 'kaliningrad'],
    genre: '',
  });
});
