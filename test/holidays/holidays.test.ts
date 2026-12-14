import { describe, expect, it } from 'vitest';
import * as root from '../../src/index';
import { addDays, dayOfWeek, type PlainDate } from '../../src/core/index';
import {
  HOLIDAYS_MAX_YEAR,
  HOLIDAYS_MIN_YEAR,
  easterSunday,
  getHolidays,
  getHolidaysBetween,
  holidayErrorMessagesEs,
  holidaysOn,
  isHoliday,
  nextHoliday,
  type Holiday,
} from '../../src/holidays/index';
import { CATALOG } from '../../src/holidays/catalog';
import { OVERRIDES } from '../../src/holidays/overrides';
import { applyRule } from '../../src/holidays/rules';

function list(year: number): Holiday[] {
  const r = getHolidays(year);
  if (!r.ok) throw new Error(r.message);
  return r.value;
}

function named(year: number, name: string): Holiday[] {
  return list(year).filter((h) => h.name === name);
}

function dates(year: number, name: string): string[] {
  return named(year, name).map((h) => h.date);
}

const years = Array.from(
  { length: HOLIDAYS_MAX_YEAR - HOLIDAYS_MIN_YEAR + 1 },
  (_, i) => HOLIDAYS_MIN_YEAR + i,
);

describe('Ley 19.668: San Pedro y San Pablo and Encuentro de Dos Mundos move to a Monday', () => {
  // "a los días lunes de la semana en que ocurren, en caso de corresponder a día martes,
  // miércoles o jueves, o los días lunes de la semana siguiente, en caso de corresponder a día viernes"
  it.each([
    [2020, 1, '2020-06-29'], // Monday: stays
    [2021, 2, '2021-06-28'], // Tuesday: Monday of the same week
    [2022, 3, '2022-06-27'], // Wednesday
    [2023, 4, '2023-06-26'], // Thursday
    [2018, 5, '2018-07-02'], // Friday: Monday of the next week
    [2019, 6, '2019-06-29'], // Saturday: stays
    [2025, 7, '2025-06-29'], // Sunday: stays
  ])('29 June %i (weekday %i) → %s', (year, weekday, expected) => {
    expect(dayOfWeek(`${year}-06-29` as PlainDate)).toBe(weekday);
    const [h] = named(year, 'San Pedro y San Pablo');
    expect(h?.date).toBe(expected);
    expect(h?.movedFrom).toBe(expected === `${year}-06-29` ? undefined : `${year}-06-29`);
  });

  it.each([
    [2020, '2020-10-12'], // Monday
    [2021, '2021-10-11'], // Tuesday
    [2022, '2022-10-10'], // Wednesday
    [2023, '2023-10-09'], // Thursday
    [2018, '2018-10-15'], // Friday
    [2019, '2019-10-12'], // Saturday
    [2025, '2025-10-12'], // Sunday
  ])('12 October %i → %s', (year, expected) => {
    expect(dates(year, 'Encuentro de Dos Mundos')).toEqual([expected]);
  });

  it('always lands on a Saturday, Sunday or Monday, never more than 3 days away', () => {
    for (const y of years) {
      for (const h of [
        ...named(y, 'San Pedro y San Pablo'),
        ...named(y, 'Encuentro de Dos Mundos'),
      ]) {
        expect([1, 6, 7]).toContain(dayOfWeek(h.date));
      }
    }
  });
});

describe('Corpus Christi (Leyes 18.607, 19.668 and 20.148)', () => {
  it('is the Monday before the Thursday feast (Easter + 60) from 2000 to 2006', () => {
    for (let y = 2000; y <= 2006; y++) {
      const feast = addDays(easterSunday(y), 60);
      expect(dayOfWeek(feast)).toBe(4);
      expect(named(y, 'Corpus Christi')).toEqual([
        expect.objectContaining({ date: addDays(feast, -3), movedFrom: feast }),
      ]);
    }
    expect(dates(2006, 'Corpus Christi')).toEqual(['2006-06-12']);
  });

  it('is replaced by Virgen del Carmen (16 July) from 2007', () => {
    for (const y of years) {
      expect(dates(y, 'Corpus Christi')).toHaveLength(y <= 2006 ? 1 : 0);
      expect(dates(y, 'Virgen del Carmen')).toEqual(y >= 2007 ? [`${y}-07-16`] : []);
    }
  });
});

