import {
  compare,
  dateErrorMessagesEs,
  toCalendarDate,
  toPlainDate,
  type DateError,
  type DateInput,
  type PlainDate,
} from '../core/date';
import { err, ok, type Result } from '../core/result';
import { CATALOG } from './catalog';
import { OVERRIDES } from './overrides';
import { applyRule } from './rules';

/** First year covered by the holiday catalog. */
export const HOLIDAYS_MIN_YEAR = 2000;
/** Last year covered by the holiday catalog. */
export const HOLIDAYS_MAX_YEAR = 2035;

/** Where a holiday applies. Regional holidays arrive with a later part of CK-09. */
export type HolidayScope =
  | { type: 'national' }
  | { type: 'regional'; regions: readonly string[]; communes?: readonly string[] };

/** One holiday on one day (docs/PLAN.md §5.2.1). */
export interface Holiday {
  date: PlainDate;
  /** Spanish name. */
  name: string;
  nameEn: string;
  kind: 'civil' | 'religious';
  scope: HolidayScope;
  /** Law that creates the holiday (docs/SOURCES.md has the full citation). */
  source: string;
  /** The day the holiday would fall on if a moving rule had not moved it. */
  movedFrom?: PlainDate;
}

/**
 * Error codes of `chile-kit/holidays`: the date errors of `chile-kit` core,
 * plus a year outside 2000–2035 and a range that ends before it starts.
 */
export type HolidayError = DateError | 'YEAR_OUT_OF_RANGE' | 'INVALID_RANGE';

const messages: Readonly<Record<'YEAR_OUT_OF_RANGE' | 'INVALID_RANGE', string>> = {
  YEAR_OUT_OF_RANGE: `Holidays are only known for ${HOLIDAYS_MIN_YEAR}–${HOLIDAYS_MAX_YEAR}`,
  INVALID_RANGE: 'The end of the range is before its start',
};

/** Spanish messages for `HolidayError`, for user interfaces. */
export const holidayErrorMessagesEs: Readonly<Record<HolidayError, string>> = Object.freeze({
  ...dateErrorMessagesEs,
  YEAR_OUT_OF_RANGE: `Solo se conocen los feriados de ${HOLIDAYS_MIN_YEAR} a ${HOLIDAYS_MAX_YEAR}`,
  INVALID_RANGE: 'La fecha final es anterior a la inicial',
});

function fail(code: 'YEAR_OUT_OF_RANGE' | 'INVALID_RANGE'): {
  ok: false;
  error: HolidayError;
  message: string;
} {
  return err(code, messages[code]);
}

function inRange(year: number): boolean {
  return Number.isInteger(year) && year >= HOLIDAYS_MIN_YEAR && year <= HOLIDAYS_MAX_YEAR;
}

function holidaysOf(year: number): Holiday[] {
  const list: Holiday[] = [];
  for (const entry of CATALOG) {
    if (year < entry.validFrom || (entry.validTo !== undefined && year > entry.validTo)) continue;
    const day = applyRule(entry.rule, year);
    if (day === null) continue;
    const holiday: Holiday = {
      date: day.date,
      name: entry.name,
      nameEn: entry.nameEn,
      kind: entry.kind,
      scope: { type: 'national' },
      source: entry.source,
    };
    if (day.movedFrom !== undefined) holiday.movedFrom = day.movedFrom;
    list.push(holiday);
  }
  for (const o of OVERRIDES) {
    if (!o.date.startsWith(`${year}-`)) continue;
    list.push({
      date: o.date,
      name: o.name,
      nameEn: o.nameEn,
      kind: o.kind,
      scope: { type: 'national' },
      source: o.source,
    });
  }
  // Stable sort: two holidays on one day keep catalog order.
  return list.sort((a, b) => compare(a.date, b.date));
}

function checkedDate(input: unknown): Result<PlainDate, HolidayError> {
  const r = toCalendarDate(input);
  if (!r.ok) return r;
  if (!inRange(r.value.year)) return fail('YEAR_OUT_OF_RANGE');
  return ok(toPlainDate(r.value));
}

/**
 * National holidays of a year, in date order: the permanent rules of Chilean
 * law plus the one-off holidays that a law declared for a single day, such as
 * 17 and 20 September 2010 or the 2002 and 2017 census days (docs/SOURCES.md).
 * Election days and regional holidays are not included yet.
 *
 * Two holidays on the same day are both listed. A holiday that falls on a
 * Sunday is not moved unless a law says so.
 *
 * @example
 * const r = getHolidays(2026);
 * if (r.ok) r.value.map((h) => h.date); // ['2026-01-01', '2026-04-03', …]
 * getHolidays(1999); // { ok: false, error: 'YEAR_OUT_OF_RANGE', … }
 */
export function getHolidays(year: number): Result<Holiday[], HolidayError> {
  if (!inRange(year)) return fail('YEAR_OUT_OF_RANGE');
  return ok(holidaysOf(year));
}

/**
 * Holidays on one day: empty when it is not a holiday, two entries when two holidays share it.
 *
 * @example
 * holidaysOn('2026-09-18'); // { ok: true, value: [{ name: 'Independencia Nacional', … }] }
 */
export function holidaysOn(date: DateInput): Result<Holiday[], HolidayError> {
  const d = checkedDate(date);
  if (!d.ok) return d;
  return ok(holidaysOf(Number(d.value.slice(0, 4))).filter((h) => h.date === d.value));
}

/**
 * Whether a day is a national holiday.
 *
 * @example
 * isHoliday('2026-09-18'); // { ok: true, value: true }
 * isHoliday('2026-09-21'); // { ok: true, value: false }
 */
export function isHoliday(date: DateInput): Result<boolean, HolidayError> {
  const r = holidaysOn(date);
  return r.ok ? ok(r.value.length > 0) : r;
}

/**
 * Holidays from `from` to `to`, both included, in date order.
 *
 * @example
 * getHolidaysBetween('2026-09-01', '2026-09-30'); // 18 and 19 September
 */
export function getHolidaysBetween(
  from: DateInput,
  to: DateInput,
): Result<Holiday[], HolidayError> {
  const a = checkedDate(from);
  if (!a.ok) return a;
  const b = checkedDate(to);
  if (!b.ok) return b;
  if (compare(a.value, b.value) > 0) return fail('INVALID_RANGE');
  const list: Holiday[] = [];
  for (let y = Number(a.value.slice(0, 4)); y <= Number(b.value.slice(0, 4)); y++) {
    for (const h of holidaysOf(y)) {
      if (compare(h.date, a.value) >= 0 && compare(h.date, b.value) <= 0) list.push(h);
    }
  }
  return ok(list);
}

/**
 * The first holiday strictly after `date`. When two holidays share that day,
 * the first in catalog order. `YEAR_OUT_OF_RANGE` when it would be after 2035.
 *
 * @example
 * nextHoliday('2026-12-13'); // { ok: true, value: { date: '2026-12-25', name: 'Navidad', … } }
 */
export function nextHoliday(date: DateInput): Result<Holiday, HolidayError> {
  const d = checkedDate(date);
  if (!d.ok) return d;
  for (let y = Number(d.value.slice(0, 4)); y <= HOLIDAYS_MAX_YEAR; y++) {
    const found = holidaysOf(y).find((h) => compare(h.date, d.value) > 0);
    if (found !== undefined) return ok(found);
  }
  return fail('YEAR_OUT_OF_RANGE');
}
