import { describe, expect, it } from 'vitest';
import { addDays, type PlainDate } from '../../src/core/index';
import {
  HOLIDAYS_MIN_YEAR,
  getHolidays,
  getHolidaysBetween,
  holidayErrorMessagesEs,
  holidaysOn,
  isHoliday,
  nextHoliday,
  type Holiday,
  type HolidayOptions,
  type RegionCode,
} from '../../src/holidays/index';
import { REGIONAL_HOLIDAYS, REGION_CODES, REGION_OF_CUT_PREFIX } from '../../src/holidays/regional';

function on(date: string, options?: HolidayOptions): Holiday[] {
  const r = holidaysOn(date as PlainDate, options);
  if (!r.ok) throw new Error(r.message);
  return r.value;
}

function regional(year: number, options: HolidayOptions): Holiday[] {
  const r = getHolidays(year, options);
  if (!r.ok) throw new Error(r.message);
  return r.value.filter((h) => h.scope.type === 'regional');
}

const CHILOE = [
  '10201',
  '10202',
  '10203',
  '10204',
  '10205',
  '10206',
  '10207',
  '10208',
  '10209',
  '10210',
];

describe('regional holidays are left out unless asked for', () => {
  it('keeps the national list as it was', () => {
    expect(isHoliday('2026-06-07')).toEqual({ ok: true, value: false });
    expect(isHoliday('2026-08-20')).toEqual({ ok: true, value: false });
    for (let y = HOLIDAYS_MIN_YEAR; y <= 2026; y++) {
      const r = getHolidays(y);
      expect(r.ok && r.value.every((h) => h.scope.type === 'national')).toBe(true);
    }
  });

  it('adds nothing for an empty options object', () => {
    expect(getHolidays(2026, {})).toEqual(getHolidays(2026));
    expect(getHolidays(2026, { includeRegional: false })).toEqual(getHolidays(2026));
  });
});

describe('Ley 20.663: 7 June in Arica y Parinacota every year from 2013', () => {
  it('applies from 2013 on', () => {
    expect(isHoliday('2012-06-07', { region: 'CL-AP' })).toEqual({ ok: true, value: false });
    expect(isHoliday('2013-06-07', { region: 'CL-AP' })).toEqual({ ok: true, value: true });
    expect(isHoliday('2035-06-07', { region: 'CL-AP' })).toEqual({ ok: true, value: true });
    expect(on('2026-06-07', { region: 'CL-AP' })).toEqual([
      {
        date: '2026-06-07',
        name: 'Feriado regional',
        nameEn: 'Regional holiday',
        kind: 'civil',
        scope: { type: 'regional', regions: ['CL-AP'] },
        source: 'Ley 20.663 (2013)',
        irrenunciable: false,
      },
    ]);
  });

  it('applies to every commune of the region, found from the commune code', () => {
    expect(isHoliday('2026-06-07', { commune: '15101' })).toEqual({ ok: true, value: true }); // Arica
    expect(isHoliday('2026-06-07', { region: 'CL-TA' })).toEqual({ ok: true, value: false });
  });
});

describe('Ley 20.768: 20 August in Chillán and Chillán Viejo every year from 2014', () => {
  it('applies only in those two communes', () => {
    for (const commune of ['16101', '16103']) {
      expect(isHoliday('2026-08-20', { commune })).toEqual({ ok: true, value: true });
    }
    expect(isHoliday('2026-08-20', { commune: '16102' })).toEqual({ ok: true, value: false });
    expect(isHoliday('2026-08-20', { region: 'CL-NB' })).toEqual({ ok: true, value: false });
    expect(isHoliday('2013-08-20', { commune: '16101' })).toEqual({ ok: true, value: false });
  });

  it('is listed under Biobío until 2018 and under Ñuble from 2019 (Ley 21.033)', () => {
    expect(on('2018-08-20', { commune: '16101' })[0]?.scope).toEqual({
      type: 'regional',
      regions: ['CL-BI'],
      communes: ['16101', '16103'],
    });
    expect(on('2019-08-20', { commune: '16103' })[0]?.scope).toEqual({
      type: 'regional',
      regions: ['CL-NB'],
      communes: ['16101', '16103'],
    });
    for (let y = 2014; y <= 2035; y++) {
      expect(on(`${y}-08-20`, { includeRegional: true })).toHaveLength(1);
    }
  });
});

