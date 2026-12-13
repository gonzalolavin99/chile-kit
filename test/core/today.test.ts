import { describe, expect, it } from 'vitest';
import * as root from '../../src/index';
import { CHILE_ZONES, chileToday, type ChileZone } from '../../src/core/index';

// Expected days follow the tz database (2026 rules): mainland Chile is UTC−3 in summer
// and UTC−4 in winter, switching at 24:00 of the first Saturday of April (back to −4)
// and of the first Saturday of September (forward to −3); Magallanes is UTC−3 all year
// since 2017; Easter Island is two hours behind the mainland. These tests run in CI with
// TZ=UTC and TZ=America/Santiago and must give the same result in both.
const at = (iso: string) => new Date(iso);

describe('chileToday in America/Santiago', () => {
  it.each([
    // End of daylight saving 2026: 2026-04-05T03:00Z is 23:00 again on Saturday 4 April.
    ['2026-04-05T02:59:59Z', '2026-04-04'], // 23:59:59 (UTC−3), last instant before the change
    ['2026-04-05T03:00:00Z', '2026-04-04'], // 23:00:00 (UTC−4), first instant after it
    ['2026-04-05T03:59:59Z', '2026-04-04'], // 23:59:59 the second time
    ['2026-04-05T04:00:00Z', '2026-04-05'], // midnight under UTC−4
    // Start of daylight saving 2026: 00:00 on Sunday 6 September jumps to 01:00.
    ['2026-09-06T03:59:59Z', '2026-09-05'], // 23:59:59 (UTC−4), last instant before
    ['2026-09-06T04:00:00Z', '2026-09-06'], // 01:00:00 (UTC−3), first instant after
    // 23:30 UTC is still "today" in Chile; 03:30 UTC is "today" in summer only.
    ['2026-01-15T23:30:00Z', '2026-01-15'],
    ['2026-01-15T02:30:00Z', '2026-01-14'], // 23:30 summer time
    ['2026-01-15T03:30:00Z', '2026-01-15'], // 00:30 summer time
    ['2026-07-01T03:30:00Z', '2026-06-30'], // 23:30 winter time
    ['2026-07-01T04:30:00Z', '2026-07-01'], // 00:30 winter time
    ['2026-12-31T23:30:00Z', '2026-12-31'],
    ['2027-01-01T02:59:59Z', '2026-12-31'], // new year in Chile is 03:00 UTC in summer
    ['2027-01-01T03:00:00Z', '2027-01-01'],
    ['2024-02-29T12:00:00Z', '2024-02-29'],
  ])('%s → %s', (iso, day) => {
    expect(chileToday(at(iso))).toBe(day);
    expect(chileToday(at(iso), 'America/Santiago')).toBe(day);
  });
});

describe('chileToday in America/Punta_Arenas (no daylight saving)', () => {
  it.each([
    ['2026-07-01T02:59:59Z', '2026-06-30'], // 23:59:59 (UTC−3) in winter
    ['2026-07-01T03:00:00Z', '2026-07-01'], // the mainland is still on 30 June here
    ['2026-04-05T03:00:00Z', '2026-04-05'], // no clock change in April
    ['2026-09-06T03:30:00Z', '2026-09-06'], // no clock change in September
    ['2026-01-15T02:59:59Z', '2026-01-14'],
    ['2026-01-15T03:00:00Z', '2026-01-15'],
  ])('%s → %s', (iso, day) => {
    expect(chileToday(at(iso), 'America/Punta_Arenas')).toBe(day);
  });

  it('differs from Santiago in winter and agrees in summer', () => {
    const winter = at('2026-07-01T03:30:00Z');
    expect(chileToday(winter, 'America/Punta_Arenas')).not.toBe(chileToday(winter));
    const summer = at('2026-01-15T03:30:00Z');
    expect(chileToday(summer, 'America/Punta_Arenas')).toBe(chileToday(summer));
  });
});

describe('chileToday in Pacific/Easter', () => {
  it.each([
    ['2026-01-15T04:59:59Z', '2026-01-14'], // 23:59:59 (UTC−5) in summer
    ['2026-01-15T05:00:00Z', '2026-01-15'],
    ['2026-07-01T05:59:59Z', '2026-06-30'], // 23:59:59 (UTC−6) in winter
    ['2026-07-01T06:00:00Z', '2026-07-01'],
    ['2026-04-05T04:30:00Z', '2026-04-04'], // mainland is already on 5 April
  ])('%s → %s', (iso, day) => {
    expect(chileToday(at(iso), 'Pacific/Easter')).toBe(day);
  });
});

describe('chileToday arguments', () => {
  it('defaults to the current instant', () => {
    const before = chileToday(new Date(Date.now() - 1000));
    const today = chileToday();
    const after = chileToday(new Date(Date.now() + 1000));
    expect([before, after]).toContain(today);
    expect(today).toMatch(/^\d{4}-\d{2}-\d{2}$/);
  });

  it('lists the three Chilean zones', () => {
    expect(CHILE_ZONES).toEqual(['America/Santiago', 'America/Punta_Arenas', 'Pacific/Easter']);
    expect(Object.isFrozen(CHILE_ZONES)).toBe(true);
  });

  it('rejects bad input', () => {
    expect(() => chileToday('2026-01-01' as unknown as Date)).toThrow(TypeError);
    expect(() => chileToday(Date.now() as unknown as Date)).toThrow(TypeError);
    expect(() => chileToday(new Date('nope'))).toThrow(RangeError);
    expect(() => chileToday(at('2026-01-01T12:00:00Z'), 'Europe/Madrid' as ChileZone)).toThrow(
      RangeError,
    );
    expect(() => chileToday(at('1899-06-01T12:00:00Z'))).toThrow(RangeError);
  });

  it('is exported from the root', () => {
    expect(root.chileToday).toBe(chileToday);
    expect(root.CHILE_ZONES).toBe(CHILE_ZONES);
  });
});
