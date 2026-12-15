import type { ResponsePlan, Action } from './navigator';
import { mentionedCities } from './search';

export function radioChat(q: string, inConversation = false): ResponsePlan | undefined {
  const text = q
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^а-яa-z0-9]+/g, ' ')
    .trim();
  const subject = /радио|эфир|станци|музык/.test(text);
  const city = mentionedCities(text)[0];
  const reply = (message: string, action?: Action): ResponsePlan => ({
    mode: 'local',
    reply: message,
    actions: action ? [action] : [],
    followups:
      action?.type === 'radio' && action.command === 'stop'
        ? ['Продолжи эфир', 'Включи топовое радио']
        : ['Следующая станция', 'Удиви меня', 'Останови радио'],
  });
  if (
    /концерт|афиш|недел|маршрут|разогрев|групп|^тур | тур /.test(text) &&
    !/радио|эфир/.test(text)
  )
    return undefined;
  const control = subject || inConversation;
  if (/(^| )не (выключ|останавливай|переключ)/.test(text)) return undefined;
  if (control && /выключ|останови|поставь на паузу|^стоп|^пауз/.test(text))
    return reply('Эфир остановлен.', { type: 'radio', command: 'stop' });
  if (/(^| )не (включ|ставь|запускай|надо|нужно)/.test(text)) return undefined;
  if (control && /продолж|возобнов/.test(text))
    return reply('Возвращаюсь к эфиру.', { type: 'radio', command: 'resume' });
  if (
    control &&
    /следующ|переключ|другую|другое|смени|не играет|не слышно|молчит|не работает|^дальше$/.test(
      text
    )
  )
    return reply('Попробуем другую станцию.', { type: 'radio', command: 'next' });
  if (control && /что (сейчас )?играет|что за станция|какая станция/.test(text))
    return reply('Покажу станцию. Название трека мне недоступно.');
  const choose =
    /люб(ой|ую|ая|ое|ого)|усмотрени|выбери сам|выбирай сам|удиви|без разницы|рандом|случайн/.test(
      text
    );
  const play =
    /включ|поставь|поставить|запусти|запускай|давай|хочу послушать|хочу слушать|подбери/.test(text);
  const tune =
    /радио|эфир|радиостанци/.test(text) &&
    (play || choose || city || /^(радио|эфир|топовое радио|популярное радио)$/.test(text));
  if (/^(как |зачем |почему |что такое )/.test(text)) return undefined;
  const changeCity = city && /^(а )?(из |в )?[а-я-]+$/.test(text);
  if (!(tune || (play && subject) || (inConversation && (choose || changeCity)))) return undefined;
  if (city && !choose)
    return reply('Ищу эфир рядом с городом ' + city.name + '.', {
      type: 'play_radio_near',
      cityIds: [city.id],
    });
  if (choose)
    return reply('Выбираю случайный музыкальный эфир. Можно сказать «Дальше» или «Стоп».', {
      type: 'radio',
      command: 'random',
    });
  return reply('Включаю музыку. Если станция не ответит, попробую другую.', {
    type: 'radio',
    command: 'top',
  });
}
