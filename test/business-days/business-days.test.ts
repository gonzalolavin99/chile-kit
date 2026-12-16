import { describe, expect, it } from 'vitest';
import type { PlainDate } from '../../src/core/date';
import {
  BUSINESS_CALENDARS,
  addBusinessDays,
  businessDayErrorMessagesEs,
  businessDaysInMonth,
  countBusinessDays,
  isBusinessDay,
  nextBusinessDay,
  previousBusinessDay,
  type BusinessDayOptions,
} from '../../src/business-days/index';

const value = <T>(r: { ok: true; value: T } | { ok: false; error: string }): T => {
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.value;
};

describe('isBusinessDay', () => {
  it('standard: weekdays that are not holidays', () => {
    expect(value(isBusinessDay('2026-12-21'))).toBe(true); // Monday
    expect(value(isBusinessDay('2026-12-19'))).toBe(false); // Saturday
    expect(value(isBusinessDay('2026-12-20'))).toBe(false); // Sunday
    expect(value(isBusinessDay('2026-12-25'))).toBe(false); // Navidad, Friday
    expect(value(isBusinessDay({ year: 2026, month: 12, day: 8 }))).toBe(false);
  });

  it('administrative is the same as standard', () => {
    for (const d of ['2026-12-18', '2026-12-19', '2026-12-25', '2026-12-31'] as PlainDate[]) {
      expect(isBusinessDay(d, { calendar: 'administrative' })).toEqual(isBusinessDay(d));
    }
  });

  it('banking: 31 December is closed every year, and Saturdays too', () => {
    expect(value(isBusinessDay('2026-12-31'))).toBe(true);
    expect(value(isBusinessDay('2026-12-31', { calendar: 'banking' }))).toBe(false);
    expect(value(isBusinessDay('2025-12-31', { calendar: 'banking' }))).toBe(false);
    expect(value(isBusinessDay('2000-12-29', { calendar: 'banking' }))).toBe(true);
    expect(value(isBusinessDay('2026-12-19', { calendar: 'banking' }))).toBe(false);
  });

  it('civil: Saturdays count, Sundays and holidays do not', () => {
    expect(value(isBusinessDay('2026-12-19', { calendar: 'civil' }))).toBe(true);
    expect(value(isBusinessDay('2026-12-20', { calendar: 'civil' }))).toBe(false);
    expect(value(isBusinessDay('2026-09-19', { calendar: 'civil' }))).toBe(false); // Saturday holiday
    expect(value(isBusinessDay('2026-12-31', { calendar: 'civil' }))).toBe(true);
  });

  it('regional holidays only when asked for', () => {
    expect(value(isBusinessDay('2026-06-08'))).toBe(true);
    // 7 June 2026 is a Sunday; Arica's holiday is not moved.
    expect(value(isBusinessDay('2026-06-07', { calendar: 'civil' }))).toBe(false);
    expect(value(isBusinessDay('2027-06-07'))).toBe(true); // Monday
    expect(value(isBusinessDay('2027-06-07', { region: 'CL-AP' }))).toBe(false);
    expect(value(isBusinessDay('2026-08-20', { commune: '16101' }))).toBe(false);
    expect(value(isBusinessDay('2026-08-20', { includeRegional: true }))).toBe(false);
    expect(value(isBusinessDay('2026-08-20', { includeRegional: false }))).toBe(true);
  });

  it('extraHolidays close more days', () => {
    const opts = { extraHolidays: ['2026-12-21', { year: 2026, month: 12, day: 22 }] } as const;
    expect(value(isBusinessDay('2026-12-21', opts))).toBe(false);
    expect(value(isBusinessDay('2026-12-22', opts))).toBe(false);
    expect(value(isBusinessDay('2026-12-23', opts))).toBe(true);
    // A day outside 2000–2035 is accepted and simply never reached.
    expect(value(isBusinessDay('2026-12-23', { extraHolidays: ['1990-01-01'] }))).toBe(true);
  });

  it('errors', () => {
    expect(isBusinessDay('2026-13-01')).toMatchObject({ ok: false, error: 'INVALID_MONTH' });
    expect(isBusinessDay('1999-12-31')).toMatchObject({ error: 'YEAR_OUT_OF_RANGE' });
    expect(isBusinessDay('2036-01-01')).toMatchObject({ error: 'YEAR_OUT_OF_RANGE' });
    expect(
      isBusinessDay('2026-12-21', { calendar: 'weekly' } as unknown as BusinessDayOptions),
    ).toMatchObject({ error: 'INVALID_CALENDAR' });
    expect(isBusinessDay('2026-12-21', { extraHolidays: ['2026-02-30'] })).toMatchObject({
      error: 'INVALID_EXTRA_HOLIDAY',
    });
    expect(
      isBusinessDay('2026-12-21', { extraHolidays: '2026-12-21' } as unknown as BusinessDayOptions),
    ).toMatchObject({ error: 'INVALID_EXTRA_HOLIDAY' });
    expect(
      isBusinessDay('2026-12-21', { region: 'CL-XX' } as unknown as BusinessDayOptions),
    ).toMatchObject({ error: 'INVALID_REGION' });
    expect(isBusinessDay('2026-12-21', { commune: '99999' })).toMatchObject({
      error: 'INVALID_COMMUNE',
    });
  });

  it('has a Spanish message for every error', () => {
    expect(businessDayErrorMessagesEs.INVALID_CALENDAR).toMatch(/Calendario/);
    expect(businessDayErrorMessagesEs.YEAR_OUT_OF_RANGE).toMatch(/2000/);
    expect(BUSINESS_CALENDARS).toEqual(['standard', 'administrative', 'banking', 'civil']);
  });
});

