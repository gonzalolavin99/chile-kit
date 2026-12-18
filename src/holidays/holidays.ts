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
import {
  REGIONAL_HOLIDAYS,
  REGION_CODES,
  REGION_OF_CUT_PREFIX,
  type RegionCode,
  type RegionalEntry,
} from './regional';
import { isIrrenunciableDay } from './irrenunciables';
import { applyRule } from './rules';

/** First year covered by the holiday catalog. */
export const HOLIDAYS_MIN_YEAR = 2000;
/** Last year covered by the holiday catalog. */
export const HOLIDAYS_MAX_YEAR = 2035;

/**
 * Where a holiday applies. A regional holiday with `communes` applies only in
 * those communes (current five-digit CUT codes); without it, in the whole of
 * each listed region (ISO 3166-2:CL codes).
 */
export type HolidayScope =
  | { type: 'national' }
  | { type: 'regional'; regions: readonly RegionCode[]; communes?: readonly string[] };

/**
 * Which regional holidays to add to the national ones. By default none.
 * - `region`: the holidays of that whole region.
 * - `commune`: the holidays of that commune, plus those of its whole region
 *   (taken from the code's first two digits, unless `region` is also given).
 * - `includeRegional: true`: every regional and commune holiday.
 */
export interface HolidayOptions {
  region?: RegionCode;
  commune?: string;
  includeRegional?: boolean;
}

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
  /**
   * Whether the day is *irrenunciable* (obligatory and non-waivable) for retail
   * workers: 1 January, 1 May, 18 September and 25 December since Ley 19.973
   * (September 2004), 19 September since Ley 20.629 (2012), and a few single days
   * named by a law (docs/SOURCES.md). The exceptions for some kinds of shops in
   * Ley 19.973 art. 2 are not modelled.
   */
  irrenunciable: boolean;
  /** The day the holiday would fall on if a moving rule had not moved it. */
  movedFrom?: PlainDate;
}

/**
 * Error codes of `chile-utils/holidays`: the date errors of `chile-utils` core,
 * plus a year outside 2000–2035 and a range that ends before it starts.
 */
export type HolidayError =
  DateError | 'YEAR_OUT_OF_RANGE' | 'INVALID_RANGE' | 'INVALID_REGION' | 'INVALID_COMMUNE';

type OwnError = 'YEAR_OUT_OF_RANGE' | 'INVALID_RANGE' | 'INVALID_REGION' | 'INVALID_COMMUNE';

const messages: Readonly<Record<OwnError, string>> = {
  YEAR_OUT_OF_RANGE: `Holidays are only known for ${HOLIDAYS_MIN_YEAR}–${HOLIDAYS_MAX_YEAR}`,
  INVALID_RANGE: 'The end of the range is before its start',
  INVALID_REGION: 'Not an ISO 3166-2:CL region code such as CL-RM',
  INVALID_COMMUNE:
    'Not a five-digit commune code (CUT) of a Chilean region, or not of the given region',
};

/** Spanish messages for `HolidayError`, for user interfaces. */
export const holidayErrorMessagesEs: Readonly<Record<HolidayError, string>> = Object.freeze({
  ...dateErrorMessagesEs,
  YEAR_OUT_OF_RANGE: `Solo se conocen los feriados de ${HOLIDAYS_MIN_YEAR} a ${HOLIDAYS_MAX_YEAR}`,
  INVALID_RANGE: 'La fecha final es anterior a la inicial',
  INVALID_REGION: 'No es un código de región ISO 3166-2:CL como CL-RM',
  INVALID_COMMUNE:
    'No es un código comunal (CUT) de cinco dígitos de una región de Chile, o no es de la región indicada',
});

function fail(code: OwnError): {
  ok: false;
  error: HolidayError;
  message: string;
} {
  return err(code, messages[code]);
}

function inRange(year: number): boolean {
  return Number.isInteger(year) && year >= HOLIDAYS_MIN_YEAR && year <= HOLIDAYS_MAX_YEAR;
}