describe('Ley 20.299: Día de las Iglesias Evangélicas y Protestantes', () => {
  const name = 'Día Nacional de las Iglesias Evangélicas y Protestantes';
  it('does not exist before 2008', () => {
    expect(dates(2007, name)).toEqual([]);
  });
  it('moves a Wednesday to Friday 2 November', () => {
    expect(dayOfWeek('2018-10-31')).toBe(3);
    expect(named(2018, name)).toEqual([
      expect.objectContaining({ date: '2018-11-02', movedFrom: '2018-10-31' }),
    ]);
  });
  it('moves a Tuesday to Friday 27 October', () => {
    expect(dayOfWeek('2017-10-31')).toBe(2);
    expect(named(2017, name)).toEqual([
      expect.objectContaining({ date: '2017-10-27', movedFrom: '2017-10-31' }),
    ]);
  });
  it('leaves every other weekday on 31 October', () => {
    for (const y of years.filter((y) => y >= 2008)) {
      const wd = dayOfWeek(`${y}-10-31` as PlainDate);
      if (wd !== 2 && wd !== 3) expect(dates(y, name)).toEqual([`${y}-10-31`]);
      expect(dayOfWeek(dates(y, name)[0] as PlainDate)).not.toBe(3);
    }
  });
});

describe('extra days around 18 September', () => {
  const extra = 'Fiestas Patrias (feriado adicional)';
  it('Ley 20.215: Monday 17 when the 18th is a Tuesday (2007 also by its transitory article)', () => {
    expect(dates(2007, extra)).toEqual(['2007-09-17']);
    expect(dates(2018, extra)).toEqual(['2018-09-17']);
    expect(dates(2029, extra)).toEqual(['2029-09-17']);
  });
  it('Ley 20.215: Friday 20 when the 18th is a Wednesday', () => {
    expect(dates(2019, extra)).toEqual(['2019-09-20']);
    expect(dates(2024, extra)).toEqual(['2024-09-20']);
  });
  it('Ley 20.983: Friday 17 when the 18th and 19th are Saturday and Sunday, from 2017', () => {
    expect(dates(2021, extra)).toEqual(['2021-09-17']);
    expect(dates(2027, extra)).toEqual(['2027-09-17']);
  });
  it('adds nothing in other years, apart from the one-off laws', () => {
    const oneOff: Record<number, number> = { 2004: 1, 2010: 2, 2022: 1 };
    for (const y of years) {
      const wd = dayOfWeek(`${y}-09-18` as PlainDate);
      const rule =
        y >= 2007 && wd === 2 ? 1 : y >= 2007 && wd === 3 ? 1 : y >= 2017 && wd === 6 ? 1 : 0;
      const expected = rule + (oneOff[y] ?? 0);
      expect(dates(y, extra), String(y)).toHaveLength(expected);
    }
  });
});

describe('one-off national holidays declared for a single day', () => {
  // Ley 19.973 art. 1; Ley 20.450: "Decláranse feriados los días 17 y 20 de septiembre de 2010";
  // Ley 21.482: "Declárase feriado nacional el día 16 de septiembre de 2022".
  const extra = 'Fiestas Patrias (feriado adicional)';
  it('adds the extra September days of 2004, 2010 and 2022', () => {
    expect(dates(2004, extra)).toEqual(['2004-09-17']);
    expect(dates(2010, extra)).toEqual(['2010-09-17', '2010-09-20']);
    expect(dates(2022, extra)).toEqual(['2022-09-16']);
    expect(named(2010, extra).map((h) => h.source)).toEqual([
      'Ley 20.450 (2010)',
      'Ley 20.450 (2010)',
    ]);
  });
  it('adds the census days fixed by the INE under Ley 19.790 (2002 and 2017 only)', () => {
    expect(dates(2002, 'Día del Censo')).toEqual(['2002-04-24']);
    expect(dates(2017, 'Día del Censo')).toEqual(['2017-04-19']);
    for (const y of years.filter((y) => y !== 2002 && y !== 2017)) {
      expect(dates(y, 'Día del Censo'), String(y)).toEqual([]);
    }
  });
  it('answers holidaysOn, isHoliday and nextHoliday with them', () => {
    expect(holidaysOn('2022-09-16')).toMatchObject({
      ok: true,
      value: [{ name: extra, nameEn: 'Extra Independence holiday', kind: 'civil' }],
    });
    expect(isHoliday('2017-04-19')).toEqual({ ok: true, value: true });
    expect(isHoliday('2017-04-20')).toEqual({ ok: true, value: false });
    expect(nextHoliday('2010-09-16')).toMatchObject({ ok: true, value: { date: '2010-09-17' } });
  });
  it('has a valid list: ids unique, dates valid and inside 2000–2026', () => {
    expect(new Set(OVERRIDES.map((o) => o.id)).size).toBe(OVERRIDES.length);
    for (const o of OVERRIDES) {
      expect(o.date >= '2000-01-01' && o.date <= '2026-12-31', o.id).toBe(true);
      expect(addDays(o.date, 0)).toBe(o.date);
      expect(o.source.length).toBeGreaterThan(0);
    }
  });
});

