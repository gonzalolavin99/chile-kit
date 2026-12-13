import { MAX_YEAR, MIN_YEAR, toPlainDate, type PlainDate } from '../core/date';

/**
 * Easter Sunday (Western, Gregorian calendar) for a year.
 *
 * Uses the anonymous Gregorian algorithm (Meeus/Jones/Butcher), which is pure
 * integer arithmetic. Checked against a published table for 1900–2100
 * (docs/SOURCES.md). Good Friday and Holy Saturday, Chilean holidays, are
 * `addDays(easterSunday(year), -2)` and `-1`.
 *
 * @throws TypeError if `year` is not a number.
 * @throws RangeError if `year` is not an integer between 1900 and 9999.
 *
 * @example
 * easterSunday(2026); // '2026-04-05'
 * easterSunday(2027); // '2027-03-28'
 */
export function easterSunday(year: number): PlainDate {
  if (typeof year !== 'number') {
    throw new TypeError('year must be a number');
  }
  if (!Number.isInteger(year) || year < MIN_YEAR || year > MAX_YEAR) {
    throw new RangeError(`year must be an integer between ${MIN_YEAR} and ${MAX_YEAR}`);
  }
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const n = h + l - 7 * m + 114;
  return toPlainDate({ year, month: Math.floor(n / 31), day: (n % 31) + 1 });
}
