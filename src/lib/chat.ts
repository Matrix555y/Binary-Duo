import { bands, cities, GENRES, type Band } from './data';
import { localNavigator, examples } from './localNavigator';
import { mentionedCities, keywordSearch } from './search';
import { refusal, unrelated } from './topic.mjs';
import type { MapContext, ResponsePlan } from './navigator';

import { travelChat } from '../city/travelChat';
import { radioChat } from './radioChat';

export type ChatPlan = ResponsePlan & {
  selection: Band[];
  radio?: boolean;
  task?: 'recommend' | 'compare' | 'detail' | 'support';
};
export function chatPlan(
  text: string,
  context: MapContext,
  previous: Band[],
  radioContext = false
): ChatPlan {
  const q = text.toLowerCase().replaceAll('ё', 'е').trim();
  const say = (reply: string, followups = examples.slice(0, 3)): ChatPlan => ({
    reply,
    actions: [],
    followups,
    mode: 'local',
    selection: [],
  });
  if (unrelated(text)) return say(refusal);
  if (/^(привет|здравствуй(те)?|что ты умеешь|помощь|как дела|спасибо|хай)[ !?.]*$/.test(q))
    return say(
      'Привет! Я подбираю музыку из каталога, сравниваю группы и помогаю с турами. Что хочется послушать?'
    );
  if (/как (составить|построить|спланировать).*(тур|маршрут)/.test(q))
    return say(
      'Укажите жанр, старт и число городов от 3 до 8. Например, выберите запрос ниже. В плане тура можно уточнить финиш и скачать афишу.',
      [examples[1]]
    );
  if (/как (включить|слушать|найти).*радио/.test(q))
    return say(
      'Откройте «Мировое радио» внизу карты и выберите станцию. Или назовите город, чтобы найти эфир рядом.',
      ['Радио из Калининграда']
    );
  const travel = travelChat(q, context.cityId);
  if (travel) return { ...travel, selection: [] };
  const playback = radioChat(q, radioContext);
  if (playback) return { ...playback, radio: true, selection: [] };
  if (/^(выбери |покажи )?(любой|случайный) город/.test(q)) {
    const city = cities[Math.floor(Math.random() * cities.length)];
    return {
      ...say(
        'Давайте заглянем сюда — ' + city.name + '. Показать местные группы или включить радио?',
        ['Группы из ' + city.name, 'Радио из ' + city.name]
      ),
      actions: [{ type: 'fly_to_city', cityIds: [city.id] }],
    };
  }
  const named = bands
    .filter((b) => q.includes(b.name.toLowerCase().replaceAll('ё', 'е')))
    .sort((a, b) => q.indexOf(a.name.toLowerCase()) - q.indexOf(b.name.toLowerCase()));
  if (/связаться|контакт|написать группе|где (их )?послушать/.test(q)) {
    const selection = named.length ? named : previous;
    if (!selection.length) return say('О какой группе речь? Напишите название из каталога.');
    const reply = q.includes('послушать')
      ? 'В карточках ниже есть опубликованные ссылки. Если стриминга нет, загляните в источник группы.'
      : selection.some((b) => b.bookingContact)
        ? 'Способы связи указаны в карточках ниже. Пишете группе вы сами.'
        : 'Для этой подборки нет контактов для букинга. Проверьте официальные страницы в карточках.';
    return { ...say(reply, ['Кого ещё?']), selection };
  }
  const compare = /сравни|чем (они |эти группы )?отличаются|в чем разница/.test(q);
  const detail = /подробн|расскажи|кто (они|это)|что за групп|откуда|первую|вторую/.test(q);
  const next =
    /^(а )?(кого (еще|послушать)|что (еще|послушать)|еще|другие|похожие|кого посоветуешь|что посоветуешь|посоветуй музыку)[?!. ]*$/.test(
      q
    );
  const city = mentionedCities(q)[0];
  const style = /рок|панк|метал|инди|джаз|фолк|поп|хип|рэп|электрон/.test(q);
  const followCity =
    city &&
    /^а (в|из) /.test(q) &&
    !style &&
    previous.length &&
    previous.every((b) => b.genre === previous[0].genre);
  const search = followCity ? GENRES[previous[0].genre][0] + ' ' + city.name : text;
  const command = /маршрут|тур |концерт|афиш|недел|эфир|радио|разогрев/.test(q + ' ');
  const aboutPrevious =
    previous.length &&
    !city &&
    !style &&
    !command &&
    /они|них|перв|втор|подробн|эти|отличаются|сравни|послушать|похож|еще|посоветуешь|другие|их|расскажи/.test(
      q
    );
  if (
    !named.length &&
    !city &&
    !style &&
    !command &&
    !aboutPrevious &&
    !next &&
    !compare &&
    !keywordSearch(text).length
  )
    return say(refusal);
  let result = localNavigator(search, context);
  let selection: Band[] = [];
  if (named.length && !command) selection = named;
  else if (aboutPrevious && (detail || compare || next)) {
    if (/втор/.test(q) && previous.length < 2)
      return say('В последней подборке только одна группа. Показать похожие?', ['Похожие']);
    if (compare) selection = previous.slice(0, 2);
    else if (next && /еще|похож|другие/.test(q)) {
      selection = bands
        .filter((b) => b.genre === previous[0].genre && !previous.includes(b))
        .slice(0, 5);
      if (!selection.length)
        return say('Других групп этого жанра в каталоге пока нет. Попробуем другой стиль?');
    } else selection = previous.slice(/втор/.test(q) ? 1 : 0, /втор/.test(q) ? 2 : 1);
  } else if (next && !previous.length) selection = bands.filter((b) => b.verified).slice(0, 3);
  if (selection.length) {
    result = { ...result, actions: [{ type: 'show_bands', bandIds: selection.map((b) => b.id) }] };
  } else {
    const ids = result.actions.flatMap((a) =>
      a.type === 'show_bands' ? a.bandIds : a.type === 'open_band' ? [a.bandId] : []
    );
    selection = bands.filter((b) => ids.includes(b.id)).slice(0, 5);
  }
  if (compare && selection.length < 2)
    return say('Назовите две группы из каталога или сначала выберите подборку.');
  if (!selection.length) return { ...result, selection };
  const first = selection[0];
  const task = compare
    ? 'compare'
    : /разогрев/.test(q)
      ? 'support'
      : selection.length === 1
        ? 'detail'
        : 'recommend';
  const describe = (b: Band) =>
    b.name +
    ' — ' +
    GENRES[b.genre][0].toLowerCase() +
    ', ' +
    cities.find((c) => c.id === b.cityId)?.name +
    '. ' +
    b.description;
  const reply = compare
    ? selection.slice(0, 2).map(describe).join(' ')
    : task === 'detail'
      ? describe(first)
      : 'Начните с ' + first.name + '. ' + first.description;
  const followups =
    selection.length > 1
      ? ['Сравни первые две группы', 'Расскажи про первую', 'Кого ещё?']
      : ['Похожие', 'Как связаться?'];
  return { ...result, selection, reply, followups, task };
}
