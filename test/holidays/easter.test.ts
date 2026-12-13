import { describe, expect, it } from 'vitest';
import * as root from '../../src/index';
import { addDays, dayOfWeek, type PlainDate } from '../../src/core/index';
import { easterSunday } from '../../src/holidays/index';
import fixture from '../fixtures/easter/gregorian-1900-2100.json';

const published = fixture.dates as Record<string, PlainDate>;

/**
 * Independent check: Gauss's Easter algorithm for the Gregorian calendar,
 * with its two exceptions. Different arithmetic from Meeus/Jones/Butcher.
 */
function gaussEaster(year: number): string {
  const a = year % 19;
  const b = year % 4;
  const c = year % 7;
  const k = Math.floor(year / 100);
  const p = Math.floor((13 + 8 * k) / 25);
  const q = Math.floor(k / 4);
  const M = (15 - p + k - q) % 30;
  const N = (4 + k - q) % 7;
  const d = (19 * a + M) % 30;
  const e = (2 * b + 4 * c + 6 * d + N) % 7;
  let month = 3;
  let day = 22 + d + e;
  if (d === 29 && e === 6) {
    day = 50; // 19 April
  } else if (d === 28 && e === 6 && (11 * M + 11) % 30 < 19) {
    day = 49; // 18 April
  }
  if (day > 31) {
    month = 4;
    day -= 31;
  }
  return `${String(year).padStart(4, '0')}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

describe('easterSunday', () => {
  it('has the published table for every year 1900–2100', () => {
    expect(Object.keys(published)).toHaveLength(201);
    expect(Object.keys(published)[0]).toBe('1900');
    expect(Object.keys(published).at(-1)).toBe('2100');
  });

  it.each(Object.entries(published))('%s matches the published date', (year, date) => {
    expect(easterSunday(Number(year))).toBe(date);
  });

  it.each([
    [2024, '2024-03-31'],
    [2025, '2025-04-20'],
    [2026, '2026-04-05'],
    [2027, '2027-03-28'],
    [2028, '2028-04-16'],
  ])('%i → %s', (year, date) => {
    expect(easterSunday(year)).toBe(date);
  });

  it('covers both Gauss exceptions (19 and 18 April)', () => {
    expect(easterSunday(1981)).toBe('1981-04-19'); // d = 29, e = 6
    expect(easterSunday(1954)).toBe('1954-04-18'); // d = 28, e = 6
    expect(gaussEaster(1981)).toBe('1981-04-19');
    expect(gaussEaster(1954)).toBe('1954-04-18');
  });

  it('agrees with an independent algorithm, is a Sunday and falls 22 March–25 April for 1900–9999', () => {
    for (let year = 1900; year <= 9999; year++) {
      const date = easterSunday(year);
      expect(date).toBe(gaussEaster(year));
      expect(dayOfWeek(date)).toBe(7);
      const md = date.slice(5);
      expect(md >= '03-22' && md <= '04-25').toBe(true);
    }
  });

  it('gives Good Friday and Holy Saturday with addDays', () => {
    const easter = easterSunday(2026);
    expect(addDays(easter, -2)).toBe('2026-04-03');
    expect(addDays(easter, -1)).toBe('2026-04-04');
  });

  it.each([1899, 10000, 2026.5, Number.NaN, Number.POSITIVE_INFINITY, -2026])(
    'throws RangeError for %s',
    (year) => {
      expect(() => easterSunday(year)).toThrow(RangeError);
    },
  );

  it.each(['2026', null, undefined, 2026n])('throws TypeError for %s', (year) => {
    expect(() => easterSunday(year as unknown as number)).toThrow(TypeError);
  });

  it('is exported from the root entry', () => {
    expect(root.easterSunday).toBe(easterSunday);
  });
});
