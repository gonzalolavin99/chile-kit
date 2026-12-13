import { addDays, dayOfWeek, toPlainDate, type PlainDate } from '../core/date';
import { easterSunday } from './easter';
import { solsticeDay } from './solstice';

/** ISO weekday: 1 = Monday ... 7 = Sunday. */
export type Weekday = 1 | 2 | 3 | 4 | 5 | 6 | 7;

/**
 * How a catalog entry finds its day in a given year (docs/PLAN.md §5.2.2).
 * Internal: the catalog is the public face, through `getHolidays`.
 */
export type Rule =
  /** Same month and day every year. */
  | { type: 'fixed'; month: number; day: number }
  /** Days from Easter Sunday (Good Friday is −2). */
  | { type: 'easterOffset'; days: number }
  /** Ley 19.668: Tuesday–Thursday move back to that week's Monday, Friday to the next Monday. */
  | {
      type: 'movedToMonday';
      of: { type: 'fixed'; month: number; day: number } | { type: 'easterOffset'; days: number };
    }
  /** Ley 20.299 art. 2: 31 October on a Wednesday moves to Friday 2 November, on a Tuesday to Friday 27 October. */
  | { type: 'evangelical' }
  /** Ley 21.357: day of the southern winter solstice, from the table in solstice.ts. */
  | { type: 'solstice' }
  /** The `n`-th given weekday of a month (Ley 19.588: first Monday of September). */
  | { type: 'nthWeekday'; month: number; weekday: Weekday; n: number }
  /** `month`/`day` is a holiday only when `ifMonth`/`ifDay` falls on one of `weekdays`. */
  | {
      type: 'conditional';
      month: number;
      day: number;
      ifMonth: number;
      ifDay: number;
      weekdays: readonly Weekday[];
    };

/** The day a rule gives in a year, and the day it was moved from, if it was moved. */
export interface RuleDay {
  date: PlainDate;
  movedFrom?: PlainDate;
}

function plain(year: number, month: number, day: number): PlainDate {
  return toPlainDate({ year, month, day });
}

function base(
  rule: { type: 'fixed'; month: number; day: number } | { type: 'easterOffset'; days: number },
  year: number,
): PlainDate {
  return rule.type === 'fixed'
    ? plain(year, rule.month, rule.day)
    : addDays(easterSunday(year), rule.days);
}

function moved(original: PlainDate, shift: number): RuleDay {
  return shift === 0 ? { date: original } : { date: addDays(original, shift), movedFrom: original };
}

/**
 * Day given by `rule` in `year`, or `null` when the rule gives no day that year
 * (a `conditional` rule whose condition does not hold).
 */
export function applyRule(rule: Rule, year: number): RuleDay | null {
  switch (rule.type) {
    case 'fixed':
    case 'easterOffset':
      return { date: base(rule, year) };
    case 'movedToMonday': {
      const original = base(rule.of, year);
      const wd = dayOfWeek(original);
      // Tue (2) → −1, Wed (3) → −2, Thu (4) → −3, Fri (5) → +3; Sat, Sun and Mon stay.
      const shift = wd >= 2 && wd <= 4 ? 1 - wd : wd === 5 ? 3 : 0;
      return moved(original, shift);
    }
    case 'evangelical': {
      const original = plain(year, 10, 31);
      const wd = dayOfWeek(original);
      return moved(original, wd === 3 ? 2 : wd === 2 ? -4 : 0);
    }
    case 'solstice':
      return { date: plain(year, 6, solsticeDay(year)) };
    case 'nthWeekday': {
      const first = plain(year, rule.month, 1);
      const offset = (rule.weekday - dayOfWeek(first) + 7) % 7;
      return { date: addDays(first, offset + 7 * (rule.n - 1)) };
    }
    case 'conditional':
      return rule.weekdays.includes(dayOfWeek(plain(year, rule.ifMonth, rule.ifDay)))
        ? { date: plain(year, rule.month, rule.day) }
        : null;
  }
}
