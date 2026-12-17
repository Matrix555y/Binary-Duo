import type { Profile } from './routing.mjs';
import { venues } from './venues';
import { mentionedCities } from '../lib/search';
import type { ResponsePlan } from '../lib/navigator';
export type TravelAction =
  | { type: 'route_to'; cityId: string; venue?: string; profile?: Profile }
  | { type: 'set_travel_mode'; profile: Profile };
const normalize = (q: string) =>
  q
    .toLowerCase()
    .replaceAll('ё', 'е')
    .replace(/[^а-яa-z0-9]+/g, ' ')
    .trim();
export function travelChat(text: string, current: string): ResponsePlan | undefined {
  const q = normalize(text);
  const profile: Profile | undefined = /пешком|пеший|дойти/.test(q)
    ? 'foot-walking'
    : /велосипед|велике/.test(q)
      ? 'cycling-regular'
      : /машине|авто|машиной/.test(q)
        ? 'driving-car'
        : /по воздуху/.test(q)
          ? 'air'
          : undefined;
  const plan = (reply: string, actions: TravelAction[] = []): ResponsePlan => ({
    mode: 'local',
    reply,
    actions,
    followups: ['Пешком', 'На машине', 'На велосипеде'],
  });
  if (
    profile &&
    /^(а |теперь |давай )?(пешком|на машине|на авто|авто|на велосипеде|велосипед|по воздуху)$/.test(
      q
    )
  )
    return plan('Выбрано «' + q + '». Для нового пути назовите площадку.', [
      { type: 'set_travel_mode', profile },
    ]);
  if (!/маршрут (до|к|в|на) |как (дойти|доехать|добраться)|путь (до|к) |проведи (к|до) /.test(q))
    return;
  const place = mentionedCities(q)[0];
  const matches = venues.filter((v) => {
    if (place && v.cityId !== place.id) return false;
    const name = normalize(v.name);
    return (
      q.includes(name) ||
      (name.includes('филармони') && /филармони/.test(q)) ||
      (name === 'дом музыки' && /дом[ау]? музыки/.test(q)) ||
      (name === 'газпром арена' && /газпром арен/.test(q)) ||
      (name.includes('сайдашева') && q.includes('сайдашев')) ||
      (name.includes('октябрьский') && /октябрьск/.test(q))
    );
  });
  const venue = matches.length === 1 ? matches[0] : matches.find((v) => v.cityId === current);
  if (venue)
    return plan('Открываю маршрут · ' + venue.name, [
      { type: 'route_to', cityId: venue.cityId, venue: venue.name, profile },
    ]);
  if (matches.length > 1) return plan('Уточните город площадки, например Калининград.');
  if (
    place &&
    /^(?:построй |покажи )?(?:маршрут|путь|как доехать|как дойти|как добраться|проведи) (?:до|в|к) (?:санкт )?[а-яa-z]+(?: (?:пешком|на машине|на велосипеде))?$/.test(
      q
    )
  )
    return plan('Открываю город ' + place.name + '. Выберите площадку на карте.', [
      { type: 'route_to', cityId: place.id, profile },
    ]);
  return plan('Не нашёл точную площадку. Попробуйте «Маршрут до Дома музыки».');
}
