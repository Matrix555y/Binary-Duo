import { parse } from 'node-html-parser';
import { createHash } from 'node:crypto';

// Published local times have no offset. Use the venue's GeoNames zone for
// that date and reject any wall clock value which does not round-trip.
const formats = new Map();
export function localStart(value, timeZone) {
  if (!/^\d{4}-\d\d-\d\dT\d\d:\d\d:00$/.test(value)) return;
  const utc = Date.parse(value + 'Z');
  if (!Number.isFinite(utc) || !new Date(utc).toISOString().startsWith(value)) return;
  if (!formats.has(timeZone))
    formats.set(
      timeZone,
      new Intl.DateTimeFormat('en-GB', { timeZone, timeZoneName: 'longOffset' })
    );
  const offset = (t) =>
    formats
      .get(timeZone)
      .formatToParts(t)
      .find((p) => p.type === 'timeZoneName')
      .value.slice(3);
  const start = value.slice(0, 16) + offset(utc);
  if (!Number.isFinite(Date.parse(start)) || offset(Date.parse(start)) !== offset(utc)) return;
  return start;
}

export function readTour(html, sourceUrl, places, now = Date.now()) {
  if (!/^https:\/\/rolld\.ru\/artist\/[a-z0-9-]+$/.test(sourceUrl))
    throw Error('Источник вне каталога');
  const doc = parse(html);
  const data = JSON.parse(doc.querySelector('#__NEXT_DATA__')?.text || '{}');
  if (data.query?.artistId !== sourceUrl.split('/').pop()) throw Error('Другая афиша');
  const state = data.props.apolloState;
  const result = new Map();
  for (const link of doc.querySelectorAll('a[href^="/event/"][title]')) {
    const href = link.getAttribute('href');
    if (!/^\/event\/[a-z0-9_-]+$/.test(href)) continue;
    const entry = state['Event:' + href.slice(7)];
    if (
      !entry ||
      entry.categoryId !== 'concert' ||
      entry.cancelled !== false ||
      entry.online !== false ||
      entry.isActual !== true ||
      !entry.name ||
      /отмен|перенос|стендап|stand.?up|караоке|спектакль/i.test(entry.name)
    )
      continue;
    const venue = state[entry.locationByLocationId?.id];
    const chain = state[venue?.chain?.id]?.nodes;
    if (!venue?.name || !chain?.some((loc) => loc.id === 'Location:russia')) continue;
    const city = chain.map((loc) => state[loc.id]).find((c) => c?.hierarchyId === 300);
    const place = places.get(city?.slug);
    if (!place || !city.name || !link.getAttribute('title').includes(city.name)) continue;
    const startsAt = localStart(entry.dateStart, place.timezone);
    if (
      !startsAt ||
      Date.parse(startsAt) < now ||
      !link.parentNode.text.includes(startsAt.slice(11, 16))
    )
      continue;
    const eventUrl = new URL(href, sourceUrl).href;
    const id = 'roll-' + createHash('sha256').update(eventUrl).digest('hex').slice(0, 16);
    result.set(id, {
      id,
      cityId: place.cityId,
      title: entry.name.trim(),
      venue: venue.name.trim(),
      startsAt,
      sourceUrl,
      eventUrl,
    });
  }
  return [...result.values()];
}
