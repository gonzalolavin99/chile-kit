import { err, ok, type Result } from './result';

/** Calendar day as `"YYYY-MM-DD"`, e.g. `"2026-12-06"`. */
export type PlainDate = `${number}-${number}-${number}`;

/** Calendar day as numbers; `month` is 1-12. */
export interface CalendarDate {
  year: number;
  month: number;
  day: number;
}

/** Any accepted representation of a calendar day. */
export type DateInput = PlainDate | CalendarDate;

/** Stable error codes returned by `toCalendarDate`. */
export type DateError = 'INVALID_FORMAT' | 'INVALID_MONTH' | 'INVALID_DAY' | 'OUT_OF_RANGE';

/** First supported year (1900-01-01). */
export const MIN_YEAR = 1900;
/** Last supported year (9999-12-31). */
export const MAX_YEAR = 9999;

/** Epoch day of 1900-01-01. */
export const MIN_EPOCH_DAY = -25567;
/** Epoch day of 9999-12-31. */
export const MAX_EPOCH_DAY = 2932896;

const dateErrorMessages: Readonly<Record<DateError, string>> = Object.freeze({
  INVALID_FORMAT:
    'Expected a "YYYY-MM-DD" string or a { year, month, day } object with integer fields',
  INVALID_MONTH: 'Month must be between 1 and 12',
  INVALID_DAY: 'Day does not exist in that month',
  OUT_OF_RANGE: 'Year must be between 1900 and 9999',
});

/** Spanish messages for `DateError` codes, for user interfaces. */
export const dateErrorMessagesEs: Readonly<Record<DateError, string>> = Object.freeze({
  INVALID_FORMAT: 'Se esperaba un texto "AAAA-MM-DD" o un objeto { year, month, day } con enteros',
  INVALID_MONTH: 'El mes debe estar entre 1 y 12',
  INVALID_DAY: 'El día no existe en ese mes',
  OUT_OF_RANGE: 'El año debe estar entre 1900 y 9999',
});

const MONTH_DAYS = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const PLAIN_DATE_RE = /^([0-9]{4})-([0-9]{2})-([0-9]{2})$/;

/**
 * Gregorian leap-year rule.
 *
 * @example
 * isLeapYear(2000); // true
 * isLeapYear(1900); // false
 */
export function isLeapYear(year: number): boolean {
  return year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
}

/**
 * Number of days in a month.
 *
 * @throws {RangeError} if `month` is not an integer from 1 to 12.
 * @example
 * daysInMonth(2024, 2); // 29
 */
export function daysInMonth(year: number, month: number): number {
  if (!Number.isInteger(month) || month < 1 || month > 12) {
    throw new RangeError('daysInMonth: ' + dateErrorMessages.INVALID_MONTH);
  }
  if (month === 2 && isLeapYear(year)) return 29;
  return MONTH_DAYS[month - 1] as number;
}

function fail(code: DateError): Result<CalendarDate, DateError> {
  return err(code, dateErrorMessages[code]);
}

/**
 * Validates a calendar day (1900-01-01 to 9999-12-31). Never throws.
 * Accepts only `"YYYY-MM-DD"` (no spaces, no time) or `{ year, month, day }`.
 *
 * @example
 * toCalendarDate('2024-02-29'); // { ok: true, value: { year: 2024, month: 2, day: 29 } }
 * toCalendarDate('2026-02-30'); // { ok: false, error: 'INVALID_DAY', message: '…' }
 */
export function toCalendarDate(input: unknown): Result<CalendarDate, DateError> {
  let year: number;
  let month: number;
  let day: number;
  if (typeof input === 'string') {
    const m = PLAIN_DATE_RE.exec(input);
    if (!m) return fail('INVALID_FORMAT');
    year = Number(m[1]);
    month = Number(m[2]);
    day = Number(m[3]);
  } else if (typeof input === 'object' && input !== null) {
    const o = input as Record<string, unknown>;
    if (
      typeof o.year !== 'number' ||
      typeof o.month !== 'number' ||
      typeof o.day !== 'number' ||
      !Number.isInteger(o.year) ||
      !Number.isInteger(o.month) ||
      !Number.isInteger(o.day)
    ) {
      return fail('INVALID_FORMAT');
    }
    year = o.year;
    month = o.month;
    day = o.day;
  } else {
    return fail('INVALID_FORMAT');
  }
  if (year < MIN_YEAR || year > MAX_YEAR) return fail('OUT_OF_RANGE');
  if (month < 1 || month > 12) return fail('INVALID_MONTH');
  if (day < 1 || day > daysInMonth(year, month)) return fail('INVALID_DAY');
  return ok({ year, month, day });
}