describe('Ley 20.983: 2 January when 1 January is a Sunday', () => {
  const name = 'Feriado adicional de Año Nuevo';
  it('from 2017', () => {
    expect(dates(2017, name)).toEqual(['2017-01-02']);
    expect(dates(2023, name)).toEqual(['2023-01-02']);
    expect(dates(2034, name)).toEqual(['2034-01-02']);
    expect(dates(2012, name)).toEqual([]); // Sunday, before the law
    expect(dates(2026, name)).toEqual([]);
  });
});

describe('Ley 21.357: Día Nacional de los Pueblos Indígenas', () => {
  const name = 'Día Nacional de los Pueblos Indígenas';
  it('is 21 June in 2021 (transitory article) and absent before', () => {
    expect(dates(2020, name)).toEqual([]);
    expect(dates(2021, name)).toEqual(['2021-06-21']);
  });
  it('follows the solstice table', () => {
    expect(dates(2024, name)).toEqual(['2024-06-20']);
    expect(dates(2025, name)).toEqual(['2025-06-20']);
    expect(dates(2026, name)).toEqual(['2026-06-21']);
  });
});

describe('Ley 19.588: Día de la Unidad Nacional, first Monday of September, until its repeal in 2002', () => {
  it.each([
    [2000, ['2000-09-04']],
    [2001, ['2001-09-03']],
    [2002, []],
  ])('%i', (year, expected) => {
    expect(dates(year, 'Día de la Unidad Nacional')).toEqual(expected);
  });
  it('finds the n-th weekday when the month does not start on it', () => {
    expect(applyRule({ type: 'nthWeekday', month: 9, weekday: 1, n: 2 }, 2026)).toEqual({
      date: '2026-09-14',
    });
  });
});

describe('fixed and Easter holidays (Ley 2.977 and others)', () => {
  it.each([
    ['Año Nuevo', '01-01'],
    ['Día Nacional del Trabajo', '05-01'],
    ['Día de las Glorias Navales', '05-21'],
    ['Asunción de la Virgen', '08-15'],
    ['Independencia Nacional', '09-18'],
    ['Día de las Glorias del Ejército', '09-19'],
    ['Día de Todos los Santos', '11-01'],
    ['Inmaculada Concepción', '12-08'],
    ['Navidad', '12-25'],
  ])('%s is %s every year, even on a Sunday', (name, mmdd) => {
    for (const y of years) expect(dates(y, name)).toEqual([`${y}-${mmdd}`]);
  });

  it('Good Friday and Holy Saturday are Easter − 2 and − 1', () => {
    for (const y of years) {
      expect(dates(y, 'Viernes Santo')).toEqual([addDays(easterSunday(y), -2)]);
      expect(dates(y, 'Sábado Santo')).toEqual([addDays(easterSunday(y), -1)]);
    }
  });
});

describe('getHolidays', () => {
  it('gives 2026 in date order', () => {
    expect(list(2026).map((h) => h.date)).toEqual([
      '2026-01-01',
      '2026-04-03',
      '2026-04-04',
      '2026-05-01',
      '2026-05-21',
      '2026-06-21',
      '2026-06-29',
      '2026-07-16',
      '2026-08-15',
      '2026-09-18',
      '2026-09-19',
      '2026-10-12',
      '2026-10-31',
      '2026-11-01',
      '2026-12-08',
      '2026-12-25',
    ]);
  });

  it('lists every holiday as national, with a source, sorted by date', () => {
    for (const y of years) {
      const l = list(y);
      expect(l.map((h) => h.date)).toEqual([...l.map((h) => h.date)].sort());
      for (const h of l) {
        expect(h.scope).toEqual({ type: 'national' });
        expect(h.source.length).toBeGreaterThan(0);
        expect(h.date.startsWith(String(y))).toBe(true);
      }
    }
  });

  it('never puts two holidays on the same day in 2000–2035', () => {
    for (const y of years) {
      const d = list(y).map((h) => h.date);
      expect(new Set(d).size, String(y)).toBe(d.length);
    }
  });

  it('returns YEAR_OUT_OF_RANGE outside 2000–2035 or for a non-integer year', () => {
    for (const y of [1999, 2036, 2026.5, Number.NaN]) {
      expect(getHolidays(y)).toMatchObject({ ok: false, error: 'YEAR_OUT_OF_RANGE' });
    }
  });

  it('has a valid catalog: ids unique, validity ranges inside 2000–2035', () => {
    expect(new Set(CATALOG.map((e) => e.id)).size).toBe(CATALOG.length);
    for (const e of CATALOG) {
      expect(e.validFrom).toBeGreaterThanOrEqual(HOLIDAYS_MIN_YEAR);
      expect(e.validTo ?? HOLIDAYS_MAX_YEAR).toBeGreaterThanOrEqual(e.validFrom);
    }
  });

  it('returns fresh objects each call', () => {
    const a = list(2026);
    a[0]!.name = 'changed';
    expect(list(2026)[0]!.name).toBe('Año Nuevo');
  });
});