/** Which regional entries to add (`null`: none). Built by `checkedOptions`. */
interface Filter {
  all: boolean;
  region: RegionCode | undefined;
  commune: string | undefined;
}

function appliesTo(entry: RegionalEntry, f: Filter): boolean {
  if (f.all) return true;
  if (entry.communes !== undefined) {
    return f.commune !== undefined && entry.communes.includes(f.commune);
  }
  return f.region !== undefined && entry.regions.includes(f.region);
}

function regionalDate(entry: RegionalEntry, year: number): PlainDate | null {
  const w = entry.when;
  if (w.type === 'once') return w.date.startsWith(`${year}-`) ? w.date : null;
  if (year < w.validFrom || (w.validTo !== undefined && year > w.validTo)) return null;
  const mm = String(w.month).padStart(2, '0');
  const dd = String(w.day).padStart(2, '0');
  return `${year}-${mm}-${dd}` as PlainDate;
}

function holidaysOf(year: number, filter: Filter | null = null): Holiday[] {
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
      irrenunciable: isIrrenunciableDay(entry.id, day.date),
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
      irrenunciable: isIrrenunciableDay(o.id, o.date),
    });
  }
  if (filter !== null) {
    for (const r of REGIONAL_HOLIDAYS) {
      const date = regionalDate(r, year);
      if (date === null || !appliesTo(r, filter)) continue;
      const scope: HolidayScope =
        r.communes === undefined
          ? { type: 'regional', regions: r.regions }
          : { type: 'regional', regions: r.regions, communes: r.communes };
      list.push({
        date,
        name: r.name,
        nameEn: r.nameEn,
        kind: r.kind,
        scope,
        source: r.source,
        irrenunciable: isIrrenunciableDay(r.id, date),
      });
    }
  }
  // Stable sort: two holidays on one day keep catalog order.
  return list.sort((a, b) => compare(a.date, b.date));
}

function isRegionCode(value: unknown): value is RegionCode {
  return typeof value === 'string' && (REGION_CODES as readonly string[]).includes(value);
}

function checkedOptions(options: HolidayOptions | undefined): Result<Filter | null, HolidayError> {
  if (options === undefined) return ok(null);
  const { region, commune, includeRegional } = options;
  if (region !== undefined && !isRegionCode(region)) return fail('INVALID_REGION');
  let communeRegion: RegionCode | undefined;
  if (commune !== undefined) {
    communeRegion =
      typeof commune === 'string' && /^\d{5}$/.test(commune)
        ? REGION_OF_CUT_PREFIX[commune.slice(0, 2)]
        : undefined;
    if (communeRegion === undefined) return fail('INVALID_COMMUNE');
    if (region !== undefined && region !== communeRegion) return fail('INVALID_COMMUNE');
  }
  const all = includeRegional === true;
  const theRegion = region ?? communeRegion;
  if (!all && theRegion === undefined) return ok(null);
  return ok({ all, region: theRegion, commune });
}

function checkedDate(input: unknown): Result<PlainDate, HolidayError> {
  const r = toCalendarDate(input);
  if (!r.ok) return r;
  if (!inRange(r.value.year)) return fail('YEAR_OUT_OF_RANGE');
  return ok(toPlainDate(r.value));
}

/**
 * Holidays of a year, in date order: the permanent national rules of Chilean
 * law, the one-off national holidays that a law declared for a single day
 * (such as 17 and 20 September 2010 or the 2002 and 2017 census days), and,
 * when `options` ask for them, regional and commune holidays (docs/SOURCES.md).
 * Election days are not included yet.
 *
 * Two holidays on the same day are both listed. A holiday that falls on a
 * Sunday is not moved unless a law says so.
 *
 * @example
 * const r = getHolidays(2026);
 * if (r.ok) r.value.map((h) => h.date); // ['2026-01-01', '2026-04-03', …]
 * getHolidays(2026, { region: 'CL-AP' }); // adds 7 June
 * getHolidays(2026, { commune: '16101' }); // Chillán: adds 20 August
 * getHolidays(1999); // { ok: false, error: 'YEAR_OUT_OF_RANGE', … }
 */