describe('regional holidays declared for one year', () => {
  it.each([
    ['2011-05-31', { commune: '12401' }, 'Ley 20.517 (2011)'], // Natales
    ['2014-10-02', { commune: '06101' }, 'Ley 20.783 (2014)'], // Rancagua
    ['2015-08-10', { region: 'CL-TA' }, 'Ley 20.859 (2015)'],
    ['2016-08-10', { region: 'CL-TA' }, 'Ley 20.941 (2016)'],
    ['2016-09-08', { region: 'CL-AN' }, 'Ley 20.942 (2016)'],
    ['2016-09-20', { region: 'CL-CO' }, 'Ley 20.953 (2016)'],
    ['2017-08-10', { region: 'CL-AT' }, 'Ley 21.029 (2017)'],
    ['2017-09-21', { region: 'CL-MA' }, 'Ley 21.034 (2017)'],
    ['2017-09-21', { commune: '10202' }, 'Ley 21.034 (2017)'], // Ancud
    ['2017-09-20', { region: 'CL-CO' }, 'Ley 21.036 (2017)'],
    ['2017-10-02', { region: 'CL-LR' }, 'Ley 21.037 (2017)'],
    ['2018-01-16', { region: 'CL-RM' }, 'Ley 21.065 (2018)'],
    ['2018-01-17', { region: 'CL-AR' }, 'Ley 21.051 (2017)'],
    ['2018-01-18', { region: 'CL-TA' }, 'Ley 21.051 (2017)'],
    ['2023-08-10', { region: 'CL-TA' }, 'Ley 21.598 (2023), art. 1'],
    ['2023-08-10', { region: 'CL-AT' }, 'Ley 21.598 (2023), art. 2'],
    ['2023-09-08', { region: 'CL-AN' }, 'Ley 21.609 (2023)'],
    ['2023-09-20', { region: 'CL-CO' }, 'Ley 21.609 (2023)'],
    ['2024-09-21', { region: 'CL-MA' }, 'Ley 21.704 (2024)'],
    ['2024-09-21', { commune: '10208' }, 'Ley 21.704 (2024)'], // Quellón
  ] as [string, HolidayOptions, string][])('%s %o: %s', (date, options, source) => {
    expect(on(date, options).map((h) => h.source)).toEqual([source]);
    // Same day one year later: not a holiday there.
    const next = `${Number(date.slice(0, 4)) + 1}${date.slice(4)}`;
    expect(on(next, options).filter((h) => h.source === source)).toEqual([]);
  });

  it('applies to the province of Chiloé but not to the rest of Los Lagos', () => {
    for (const commune of CHILOE) {
      expect(isHoliday('2024-09-21', { commune })).toEqual({ ok: true, value: true });
    }
    expect(isHoliday('2024-09-21', { commune: '10101' })).toEqual({ ok: true, value: false }); // Puerto Montt
    expect(isHoliday('2024-09-21', { region: 'CL-LL' })).toEqual({ ok: true, value: false });
    // The whole of Magallanes, Punta Arenas included.
    expect(isHoliday('2024-09-21', { commune: '12101' })).toEqual({ ok: true, value: true });
  });

  it('applies to a commune holiday only in that commune', () => {
    expect(isHoliday('2014-10-02', { region: 'CL-LI' })).toEqual({ ok: true, value: false });
    expect(isHoliday('2011-05-31', { commune: '12101' })).toEqual({ ok: true, value: false });
  });

  it('names the reason only where the law states it', () => {
    expect(on('2016-09-08', { region: 'CL-AN' })[0]).toMatchObject({
      name: 'Fiesta de Nuestra Señora de Guadalupe de Ayquina',
      kind: 'religious',
    });
    expect(on('2018-01-16', { region: 'CL-RM' })[0]?.name).toBe('Visita del Papa Francisco');
    expect(on('2017-10-02', { region: 'CL-LR' })[0]?.name).toBe('Feriado regional');
    expect(on('2011-05-31', { commune: '12401' })[0]?.name).toBe('Feriado comunal');
  });
});