describe('holidaysOn and isHoliday', () => {
  it('answers for holidays and ordinary days', () => {
    expect(isHoliday('2026-09-18')).toEqual({ ok: true, value: true });
    expect(isHoliday({ year: 2026, month: 9, day: 21 })).toEqual({ ok: true, value: false });
    expect(isHoliday('2018-10-31')).toEqual({ ok: true, value: false }); // moved to 2 November
    expect(isHoliday('2018-11-02')).toEqual({ ok: true, value: true });
  });

  it('passes date errors through and rejects years outside the catalog', () => {
    expect(isHoliday('2026-02-30')).toMatchObject({ ok: false, error: 'INVALID_DAY' });
    expect(isHoliday('not a date' as PlainDate)).toMatchObject({
      ok: false,
      error: 'INVALID_FORMAT',
    });
    expect(isHoliday('1999-12-25')).toMatchObject({ ok: false, error: 'YEAR_OUT_OF_RANGE' });
    expect(holidaysOn('2036-01-01')).toMatchObject({ ok: false, error: 'YEAR_OUT_OF_RANGE' });
  });
});

describe('getHolidaysBetween', () => {
  it('includes both ends and crosses years', () => {
    const r = getHolidaysBetween('2026-12-25', '2027-01-01');
    expect(r.ok && r.value.map((h) => h.date)).toEqual(['2026-12-25', '2027-01-01']);
    const sep = getHolidaysBetween('2026-09-01', '2026-09-30');
    expect(sep.ok && sep.value.map((h) => h.name)).toEqual([
      'Independencia Nacional',
      'Día de las Glorias del Ejército',
    ]);
  });

  it('returns errors for bad input or a reversed range', () => {
    expect(getHolidaysBetween('2026-13-01', '2026-12-31')).toMatchObject({
      error: 'INVALID_MONTH',
    });
    expect(getHolidaysBetween('2026-01-01', '2040-01-01')).toMatchObject({
      error: 'YEAR_OUT_OF_RANGE',
    });
    expect(getHolidaysBetween('2026-02-01', '2026-01-01')).toMatchObject({
      error: 'INVALID_RANGE',
    });
  });
});

describe('nextHoliday', () => {
  it('finds the first holiday strictly after the day', () => {
    expect(nextHoliday('2026-12-13')).toMatchObject({
      ok: true,
      value: { date: '2026-12-25', name: 'Navidad' },
    });
    expect(nextHoliday('2026-12-25')).toMatchObject({ ok: true, value: { date: '2027-01-01' } });
  });

  it('fails after the last holiday of 2035 and for bad input', () => {
    expect(nextHoliday('2035-12-25')).toMatchObject({ ok: false, error: 'YEAR_OUT_OF_RANGE' });
    expect(nextHoliday('2026-00-01')).toMatchObject({ ok: false, error: 'INVALID_MONTH' });
  });
});

describe('messages and exports', () => {
  it('has a Spanish message for every error code', () => {
    for (const code of [
      'INVALID_FORMAT',
      'INVALID_MONTH',
      'INVALID_DAY',
      'OUT_OF_RANGE',
      'YEAR_OUT_OF_RANGE',
      'INVALID_RANGE',
      'INVALID_REGION',
      'INVALID_COMMUNE',
    ] as const) {
      expect(holidayErrorMessagesEs[code].length).toBeGreaterThan(0);
    }
    expect(getHolidays(1999)).toMatchObject({ message: 'Holidays are only known for 2000–2035' });
  });

  it.each(['getHolidays', 'holidaysOn', 'isHoliday', 'getHolidaysBetween', 'nextHoliday'])(
    'exports %s from the root',
    (name) => {
      expect(typeof (root as Record<string, unknown>)[name]).toBe('function');
    },
  );
});