export function getHolidays(
  year: number,
  options?: HolidayOptions,
): Result<Holiday[], HolidayError> {
  if (!inRange(year)) return fail('YEAR_OUT_OF_RANGE');
  const f = checkedOptions(options);
  if (!f.ok) return f;
  return ok(holidaysOf(year, f.value));
}

/**
 * Holidays on one day: empty when it is not a holiday, two entries when two holidays share it.
 * Regional holidays are included only when `options` ask for them, as in `getHolidays`.
 *
 * @example
 * holidaysOn('2026-09-18'); // { ok: true, value: [{ name: 'Independencia Nacional', … }] }
 */
export function holidaysOn(
  date: DateInput,
  options?: HolidayOptions,
): Result<Holiday[], HolidayError> {
  const d = checkedDate(date);
  if (!d.ok) return d;
  const f = checkedOptions(options);
  if (!f.ok) return f;
  return ok(holidaysOf(Number(d.value.slice(0, 4)), f.value).filter((h) => h.date === d.value));
}

/**
 * Whether a day is a holiday: a national one, or a regional one that `options` ask for.
 *
 * @example
 * isHoliday('2026-09-18'); // { ok: true, value: true }
 * isHoliday('2026-06-07'); // { ok: true, value: false }
 * isHoliday('2026-06-07', { region: 'CL-AP' }); // { ok: true, value: true }
 */
export function isHoliday(
  date: DateInput,
  options?: HolidayOptions,
): Result<boolean, HolidayError> {
  const r = holidaysOn(date, options);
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
  options?: HolidayOptions,
): Result<Holiday[], HolidayError> {
  const a = checkedDate(from);
  if (!a.ok) return a;
  const b = checkedDate(to);
  if (!b.ok) return b;
  if (compare(a.value, b.value) > 0) return fail('INVALID_RANGE');
  const f = checkedOptions(options);
  if (!f.ok) return f;
  const list: Holiday[] = [];
  for (let y = Number(a.value.slice(0, 4)); y <= Number(b.value.slice(0, 4)); y++) {
    for (const h of holidaysOf(y, f.value)) {
      if (compare(h.date, a.value) >= 0 && compare(h.date, b.value) <= 0) list.push(h);
    }
  }
  return ok(list);
}

/**
 * The first holiday strictly after `date`. When two holidays share that day,
 * the first in date order, national ones first. `YEAR_OUT_OF_RANGE` when it
 * would be after 2035.
 *
 * @example
 * nextHoliday('2026-12-13'); // { ok: true, value: { date: '2026-12-25', name: 'Navidad', … } }
 */
export function nextHoliday(
  date: DateInput,
  options?: HolidayOptions,
): Result<Holiday, HolidayError> {
  const d = checkedDate(date);
  if (!d.ok) return d;
  const f = checkedOptions(options);
  if (!f.ok) return f;
  for (let y = Number(d.value.slice(0, 4)); y <= HOLIDAYS_MAX_YEAR; y++) {
    const found = holidaysOf(y, f.value).find((h) => compare(h.date, d.value) > 0);
    if (found !== undefined) return ok(found);
  }
  return fail('YEAR_OUT_OF_RANGE');
}

/**
 * The holidays of a year that are *irrenunciables* for retail workers, in date
 * order. Regional ones (such as Rancagua on 2 October 2014) are included only
 * when `options` ask for them, as in `getHolidays`.
 *
 * @example
 * const r = getIrrenunciables(2026);
 * if (r.ok) r.value.map((h) => h.date);
 * // ['2026-01-01', '2026-05-01', '2026-09-18', '2026-09-19', '2026-12-25']
 */
export function getIrrenunciables(
  year: number,
  options?: HolidayOptions,
): Result<Holiday[], HolidayError> {
  const r = getHolidays(year, options);
  return r.ok ? ok(r.value.filter((h) => h.irrenunciable)) : r;
}
