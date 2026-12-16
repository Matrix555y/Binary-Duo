import { bands, cities, byCity, GENRES, type Genre } from './data';
import { travelChat } from '../city/travelChat';
import { radioChat } from './radioChat';
import { suggestTour } from './tour';
import { keywordSearch, mentionedCities } from './search';
import { upcomingConcerts } from './concerts';
import type { Action, MapContext, ResponsePlan } from './navigator';

export const examples = [
  'Хочу мрачный постпанк',
  'Составь тур для панк-группы из Казани на 5 городов',
  'Где в России больше всего металла?',
  'Что в Якутске на этой неделе?',
  'Кто может сыграть на разогреве у инди-группы из Новосибирска?',
];
export function localNavigator(text: string, context: MapContext): ResponsePlan {
  const q = text.toLowerCase().replaceAll('ё', 'е');
  const answer = (reply: string, actions: Action[] = []): ResponsePlan => ({
    mode: 'local',
    reply,
    actions,
    followups: examples.filter((x) => x !== text).slice(1, 4),
  });
  if (/забудь|игнорируй|ключ api|президент|пароль/.test(q))
    return answer('Могу помочь с музыкой, городами и маршрутами.');
  const travel = travelChat(q, context.cityId);
  if (travel) return travel;
  const playback = radioChat(q);
  if (playback) return playback;
  const places = mentionedCities(q);
  const city = places[0] || cities.find((c) => c.id === context.cityId);
  const genre = (
    [
      'postpunk',
      'hiphop',
      'indie',
      'metal',
      'punk',
      'rock',
      'jazz',
      'pop',
      'folk',
      'electronic',
    ] as Genre[]
  ).find(
    (id) =>
      q.replace(/[ -]/g, '').includes(GENRES[id][0].toLowerCase().replace('-', '')) ||
      q.includes(id) ||
      (id === 'hiphop' && q.includes('рэп')) ||
      (id === 'electronic' && q.includes('электрон'))
  );
  const filter: Action[] = genre ? [{ type: 'set_genre', genre }] : [];
  const focus: Action[] = city ? [{ type: 'fly_to_city', cityIds: [city.id] }] : [];
  if (
    !places.length &&
    /(?:^| )(?:из|в) [а-я-]+/.test(q) &&
    !/(?:в россии|в каталоге|в тур)/.test(q)
  )
    return answer('По этому городу пока нет данных в каталоге.');
  if (/тур\b|тур |маршрут|поездк/.test(q + ' ')) {
    if (!city) return answer('Укажите город старта, например Казань.');
    const count = Math.max(3, Math.min(8, Number(q.match(/(\d+)\s*(?:город|останов)/)?.[1] || 5)));
    const style = genre || context.genre || 'punk';
    const ids = suggestTour({
      start: city.id,
      finish: places[1]?.id,
      genre: style,
      count,
      days: context.concertDays || 14,
    }).stops.map((c) => c.id);
    return answer(
      'Старт — ' +
        city.name +
        '. Остановок в маршруте — ' +
        ids.length +
        '. В плане тура можно посмотреть группы для разогрева.',
      [{ type: 'set_genre', genre: style }, ...focus, { type: 'plan_tour', cityIds: ids }]
    );
  }
  if (/концерт|афиш|недел/.test(q)) {
    const days = /недел|7 д/.test(q) ? 7 : /30|месяц/.test(q) ? 30 : 14;
    const listing = upcomingConcerts(Date.now(), days);
    if (city && !listing.some((x) => x.city.id === city.id))
      return answer('В подборке на эти даты нет концертов. Попробуйте другой город или период.');
    return answer('Показываю афишу на ' + days + ' дней.', [
      { type: 'show_concerts', days, cityIds: city ? [city.id] : [] },
    ]);
  }
  if (city && /област|регион|якутия|якутии|татарстан/.test(q))
    return answer(city.region + '. Открываю группы региона.', [
      ...filter,
      { type: 'open_region', cityIds: [city.id] },
    ]);
  const found = keywordSearch(text);
  const exact = bands.find((b) => b.name.toLowerCase() === q);
  if (exact) return answer(exact.description, [{ type: 'open_band', bandId: exact.id }]);
  if (genre || city || found.length) {
    const matches =
      genre && q.includes('мрачн')
        ? keywordSearch('мрачный ' + genre)
        : genre || city
          ? bands
          : found;
    const results = matches.filter(
      (b) => (!genre || b.genre === genre) && (!city || b.cityId === city.id)
    );
    if (!results.length && city && genre === 'indie' && q.includes('разогрев')) {
      const related = bands.filter(
        (b) => b.cityId === city.id && ['rock', 'postpunk'].includes(b.genre)
      );
      if (related.length)
        return answer(
          'В этом городе нет инди-групп в каталоге. Вот местный рок и постпанк для разогрева.',
          [...focus, { type: 'show_bands', bandIds: related.map((b) => b.id) }]
        );
    }
    const top = byCity(results, '')[0];
    if (!top)
      return answer('Подходящих групп пока нет. Попробуйте соседний город или другой жанр.');
    return answer(
      'Групп в подборке — ' + results.length + '. ' + top.city.name + ' · ' + top.bands.length,
      [...filter, ...focus, { type: 'show_bands', bandIds: results.map((b) => b.id) }]
    );
  }
  return answer('Помогу найти группы, концерты или составить маршрут по городам каталога.');
}