/**
 * Whether the input is a valid calendar day.
 *
 * @example
 * isValidDate('2100-02-29'); // false
 */
export function isValidDate(input: unknown): boolean {
  return toCalendarDate(input).ok;
}

function assertDate(input: unknown, fn: string): CalendarDate {
  const r = toCalendarDate(input);
  if (!r.ok) throw new RangeError(`${fn}: ${r.message}`);
  return r.value;
}

/**
 * Formats a calendar day as a zero-padded `"YYYY-MM-DD"`.
 *
 * @throws {RangeError} if the day is invalid.
 * @example
 * toPlainDate({ year: 2026, month: 1, day: 5 }); // '2026-01-05'
 */
export function toPlainDate(d: CalendarDate): PlainDate {
  const v = assertDate(d, 'toPlainDate');
  const mm = String(v.month).padStart(2, '0');
  const dd = String(v.day).padStart(2, '0');
  return `${String(v.year).padStart(4, '0')}-${mm}-${dd}` as PlainDate;
}

/**
 * Days since 1970-01-01 (= 0) for a valid calendar day (civil-days algorithm).
 * Internal: not exported from the package.
 */
export function toEpochDay(d: CalendarDate): number {
  const y = d.month <= 2 ? d.year - 1 : d.year;
  const era = Math.floor(y / 400);
  const yoe = y - era * 400;
  const mp = (d.month + 9) % 12;
  const doy = Math.floor((153 * mp + 2) / 5) + d.day - 1;
  const doe = yoe * 365 + Math.floor(yoe / 4) - Math.floor(yoe / 100) + doy;
  return era * 146097 + doe - 719468;
}

/** Inverse of `toEpochDay`. Internal: not exported from the package. */
export function fromEpochDay(n: number): CalendarDate {
  const z = n + 719468;
  const era = Math.floor(z / 146097);
  const doe = z - era * 146097;
  const yoe = Math.floor(
    (doe - Math.floor(doe / 1460) + Math.floor(doe / 36524) - Math.floor(doe / 146096)) / 365,
  );
  const y = yoe + era * 400;
  const doy = doe - (365 * yoe + Math.floor(yoe / 4) - Math.floor(yoe / 100));
  const mp = Math.floor((5 * doy + 2) / 153);
  const day = doy - Math.floor((153 * mp + 2) / 5) + 1;
  const month = mp < 10 ? mp + 3 : mp - 9;
  return { year: month <= 2 ? y + 1 : y, month, day };
}

/**
 * Adds (or subtracts, with a negative number) whole days.
 *
 * @throws {RangeError} on an invalid day, a non-integer `days`, or a result outside 1900-9999.
 * @example
 * addDays('2024-02-28', 1); // '2024-02-29'
 */
export function addDays(date: DateInput, days: number): PlainDate {
  if (!Number.isSafeInteger(days)) {
    throw new RangeError('addDays: days must be an integer');
  }
  const n = toEpochDay(assertDate(date, 'addDays')) + days;
  if (n < MIN_EPOCH_DAY || n > MAX_EPOCH_DAY) {
    throw new RangeError('addDays: ' + dateErrorMessages.OUT_OF_RANGE);
  }
  return toPlainDate(fromEpochDay(n));
}

/**
 * ISO weekday: 1 = Monday ... 7 = Sunday.
 *
 * @throws {RangeError} on an invalid day.
 * @example
 * dayOfWeek('2026-12-07'); // 1
 */
export function dayOfWeek(date: DateInput): 1 | 2 | 3 | 4 | 5 | 6 | 7 {
  const z = toEpochDay(assertDate(date, 'dayOfWeek'));
  // 1970-01-01 was a Thursday (4); double modulo because `%` is negative before 1970.
  return (((((z + 3) % 7) + 7) % 7) + 1) as 1 | 2 | 3 | 4 | 5 | 6 | 7;
}

/**
 * Orders two days; usable with `Array.prototype.sort`.
 *
 * @throws {RangeError} on an invalid day.
 * @example
 * compare('2026-12-07', '2026-12-08'); // -1
 */
export function compare(a: DateInput, b: DateInput): -1 | 0 | 1 {
  const x = toEpochDay(assertDate(a, 'compare'));
  const y = toEpochDay(assertDate(b, 'compare'));
  return x < y ? -1 : x > y ? 1 : 0;
}

/**
 * Signed number of days from `from` to `to` (positive if `to` is later).
 *
 * @throws {RangeError} on an invalid day.
 * @example
 * daysBetween('2000-02-28', '2000-03-01'); // 2
 */
export function daysBetween(from: DateInput, to: DateInput): number {
  return toEpochDay(assertDate(to, 'daysBetween')) - toEpochDay(assertDate(from, 'daysBetween'));
}
