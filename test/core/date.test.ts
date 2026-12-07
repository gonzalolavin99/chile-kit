import { describe, expect, it } from 'vitest';
import {
  MAX_EPOCH_DAY,
  MIN_EPOCH_DAY,
  addDays,
  compare,
  dateErrorMessagesEs,
  dayOfWeek,
  daysBetween,
  daysInMonth,
  fromEpochDay,
  isLeapYear,
  isValidDate,
  toCalendarDate,
  toEpochDay,
  toPlainDate,
  type DateError,
  type PlainDate,
} from '../../src/core/date';

describe('leap years', () => {
  it.each([
    [1900, false],
    [2000, true],
    [2100, false],
    [2024, true],
    [2023, false],
    [2400, true],
  ])('isLeapYear(%i) is %s', (y, expected) => {
    expect(isLeapYear(y)).toBe(expected);
  });

  it.each([
    [1900, 2, 28],
    [2000, 2, 29],
    [2100, 2, 28],
    [2024, 2, 29],
    [2026, 4, 30],
    [2026, 1, 31],
    [2026, 12, 31],
  ])('daysInMonth(%i, %i) is %i', (y, m, expected) => {
    expect(daysInMonth(y, m)).toBe(expected);
  });

  it('rejects months outside 1-12', () => {
    expect(() => daysInMonth(2026, 13)).toThrow(RangeError);
    expect(() => daysInMonth(2026, 0)).toThrow(RangeError);
  });
});

describe('toCalendarDate', () => {
  it.each([
    ['2026-12-07', { year: 2026, month: 12, day: 7 }],
    ['2000-02-29', { year: 2000, month: 2, day: 29 }],
    ['2024-02-29', { year: 2024, month: 2, day: 29 }],
    ['1900-01-01', { year: 1900, month: 1, day: 1 }],
    ['9999-12-31', { year: 9999, month: 12, day: 31 }],
  ])('accepts %s', (input, value) => {
    expect(toCalendarDate(input)).toEqual({ ok: true, value });
  });

  it('returns a new object and ignores extra properties', () => {
    const input = { year: 2026, month: 1, day: 5 };
    const r = toCalendarDate(input);
    expect(r).toEqual({ ok: true, value: input });
    expect(r.ok && r.value).not.toBe(input);
    const extra = toCalendarDate({ year: 2026, month: 1, day: 5, extra: 1 });
    expect(extra).toEqual({ ok: true, value: input });
  });

  const invalid: [unknown, DateError][] = [
    ...['1900-02-29', '2100-02-29', '2023-02-29', '2026-04-31', '2026-01-32', '2026-01-00'].map(
      (s): [unknown, DateError] => [s, 'INVALID_DAY'],
    ),
    ['2026-13-01', 'INVALID_MONTH'],
    ['2026-00-10', 'INVALID_MONTH'],
    ['1899-12-31', 'OUT_OF_RANGE'],
    ['0000-01-01', 'OUT_OF_RANGE'],
    [{ year: 1899, month: 12, day: 31 }, 'OUT_OF_RANGE'],
    [{ year: 10000, month: 1, day: 1 }, 'OUT_OF_RANGE'],
    ['1899-13-01', 'OUT_OF_RANGE'],
    ...[
      '',
      '2026-2-7',
      '26-12-07',
      ' 2026-12-07',
      '2026-12-07 ',
      '2026/12/07',
      '2026-12-07T00:00',
      '２０２６-１２-０７',
      '+2026-12-07',
      null,
      undefined,
      20261207,
      true,
      {},
      [],
      { year: 2026.5, month: 1, day: 1 },
      { year: '2026', month: 1, day: 1 },
      { year: NaN, month: 1, day: 1 },
    ].map((v): [unknown, DateError] => [v, 'INVALID_FORMAT']),
  ];

  const messages: Record<DateError, string> = {
    INVALID_FORMAT:
      'Expected a "YYYY-MM-DD" string or a { year, month, day } object with integer fields',
    INVALID_MONTH: 'Month must be between 1 and 12',
    INVALID_DAY: 'Day does not exist in that month',
    OUT_OF_RANGE: 'Year must be between 1900 and 9999',
  };

  it.each(invalid)('rejects %j with %s', (input, error) => {
    expect(() => toCalendarDate(input)).not.toThrow();
    expect(toCalendarDate(input)).toEqual({ ok: false, error, message: messages[error] });
    expect(isValidDate(input)).toBe(false);
  });

  it('isValidDate accepts valid input', () => {
    expect(isValidDate('2000-02-29')).toBe(true);
  });

  it('exposes frozen Spanish messages for every code', () => {
    expect(Object.keys(dateErrorMessagesEs).sort()).toEqual(Object.keys(messages).sort());
    for (const text of Object.values(dateErrorMessagesEs)) expect(text.length).toBeGreaterThan(0);
    expect(Object.isFrozen(dateErrorMessagesEs)).toBe(true);
  });
});

describe('toPlainDate', () => {
  it('zero-pads', () => {
    expect(toPlainDate({ year: 2026, month: 1, day: 5 })).toBe('2026-01-05');
    expect(toPlainDate({ year: 1900, month: 1, day: 1 })).toBe('1900-01-01');
  });
  it('throws on an invalid day', () => {
    expect(() => toPlainDate({ year: 2026, month: 2, day: 30 })).toThrow(RangeError);
  });
});