describe('addBusinessDays', () => {
  it('skips weekends and holidays', () => {
    expect(value(addBusinessDays('2026-09-17', 1))).toBe('2026-09-21');
    expect(value(addBusinessDays('2026-12-21', -1))).toBe('2026-12-18');
    expect(value(addBusinessDays('2026-12-21', 5))).toBe('2026-12-29');
    expect(value(addBusinessDays('2026-12-30', 2, { calendar: 'banking' }))).toBe('2027-01-05');
    expect(value(addBusinessDays('2026-12-18', 1, { calendar: 'civil' }))).toBe('2026-12-19');
  });

  it('n = 0: the same day if it is a business day, otherwise the next one', () => {
    expect(value(addBusinessDays('2026-12-21', 0))).toBe('2026-12-21');
    expect(value(addBusinessDays('2026-12-19', 0))).toBe('2026-12-21');
    expect(value(addBusinessDays('2026-12-24', 0))).toBe('2026-12-24');
    expect(value(addBusinessDays('2026-12-25', 0))).toBe('2026-12-28');
  });

  it('errors', () => {
    expect(addBusinessDays('2026-12-21', 1.5)).toMatchObject({ error: 'INVALID_COUNT' });
    expect(addBusinessDays('2026-12-21', Number.NaN)).toMatchObject({ error: 'INVALID_COUNT' });
    expect(addBusinessDays('2026-12-21', 1, { calendar: 'x' } as never)).toMatchObject({
      error: 'INVALID_CALENDAR',
    });
    expect(addBusinessDays('nope' as PlainDate, 1)).toMatchObject({ error: 'INVALID_FORMAT' });
    expect(addBusinessDays('2035-12-28', 5)).toMatchObject({ error: 'YEAR_OUT_OF_RANGE' });
    expect(addBusinessDays('2000-01-04', -5)).toMatchObject({ error: 'YEAR_OUT_OF_RANGE' });
    // 30 and 31 December 2035 are a Sunday and a Monday; n = 0 from Sunday finds Monday,
    // and with Monday closed there is nothing left.
    expect(value(addBusinessDays('2035-12-30', 0))).toBe('2035-12-31');
    expect(addBusinessDays('2035-12-30', 0, { calendar: 'banking' })).toMatchObject({
      error: 'YEAR_OUT_OF_RANGE',
    });
  });
});

describe('nextBusinessDay and previousBusinessDay', () => {
  it('are strictly after and before', () => {
    expect(value(nextBusinessDay('2026-12-24'))).toBe('2026-12-28');
    expect(value(nextBusinessDay('2026-12-21'))).toBe('2026-12-22');
    expect(value(previousBusinessDay('2026-12-28'))).toBe('2026-12-24');
    expect(value(previousBusinessDay('2027-01-04', { calendar: 'banking' }))).toBe('2026-12-30');
  });
});

describe('countBusinessDays', () => {
  it('counts the days after `from` up to `to`, or both with inclusive', () => {
    expect(value(countBusinessDays('2026-12-01', '2026-12-31'))).toBe(20);
    expect(value(countBusinessDays('2026-12-01', '2026-12-31', { inclusive: true }))).toBe(21);
    expect(value(countBusinessDays('2026-12-01', '2026-12-31', { calendar: 'banking' }))).toBe(19);
    expect(value(countBusinessDays('2026-12-21', '2026-12-21'))).toBe(0);
    expect(value(countBusinessDays('2026-12-21', '2026-12-21', { inclusive: true }))).toBe(1);
    expect(value(countBusinessDays('2026-12-19', '2026-12-19', { inclusive: true }))).toBe(0);
  });

  it('errors', () => {
    expect(countBusinessDays('2026-12-31', '2026-12-01')).toMatchObject({
      error: 'INVALID_RANGE',
    });
    expect(countBusinessDays('x' as PlainDate, '2026-12-01')).toMatchObject({
      error: 'INVALID_FORMAT',
    });
    expect(countBusinessDays('2026-12-01', '2040-01-01')).toMatchObject({
      error: 'YEAR_OUT_OF_RANGE',
    });
    expect(countBusinessDays('2026-12-01', '2026-12-02', { region: 'X' } as never)).toMatchObject({
      error: 'INVALID_REGION',
    });
  });
});

describe('businessDaysInMonth', () => {
  it('lists the business days of a month', () => {
    const sep = value(businessDaysInMonth(2026, 9));
    expect(sep).toHaveLength(21);
    expect(sep).not.toContain('2026-09-18');
    expect(sep[0]).toBe('2026-09-01');
    expect(sep.at(-1)).toBe('2026-09-30');
    expect(value(businessDaysInMonth(2026, 12))).toHaveLength(21);
    expect(value(businessDaysInMonth(2026, 12, { calendar: 'banking' }))).toHaveLength(20);
    expect(value(businessDaysInMonth(2026, 12, { calendar: 'civil' }))).toHaveLength(25);
    expect(value(businessDaysInMonth(2024, 2))).toHaveLength(21);
  });

  it('errors', () => {
    expect(businessDaysInMonth(2026, 13)).toMatchObject({ error: 'INVALID_MONTH' });
    expect(businessDaysInMonth(1999, 12)).toMatchObject({ error: 'YEAR_OUT_OF_RANGE' });
    expect(businessDaysInMonth(2026, 1, { extraHolidays: [42] } as never)).toMatchObject({
      error: 'INVALID_EXTRA_HOLIDAY',
    });
  });
});
