import {
  daysInMonth,
  fromEpochDay,
  toCalendarDate,
  toEpochDay,
  toPlainDate,
  type DateInput,
  type PlainDate,
} from '../core/date';
import { err, ok, type Result } from '../core/result';
import {
  HOLIDAYS_MAX_YEAR,
  HOLIDAYS_MIN_YEAR,
  getHolidays,
  holidayErrorMessagesEs,
  type Holiday,
  type HolidayError,
  type HolidayOptions,
} from '../holidays/holidays';

/**
 * Which days count as business days (docs/PLAN.md §5.3.1, docs/SOURCES.md):
 * - `standard`: Monday to Friday, except holidays.
 * - `administrative`: the same days. Ley 19.880 art. 25 makes Saturdays, Sundays
 *   and holidays *inhábiles* for administrative procedures.
 * - `banking`: `standard` without 31 December, when banks do not serve the public
 *   in person (Ley General de Bancos art. 38). It is not a legal holiday.
 * - `civil`: Monday to Saturday, except holidays: terms of days of the Código de
 *   Procedimiento Civil are suspended on *feriados* (art. 66), and Saturday is not one.
 */
export type BusinessCalendar = 'standard' | 'administrative' | 'banking' | 'civil';

/** The calendars, in the order of docs/PLAN.md §5.3.1. */
export const BUSINESS_CALENDARS: readonly BusinessCalendar[] = Object.freeze([
  'standard',
  'administrative',
  'banking',
  'civil',
]);

/**
 * Options of every business-day function. `region`, `commune` and
 * `includeRegional` add regional holidays exactly as in `chile-utils/holidays`.
 * `extraHolidays` adds days that are not business days for the caller
 * (a company's own day off, an election before chile-utils lists it).
 */
export interface BusinessDayOptions extends HolidayOptions {
  /** Default `standard`. */
  calendar?: BusinessCalendar;
  extraHolidays?: readonly DateInput[];
}

/** Options of `countBusinessDays`. */
export interface CountBusinessDaysOptions extends BusinessDayOptions {
  /** Count `from` too. Default `false`: the days after `from`, up to `to` included. */
  inclusive?: boolean;
}

/**
 * Error codes of `chile-utils/business-days`: those of `chile-utils/holidays`, plus an
 * unknown calendar, an invalid day in `extraHolidays` and a step count that is not
 * a whole number.
 */
export type BusinessDayError =
  HolidayError | 'INVALID_CALENDAR' | 'INVALID_EXTRA_HOLIDAY' | 'INVALID_COUNT';

type OwnError = 'INVALID_CALENDAR' | 'INVALID_EXTRA_HOLIDAY' | 'INVALID_COUNT';

const messages: Readonly<Record<OwnError, string>> = {
  INVALID_CALENDAR: 'Not a calendar: use standard, administrative, banking or civil',
  INVALID_EXTRA_HOLIDAY: 'extraHolidays must hold valid "YYYY-MM-DD" days',
  INVALID_COUNT: 'The number of business days must be a whole number',
};

/** Spanish messages for `BusinessDayError`, for user interfaces. */
export const businessDayErrorMessagesEs: Readonly<Record<BusinessDayError, string>> = Object.freeze(
  {
    ...holidayErrorMessagesEs,
    INVALID_CALENDAR: 'Calendario desconocido: usa standard, administrative, banking o civil',
    INVALID_EXTRA_HOLIDAY: 'extraHolidays debe tener solo fechas válidas "AAAA-MM-DD"',
    INVALID_COUNT: 'La cantidad de días hábiles debe ser un número entero',
  },
);

function fail(code: OwnError): { ok: false; error: BusinessDayError; message: string } {
  return err(code, messages[code]);
}

const MIN_DAY = toEpochDay({ year: HOLIDAYS_MIN_YEAR, month: 1, day: 1 });
const MAX_DAY = toEpochDay({ year: HOLIDAYS_MAX_YEAR, month: 12, day: 31 });