describe('options', () => {
  it('includeRegional adds every regional holiday, after the national ones of the same day', () => {
    expect(regional(2023, { includeRegional: true }).map((h) => h.date)).toEqual([
      '2023-06-07',
      '2023-08-10',
      '2023-08-10',
      '2023-08-20',
      '2023-09-08',
      '2023-09-20',
    ]);
    // 2016-09-20 is not national; 2017-09-21 and 2024-09-21 have two scopes from one law.
    expect(on('2024-09-21', { includeRegional: true }).map((h) => h.scope)).toEqual([
      { type: 'regional', regions: ['CL-MA'] },
      { type: 'regional', regions: ['CL-LL'], communes: CHILOE },
    ]);
  });

  it('region and commune together must agree', () => {
    expect(isHoliday('2026-08-20', { region: 'CL-NB', commune: '16101' })).toEqual({
      ok: true,
      value: true,
    });
    expect(isHoliday('2026-08-20', { region: 'CL-BI', commune: '16101' })).toMatchObject({
      ok: false,
      error: 'INVALID_COMMUNE',
    });
  });

  it.each([
    [{ region: 'RM' }, 'INVALID_REGION'],
    [{ region: 'cl-rm' }, 'INVALID_REGION'],
    [{ commune: '1610' }, 'INVALID_COMMUNE'],
    [{ commune: 16101 }, 'INVALID_COMMUNE'],
    [{ commune: '17101' }, 'INVALID_COMMUNE'],
    [{ commune: '00101' }, 'INVALID_COMMUNE'],
  ])('rejects %o with %s', (options, error) => {
    const o = options as unknown as HolidayOptions;
    expect(getHolidays(2026, o)).toMatchObject({ ok: false, error });
    expect(holidaysOn('2026-01-01', o)).toMatchObject({ ok: false, error });
    expect(getHolidaysBetween('2026-01-01', '2026-02-01', o)).toMatchObject({ ok: false, error });
    expect(nextHoliday('2026-01-01', o)).toMatchObject({ ok: false, error });
    expect(holidayErrorMessagesEs[error as 'INVALID_REGION'].length).toBeGreaterThan(0);
  });

  it('reports a bad date before bad options', () => {
    expect(holidaysOn('2026-02-30', { region: 'XX' as RegionCode })).toMatchObject({
      error: 'INVALID_DAY',
    });
  });

  it('works with getHolidaysBetween and nextHoliday', () => {
    const r = getHolidaysBetween('2026-06-01', '2026-06-30', { region: 'CL-AP' });
    expect(r.ok && r.value.map((h) => h.date)).toEqual(['2026-06-07', '2026-06-21', '2026-06-29']);
    expect(nextHoliday('2026-08-16', { commune: '16101' })).toMatchObject({
      ok: true,
      value: { date: '2026-08-20', name: 'Feriado comunal' },
    });
    expect(nextHoliday('2026-08-16')).toMatchObject({ ok: true, value: { date: '2026-09-18' } });
  });
});

describe('regional data', () => {
  it('has unique ids, dates inside 2000–2026 and valid regions and communes', () => {
    expect(new Set(REGIONAL_HOLIDAYS.map((e) => e.id)).size).toBe(REGIONAL_HOLIDAYS.length);
    for (const e of REGIONAL_HOLIDAYS) {
      if (e.when.type === 'once') {
        expect(addDays(e.when.date, 0)).toBe(e.when.date);
        expect(Number(e.when.date.slice(0, 4))).toBeGreaterThanOrEqual(HOLIDAYS_MIN_YEAR);
        expect(Number(e.when.date.slice(0, 4))).toBeLessThanOrEqual(2026);
      } else {
        expect(e.when.validFrom).toBeGreaterThanOrEqual(HOLIDAYS_MIN_YEAR);
      }
      expect(e.regions.length).toBeGreaterThan(0);
      for (const region of e.regions) expect(REGION_CODES).toContain(region);
      // Commune codes are today's: their region is the entry's region, except
      // Chillán before Ñuble existed (2014–2018, listed under Biobío).
      if (e.when.type === 'yearly' && (e.when.validTo ?? 2035) < 2019) continue;
      for (const c of e.communes ?? []) {
        expect(e.regions).toContain(REGION_OF_CUT_PREFIX[c.slice(0, 2)]);
      }
    }
  });

  it('maps every region to exactly one commune code prefix', () => {
    expect(Object.keys(REGION_OF_CUT_PREFIX)).toHaveLength(16);
    expect(new Set(Object.values(REGION_OF_CUT_PREFIX))).toEqual(new Set(REGION_CODES));
  });
});
