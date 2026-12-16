import { describe, expect, it } from 'vitest';
import { getHolidays, getIrrenunciables, holidaysOn } from '../../src/holidays/index';
import type { PlainDate } from '../../src/core/date';
import type { HolidayOptions } from '../../src/holidays/index';

/** Dates of the irrenunciable holidays of a year. */
function dates(year: number, options?: HolidayOptions): string[] {
  const r = getIrrenunciables(year, options);
  if (!r.ok) throw new Error(r.message);
  return r.value.map((h) => h.date);
}

/** The `irrenunciable` flag of every holiday on one day. */
function flags(date: string, options?: HolidayOptions): boolean[] {
  const r = holidaysOn(date as PlainDate, options);
  if (!r.ok) throw new Error(r.message);
  return r.value.map((h) => h.irrenunciable);
}

describe('irrenunciable holidays (CK-11, docs/PLAN.md §5.2.3)', () => {
  it('2000–2003: none, Ley 19.973 is from September 2004', () => {
    for (const year of [2000, 2001, 2002, 2003]) expect(dates(year)).toEqual([]);
    expect(flags('2002-04-24')).toEqual([false]); // census 2002: a holiday, not irrenunciable
  });

  it('2004: 18 September and 25 December, but not 1 May or 17 September', () => {
    expect(dates(2004)).toEqual(['2004-09-18', '2004-12-25']);
    expect(flags('2004-05-01')).toEqual([false]);
    expect(flags('2004-09-17')).toEqual([false]); // Ley 19.973 art. 1
  });

  it('2005–2009: 1 January, 1 May, 18 September, 25 December', () => {
    for (const year of [2005, 2006, 2007, 2008, 2009]) {
      expect(dates(year)).toEqual([
        `${year}-01-01`,
        `${year}-05-01`,
        `${year}-09-18`,
        `${year}-12-25`,
      ]);
    }
    expect(flags('2009-09-19')).toEqual([false]);
  });

  it('2010: 19 and 20 September by Ley 20.465, but not 17 September', () => {
    expect(dates(2010)).toEqual([
      '2010-01-01',
      '2010-05-01',
      '2010-09-18',
      '2010-09-19',
      '2010-09-20',
      '2010-12-25',
    ]);
    expect(flags('2010-09-17')).toEqual([false]); // Ley 20.450
  });

  it('2011: 19 September by Ley 20.538', () => {
    expect(dates(2011)).toEqual([
      '2011-01-01',
      '2011-05-01',
      '2011-09-18',
      '2011-09-19',
      '2011-12-25',
    ]);
  });

  it('2012 onwards: 19 September too (Ley 20.629)', () => {
    for (const year of [2012, 2013, 2015, 2020, 2026, 2035]) {
      expect(dates(year)).toEqual([
        `${year}-01-01`,
        `${year}-05-01`,
        `${year}-09-18`,
        `${year}-09-19`,
        `${year}-12-25`,
      ]);
    }
  });

  it('2017: the census day too (Ley 20.992), but not 2 January (Ley 20.983)', () => {
    expect(dates(2017)).toEqual([
      '2017-01-01',
      '2017-04-19',
      '2017-05-01',
      '2017-09-18',
      '2017-09-19',
      '2017-12-25',
    ]);
    expect(flags('2017-01-02')).toEqual([false]);
  });

  it('17 and 20 September are never irrenunciable outside 20 September 2010', () => {
    expect(flags('2019-09-20')).toEqual([false]); // 18–19 on Wednesday–Thursday
    expect(flags('2018-09-17')).toEqual([false]); // 18–19 on Tuesday–Wednesday
    expect(flags('2021-09-17')).toEqual([false]); // 18–19 on Saturday–Sunday (Ley 20.983)
    expect(flags('2022-09-16')).toEqual([false]); // Ley 21.482
    expect(flags('2027-09-17')).toEqual([false]); // 18–19 on Saturday–Sunday
  });

  it('2014: Rancagua on 2 October only when its commune or region is asked for', () => {
    expect(dates(2014)).not.toContain('2014-10-02');
    expect(dates(2014, { commune: '06101' })).toContain('2014-10-02');
    expect(dates(2014, { region: 'CL-LI' })).not.toContain('2014-10-02');
    expect(dates(2014, { includeRegional: true })).toContain('2014-10-02');
    expect(flags('2014-10-02', { commune: '06101' })).toEqual([true]);
  });

  it('other regional holidays are not irrenunciable', () => {
    const r = getHolidays(2026, { includeRegional: true });
    if (!r.ok) throw new Error(r.message);
    const regional = r.value.filter((h) => h.scope.type === 'regional');
    expect(regional.length).toBeGreaterThan(0);
    for (const h of regional) expect(h.irrenunciable).toBe(false);
  });

  it('returns the full holiday objects, flagged', () => {
    const r = getIrrenunciables(2026);
    if (!r.ok) throw new Error(r.message);
    expect(r.value.map((h) => h.name)).toEqual([
      'Año Nuevo',
      'Día Nacional del Trabajo',
      'Independencia Nacional',
      'Día de las Glorias del Ejército',
      'Navidad',
    ]);
    for (const h of r.value) expect(h.irrenunciable).toBe(true);
  });

  it('passes on the errors of getHolidays', () => {
    expect(getIrrenunciables(1999).ok).toBe(false);
    expect(getIrrenunciables(2036).ok).toBe(false);
    const bad = getIrrenunciables(2026, { region: 'CL-XX' as 'CL-RM' });
    expect(bad.ok ? null : bad.error).toBe('INVALID_REGION');
  });
});