/** Checked options and a per-call cache of each year's closed days. */
interface Context {
  calendar: BusinessCalendar;
  holidayOptions: HolidayOptions;
  extra: Set<number>;
  closed: Map<number, Set<number>>;
}

function context(options: BusinessDayOptions | undefined): Result<Context, BusinessDayError> {
  const {
    calendar = 'standard',
    extraHolidays = [],
    region,
    commune,
    includeRegional,
  } = options ?? {};
  if (!BUSINESS_CALENDARS.includes(calendar)) return fail('INVALID_CALENDAR');
  if (!Array.isArray(extraHolidays)) return fail('INVALID_EXTRA_HOLIDAY');
  const extra = new Set<number>();
  for (const d of extraHolidays as readonly unknown[]) {
    const r = toCalendarDate(d);
    if (!r.ok) return fail('INVALID_EXTRA_HOLIDAY');
    extra.add(toEpochDay(r.value));
  }
  const holidayOptions: HolidayOptions = {};
  if (region !== undefined) holidayOptions.region = region;
  if (commune !== undefined) holidayOptions.commune = commune;
  if (includeRegional !== undefined) holidayOptions.includeRegional = includeRegional;
  // Checks the regional options once, with any year in range.
  const probe = getHolidays(HOLIDAYS_MIN_YEAR, holidayOptions);
  if (!probe.ok) return probe;
  return ok({ calendar, holidayOptions, extra, closed: new Map() });
}

/** Days of `year` that are closed by law in this calendar, besides the weekend. */
function closedDays(ctx: Context, year: number): Set<number> {
  let set = ctx.closed.get(year);
  if (set === undefined) {
    set = new Set();
    // `year` is always in range here, and the options were checked in `context`.
    const r = getHolidays(year, ctx.holidayOptions) as { value: Holiday[] };
    for (const h of r.value) set.add(toEpochDay(fromPlain(h.date)));
    if (ctx.calendar === 'banking') set.add(toEpochDay({ year, month: 12, day: 31 }));
    ctx.closed.set(year, set);
  }
  return set;
}

function fromPlain(d: PlainDate): { year: number; month: number; day: number } {
  return { year: Number(d.slice(0, 4)), month: Number(d.slice(5, 7)), day: Number(d.slice(8)) };
}

function isOpen(ctx: Context, n: number): boolean {
  const dow = ((((n + 3) % 7) + 7) % 7) + 1; // 1 = Monday … 7 = Sunday
  if (dow === 7 || (dow === 6 && ctx.calendar !== 'civil')) return false;
  if (ctx.extra.has(n)) return false;
  return !closedDays(ctx, fromEpochDay(n).year).has(n);
}

function outOfRange(): { ok: false; error: BusinessDayError; message: string } {
  return err(
    'YEAR_OUT_OF_RANGE',
    `Holidays are only known for ${HOLIDAYS_MIN_YEAR}–${HOLIDAYS_MAX_YEAR}`,
  );
}

function checkedDay(input: unknown): Result<number, BusinessDayError> {
  const r = toCalendarDate(input);
  if (!r.ok) return r;
  const n = toEpochDay(r.value);
  return n < MIN_DAY || n > MAX_DAY ? outOfRange() : ok(n);
}

/** The first open day from `n` in direction `step` (n itself included). */
function seek(ctx: Context, n: number, step: 1 | -1): Result<number, BusinessDayError> {
  for (let d = n; d >= MIN_DAY && d <= MAX_DAY; d += step) if (isOpen(ctx, d)) return ok(d);
  return outOfRange();
}

const plain = (n: number): PlainDate => toPlainDate(fromEpochDay(n));

/**
 * Whether a day is a business day in the chosen calendar.
 *
 * @example
 * isBusinessDay('2026-12-31'); // { ok: true, value: true }
 * isBusinessDay('2026-12-31', { calendar: 'banking' }); // { ok: true, value: false }
 * isBusinessDay('2026-12-19', { calendar: 'civil' }); // { ok: true, value: true } (Saturday)
 */