describe('addDays', () => {
  it.each([
    ['2026-12-07', 0, '2026-12-07'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2000-02-28', 1, '2000-02-29'],
    ['1900-02-28', 1, '1900-03-01'],
    ['2100-02-28', 1, '2100-03-01'],
    ['2024-03-01', -1, '2024-02-29'],
    ['2026-01-01', -1, '2025-12-31'],
    ['2026-12-07', -365, '2025-12-07'],
    ['2026-03-01', -366, '2025-02-28'],
    ['1900-01-01', 73413, '2100-12-31'],
    ['2100-12-31', -73413, '1900-01-01'],
  ] as [PlainDate, number, string][])('addDays(%s, %i) is %s', (d, n, expected) => {
    expect(addDays(d, n)).toBe(expected);
  });

  it('accepts a calendar date object', () => {
    expect(addDays({ year: 2026, month: 12, day: 7 }, 1)).toBe('2026-12-08');
  });

  it('throws RangeError for invalid input or out-of-range results', () => {
    expect(() => addDays('1900-01-01', -1)).toThrow(RangeError);
    expect(() => addDays('9999-12-31', 1)).toThrow(RangeError);
    expect(() => addDays('2026-02-30', 1)).toThrow(RangeError);
    expect(() => addDays('2026-12-07', 1.5)).toThrow(RangeError);
    expect(() => addDays('2026-12-07', NaN)).toThrow(RangeError);
    expect(() => addDays('2026-12-07', Infinity)).toThrow(RangeError);
  });
});

describe('dayOfWeek', () => {
  it.each([
    ['1900-01-01', 1],
    ['1900-02-28', 3],
    ['1900-03-01', 4],
    ['1969-12-31', 3],
    ['1970-01-01', 4],
    ['2000-01-01', 6],
    ['2000-02-29', 2],
    ['2024-02-29', 4],
    ['2026-12-07', 1],
    ['2100-02-28', 7],
    ['2100-03-01', 1],
    ['2100-12-31', 5],
    ['9999-12-31', 5],
  ] as [PlainDate, number][])('dayOfWeek(%s) is %i', (d, expected) => {
    expect(dayOfWeek(d)).toBe(expected);
  });

  it('throws on an invalid day', () => {
    expect(() => dayOfWeek('2026-02-30')).toThrow(RangeError);
  });
});

describe('compare and daysBetween', () => {
  it('compares days', () => {
    expect(compare('2026-12-07', '2026-12-08')).toBe(-1);
    expect(compare('2026-12-08', '2026-12-07')).toBe(1);
    expect(compare('2026-12-07', '2026-12-07')).toBe(0);
    expect(compare('2026-12-07', { year: 2026, month: 12, day: 7 })).toBe(0);
    expect((['2026-01-02', '1999-12-31', '2026-01-01'] as PlainDate[]).sort(compare)).toEqual([
      '1999-12-31',
      '2026-01-01',
      '2026-01-02',
    ]);
  });

  it.each([
    ['2026-12-07', '2026-12-07', 0],
    ['2026-12-07', '2026-12-08', 1],
    ['2026-12-08', '2026-12-07', -1],
    ['2000-02-28', '2000-03-01', 2],
    ['2100-02-28', '2100-03-01', 1],
    ['1900-02-28', '1900-03-01', 1],
    ['1900-01-01', '2100-12-31', 73413],
  ] as [PlainDate, PlainDate, number][])('daysBetween(%s, %s) is %i', (a, b, n) => {
    expect(daysBetween(a, b)).toBe(n);
  });

  it('throws on an invalid day in either argument', () => {
    expect(() => daysBetween('2026-02-30', '2026-12-07')).toThrow(RangeError);
    expect(() => daysBetween('2026-12-07', '2026-02-30')).toThrow(RangeError);
    expect(() => compare('2026-02-30', '2026-12-07')).toThrow(RangeError);
    expect(() => compare('2026-12-07', '2026-02-30')).toThrow(RangeError);
  });
});

describe('epoch days', () => {
  it.each([
    ['1970-01-01', 0],
    ['1969-12-31', -1],
    ['1900-01-01', -25567],
    ['2000-01-01', 10957],
    ['2000-02-29', 11016],
    ['2024-02-29', 19782],
    ['2026-12-07', 20794],
    ['9999-12-31', 2932896],
  ] as [PlainDate, number][])('%s is epoch day %i', (d, n) => {
    const c = toCalendarDate(d);
    if (!c.ok) throw new Error('fixture');
    expect(toEpochDay(c.value)).toBe(n);
    expect(toPlainDate(fromEpochDay(n))).toBe(d);
  });

  it('matches the supported range bounds', () => {
    expect(MIN_EPOCH_DAY).toBe(-25567);
    expect(MAX_EPOCH_DAY).toBe(2932896);
  });
});

describe('exhaustive sweep 1900-01-01 to 2100-12-31', () => {
  it('is consistent day by day', () => {
    let d: PlainDate = '1900-01-01';
    let prevDow = dayOfWeek(d) - 1 || 7;
    const perYear = new Map<number, number>();
    let i = 0;
    for (;;) {
      expect(daysBetween('1900-01-01', d)).toBe(i);
      const dow = dayOfWeek(d);
      expect(dow).toBe((prevDow % 7) + 1);
      prevDow = dow;
      const c = toCalendarDate(d);
      expect(c.ok).toBe(true);
      if (!c.ok) return;
      expect(toPlainDate(fromEpochDay(toEpochDay(c.value)))).toBe(d);
      perYear.set(c.value.year, (perYear.get(c.value.year) ?? 0) + 1);
      if (d === '2100-12-31') break;
      d = addDays(d, 1);
      i++;
    }
    expect(i).toBe(73413);
    for (const [year, count] of perYear) expect(count).toBe(isLeapYear(year) ? 366 : 365);
    expect(perYear.get(1900)).toBe(365);
    expect(perYear.get(2000)).toBe(366);
    expect(perYear.get(2100)).toBe(365);
  });
});
