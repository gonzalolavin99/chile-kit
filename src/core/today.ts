// The one place in src/core that touches the JS date object and Intl: it turns an
// instant into a Chilean calendar day. All calendar arithmetic stays in date.ts.
import { toPlainDate, type PlainDate } from './date';

/** Time zones in use in Chile (IANA names). */
export type ChileZone = 'America/Santiago' | 'America/Punta_Arenas' | 'Pacific/Easter';

/** The three Chilean IANA time zones accepted by `chileToday`. */
export const CHILE_ZONES: readonly ChileZone[] = Object.freeze([
  'America/Santiago',
  'America/Punta_Arenas',
  'Pacific/Easter',
]);

/**
 * Calendar day in Chile at a given instant, using the runtime's time-zone data
 * (`Intl.DateTimeFormat` with `timeZone`), so daylight saving changes follow the
 * tz database shipped with the runtime.
 *
 * - `America/Santiago`: mainland Chile (default).
 * - `America/Punta_Arenas`: Magallanes, no daylight saving since 2017.
 * - `Pacific/Easter`: Easter Island.
 *
 * @param now - Instant to convert; defaults to the current time. Inject it in tests.
 * @param zone - One of `CHILE_ZONES`. Default `'America/Santiago'`.
 * @throws {TypeError} if `now` is not a JS date object.
 * @throws {RangeError} if `now` is an invalid date, the zone is not Chilean, or the day falls outside 1900–9999.
 * @example
 * chileToday(new Date('2026-04-05T02:59:59Z')); // '2026-04-04' (23:59 in Santiago)
 * chileToday(new Date('2026-07-01T03:30:00Z'), 'America/Punta_Arenas'); // '2026-07-01'
 */
export function chileToday(
  // eslint-disable-next-line no-restricted-globals -- the default instant is "now"
  now: Date = new Date(),
  zone: ChileZone = 'America/Santiago',
): PlainDate {
  // eslint-disable-next-line no-restricted-globals -- only to check the argument's type
  if (!(now instanceof Date)) {
    throw new TypeError('chileToday: now must be a JS date object');
  }
  if (Number.isNaN(now.getTime())) {
    throw new RangeError('chileToday: now is an invalid date');
  }
  if (!CHILE_ZONES.includes(zone)) {
    throw new RangeError(`chileToday: zone must be one of ${CHILE_ZONES.join(', ')}`);
  }
  const parts = new Intl.DateTimeFormat('en-US', {
    timeZone: zone,
    calendar: 'gregory',
    numberingSystem: 'latn',
    year: 'numeric',
    month: 'numeric',
    day: 'numeric',
  }).formatToParts(now);
  const get = (type: 'year' | 'month' | 'day') => Number(parts.find((p) => p.type === type)?.value);
  return toPlainDate({ year: get('year'), month: get('month'), day: get('day') });
}