export function isBusinessDay(
  date: DateInput,
  options?: BusinessDayOptions,
): Result<boolean, BusinessDayError> {
  const c = context(options);
  if (!c.ok) return c;
  const d = checkedDay(date);
  return d.ok ? ok(isOpen(c.value, d.value)) : d;
}

/**
 * Moves `n` business days forward (or back, when `n` is negative). With `n = 0`
 * it returns `date` itself when it is a business day, and otherwise the next
 * business day. `YEAR_OUT_OF_RANGE` when the result would leave 2000–2035.
 *
 * @example
 * addBusinessDays('2026-09-17', 1); // { ok: true, value: '2026-09-21' } (18–20 Sep closed)
 * addBusinessDays('2026-12-21', -1); // '2026-12-18'
 * addBusinessDays('2026-12-19', 0); // '2026-12-21' (Saturday → Monday)
 */
export function addBusinessDays(
  date: DateInput,
  n: number,
  options?: BusinessDayOptions,
): Result<PlainDate, BusinessDayError> {
  if (!Number.isSafeInteger(n)) return fail('INVALID_COUNT');
  const c = context(options);
  if (!c.ok) return c;
  const d = checkedDay(date);
  if (!d.ok) return d;
  if (n === 0) {
    const r = seek(c.value, d.value, 1);
    return r.ok ? ok(plain(r.value)) : r;
  }
  const step = n > 0 ? 1 : -1;
  let day = d.value;
  for (let left = Math.abs(n); left > 0; left--) {
    const r = seek(c.value, day + step, step);
    if (!r.ok) return r;
    day = r.value;
  }
  return ok(plain(day));
}

/**
 * The first business day strictly after `date`.
 *
 * @example
 * nextBusinessDay('2026-12-24'); // { ok: true, value: '2026-12-28' }
 */
export function nextBusinessDay(
  date: DateInput,
  options?: BusinessDayOptions,
): Result<PlainDate, BusinessDayError> {
  return addBusinessDays(date, 1, options);
}

/**
 * The last business day strictly before `date`.
 *
 * @example
 * previousBusinessDay('2026-12-28'); // { ok: true, value: '2026-12-24' }
 */
export function previousBusinessDay(
  date: DateInput,
  options?: BusinessDayOptions,
): Result<PlainDate, BusinessDayError> {
  return addBusinessDays(date, -1, options);
}

/**
 * Business days after `from` up to `to` included, so that
 * `countBusinessDays(d, addBusinessDays(d, n))` is `n` for a business day `d`.
 * With `inclusive: true`, `from` counts too. `INVALID_RANGE` when `to` is before `from`.
 *
 * @example
 * countBusinessDays('2026-12-01', '2026-12-31'); // { ok: true, value: 20 }
 * countBusinessDays('2026-12-01', '2026-12-31', { inclusive: true }); // 21
 */
export function countBusinessDays(
  from: DateInput,
  to: DateInput,
  options?: CountBusinessDaysOptions,
): Result<number, BusinessDayError> {
  const c = context(options);
  if (!c.ok) return c;
  const a = checkedDay(from);
  if (!a.ok) return a;
  const b = checkedDay(to);
  if (!b.ok) return b;
  if (b.value < a.value) return err('INVALID_RANGE', 'The end of the range is before its start');
  let count = 0;
  for (let d = options?.inclusive === true ? a.value : a.value + 1; d <= b.value; d++) {
    if (isOpen(c.value, d)) count++;
  }
  return ok(count);
}

/**
 * The business days of a month (1 = January), in order. Its `length` is the count.
 *
 * @example
 * businessDaysInMonth(2026, 9); // 18 and 19 September left out
 */
export function businessDaysInMonth(
  year: number,
  month: number,
  options?: BusinessDayOptions,
): Result<PlainDate[], BusinessDayError> {
  const c = context(options);
  if (!c.ok) return c;
  const first = checkedDay({ year, month, day: 1 });
  if (!first.ok) return first;
  const days: PlainDate[] = [];
  for (let i = 0; i < daysInMonth(year, month); i++) {
    if (isOpen(c.value, first.value + i)) days.push(plain(first.value + i));
  }
  return ok(days);
}
