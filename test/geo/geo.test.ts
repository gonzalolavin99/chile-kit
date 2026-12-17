import { describe, expect, it } from 'vitest';
import * as root from '../../src/index';
import { normalizeText } from '../../src/core/text';
import {
  COMMUNES,
  PROVINCES,
  REGIONS,
  communesByProvince,
  communesByRegion,
  findCommune,
  geoErrorMessagesEs,
  getCommune,
  getProvince,
  getRegion,
  provincesByRegion,
  regionOf,
} from '../../src/geo/index';
import { REGION_CODES, REGION_OF_CUT_PREFIX } from '../../src/holidays/regional';
import communesFixture from '../fixtures/geo/communes.json';
import provincesFixture from '../fixtures/geo/provinces.json';
import subdere from '../fixtures/geo/subdere-cut-2018.json';

const key = (s: string): string => normalizeText(s).toLowerCase();

// Spellings that differ between the sources and the names chosen (docs/PLAN.md §5.6).
const SPELLING: Record<string, string> = {
  'estacin central': 'estacion central',
  vichuque: 'vichuquen',
  'santiago centro': 'santiago',
  coihaique: 'coyhaique',
  paihuano: 'paiguano',
};
const spelled = (s: string): string => SPELLING[key(s)] ?? key(s);

// Province names in the Wikipedia table that are spelled differently here.
const PROVINCE_SPELLING: Record<string, string> = { 'el ranco': 'ranco' };

describe('geo data (CK-15)', () => {
  it('has 16 regions, 56 provinces and 346 communes', () => {
    expect(REGIONS).toHaveLength(16);
    expect(PROVINCES).toHaveLength(56);
    expect(COMMUNES).toHaveLength(346);
  });

  it('codes are unique, well formed and sorted', () => {
    for (const [list, digits] of [
      [REGIONS, 2],
      [PROVINCES, 3],
      [COMMUNES, 5],
    ] as const) {
      const codes = list.map((x) => x.code);
      expect(new Set(codes).size).toBe(codes.length);
      expect([...codes].sort()).toEqual(codes);
      for (const c of codes) expect(c).toMatch(new RegExp(`^\\d{${digits}}$`));
    }
  });

  it('every commune is in an existing province of its region, and every province has communes', () => {
    const provinces = new Set(PROVINCES.map((p) => p.code));
    const regions = new Set(REGIONS.map((r) => r.code));
    for (const c of COMMUNES) {
      expect(provinces.has(c.province)).toBe(true);
      expect(c.province.startsWith(c.region)).toBe(true);
    }
    for (const p of PROVINCES) {
      expect(regions.has(p.region)).toBe(true);
      expect(COMMUNES.some((c) => c.province === p.code)).toBe(true);
    }
  });

  it('matches the official SUBDERE list (CUT 2018): codes, provinces, regions and names', () => {
    const rows = subdere.communes;
    expect(rows).toHaveLength(346);
    expect(rows.map((r) => r.code).sort()).toEqual(COMMUNES.map((c) => c.code));
    for (const row of rows) {
      const c = getCommune(row.code);
      expect(c.ok, row.code).toBe(true);
      if (!c.ok) continue;
      expect(c.value.province).toBe(row.province);
      expect(c.value.region).toBe(row.region);
      // SUBDERE leaves out a few accents (Los Alamos, Los Angeles, Ranquil): compare without them.
      expect(key(c.value.name)).toBe(key(row.name));
      const p = getProvince(row.province);
      expect(p.ok && p.value.name).toBe(row.provinceName);
      const r = getRegion(row.region);
      expect(r.ok && r.value.name).toBe(row.regionName);
    }
  });

  it('agrees with the region codes used by the holidays module', () => {
    expect(REGIONS.map((r) => r.iso).sort()).toEqual([...REGION_CODES].sort());
    for (const r of REGIONS) expect(REGION_OF_CUT_PREFIX[r.code]).toBe(r.iso);
  });

  it('matches the MINSAL code list: same 346 codes, same names', () => {
    const rows = communesFixture.communes;
    expect(rows).toHaveLength(346);
    expect(rows.map((r) => r.code).sort()).toEqual(COMMUNES.map((c) => c.code));
    for (const row of rows) {
      const c = getCommune(row.code);
      expect(c.ok && spelled(c.value.name)).toBe(spelled(row.minsal));
    }
  });

  it('matches the BCN list: same names, and each province has the communes BCN lists', () => {
    const byBcnProvince = new Map<string, Set<string>>();
    for (const row of communesFixture.communes) {
      const c = getCommune(row.code);
      expect(c.ok && spelled(c.value.name)).toBe(spelled(row.bcn));
      const set = byBcnProvince.get(row.bcnProvince) ?? new Set<string>();
      set.add(row.code.slice(0, 3));
      byBcnProvince.set(row.bcnProvince, set);
    }
    // The BCN page predates Marga Marga (2010) and Ñuble region (2018): those are its only splits.
    for (const [province, codes] of byBcnProvince) {
      const expected =
        province === 'Ñuble'
          ? ['161', '162', '163']
          : province === 'Quillota' || province === 'Valparaíso'
            ? [...codes].sort()
            : [[...codes][0]];
      expect([...codes].sort()).toEqual(expected);
    }
    expect([...byBcnProvince.get('Quillota')!].sort()).toEqual(['055', '058']);
    expect([...byBcnProvince.get('Valparaíso')!].sort()).toEqual(['051', '058']);
  });

  it('each province has the number of communes in the provinces table', () => {
    const romanToCode = new Map(REGIONS.map((r) => [r.roman, r.code]));
    const rows = provincesFixture.provinces;
    expect(rows).toHaveLength(56);
    for (const row of rows) {
      const name = PROVINCE_SPELLING[key(row.name)] ?? key(row.name);
      const p = PROVINCES.find(
        (x) => key(x.name) === name && x.region === romanToCode.get(row.region),
      );
      expect(p, row.name).toBeDefined();
      const list = communesByProvince(p!.code);
      expect(list.ok && list.value.length).toBe(row.communes);
    }
  });

  it('names and aliases are unique once accents and case are ignored', () => {
    const keys = COMMUNES.flatMap((c) => [c.name, ...c.aliases]).map(key);
    expect(new Set(keys).size).toBe(keys.length);
  });

  it('data is frozen', () => {
    expect(Object.isFrozen(COMMUNES)).toBe(true);
    expect(Object.isFrozen(COMMUNES[0])).toBe(true);
    expect(Object.isFrozen(COMMUNES[0]!.aliases)).toBe(true);
    expect(Object.isFrozen(REGIONS[0])).toBe(true);
    expect(Object.isFrozen(PROVINCES[0])).toBe(true);
  });
});

describe('lookups', () => {
  it('getRegion by CUT or ISO code', () => {
    expect(getRegion('13')).toEqual({
      ok: true,
      value: {
        code: '13',
        iso: 'CL-RM',
        roman: 'XIII',
        name: 'Metropolitana de Santiago',
        shortName: 'Metropolitana',
      },
    });
    const nuble = getRegion(' cl-nb ');
    expect(nuble.ok && nuble.value.name).toBe('Ñuble');
    expect(getRegion('CL-XX')).toMatchObject({ ok: false, error: 'NOT_FOUND' });
    expect(getRegion('17')).toMatchObject({ ok: false, error: 'NOT_FOUND' });
    expect(getRegion('XIII')).toMatchObject({ ok: false, error: 'INVALID_CODE' });
    expect(getRegion(13 as unknown as string)).toMatchObject({ ok: false, error: 'INVALID_CODE' });
  });

  it('getProvince and getCommune', () => {
    expect(getProvince('058')).toEqual({
      ok: true,
      value: { code: '058', name: 'Marga Marga', region: '05' },
    });
    expect(getProvince('059')).toMatchObject({ ok: false, error: 'NOT_FOUND' });
    expect(getProvince('58')).toMatchObject({ ok: false, error: 'INVALID_CODE' });
    expect(getCommune('13114')).toEqual({
      ok: true,
      value: { code: '13114', name: 'Las Condes', province: '131', region: '13', aliases: [] },
    });
    expect(getCommune('13133')).toMatchObject({ ok: false, error: 'NOT_FOUND' });
    expect(getCommune('1314')).toMatchObject({ ok: false, error: 'INVALID_CODE' });
    expect(getCommune(null as unknown as string)).toMatchObject({
      ok: false,
      error: 'INVALID_CODE',
    });
  });

  it.each([
    ['Ñuñoa', '13120'],
    ['nunoa', '13120'],
    ['  ÑUÑOA ', '13120'],
    ["O'Higgins", '11302'],
    ['ohiggins', '11302'],
    ['Estación Central', '13106'],
    ['estacion   central', '13106'],
    ['Santiago', '13101'],
    ['Santiago Centro', '13101'],
    ['Stgo', '13101'],
    ['Coyhaique', '11101'],
    ['Coihaique', '11101'],
    ['Llay-Llay', '05703'],
    ['Los Angeles', '08301'],
    ['Til Til', '13303'],
    ['Tiltil', '13303'],
    ['Padre las Casas', '09112'],
  ])('findCommune(%j) is %s', (name, code) => {
    const r = findCommune(name);
    expect(r.ok && r.value.code).toBe(code);
  });

  it('findCommune errors', () => {
    expect(findCommune('Springfield')).toMatchObject({ ok: false, error: 'NOT_FOUND' });
    expect(findCommune('Las')).toMatchObject({ ok: false, error: 'NOT_FOUND' });
    expect(findCommune('  ')).toMatchObject({ ok: false, error: 'INVALID_NAME' });
    expect(findCommune("'-")).toMatchObject({ ok: false, error: 'INVALID_NAME' });
    expect(findCommune(5 as unknown as string)).toMatchObject({ ok: false, error: 'INVALID_NAME' });
  });

  it('every commune is found by its own name and by its code', () => {
    for (const c of COMMUNES) {
      expect(findCommune(c.name)).toEqual({ ok: true, value: c });
      expect(getCommune(c.code)).toEqual({ ok: true, value: c });
    }
  });

  it('lists by region and province', () => {
    const rm = communesByRegion('CL-RM');
    expect(rm.ok && rm.value.length).toBe(52);
    expect(rm.ok && rm.value[0]!.name).toBe('Santiago');
    const total = REGIONS.reduce((n, r) => {
      const list = communesByRegion(r.code);
      return n + (list.ok ? list.value.length : 0);
    }, 0);
    expect(total).toBe(346);
    const nuble = provincesByRegion('16');
    expect(nuble.ok && nuble.value.map((p) => p.name)).toEqual(['Diguillín', 'Itata', 'Punilla']);
    const mm = communesByProvince('058');
    expect(mm.ok && mm.value.map((c) => c.name)).toEqual([
      'Quilpué',
      'Limache',
      'Olmué',
      'Villa Alemana',
    ]);
    expect(communesByRegion('99')).toMatchObject({ ok: false, error: 'NOT_FOUND' });
    expect(provincesByRegion('x')).toMatchObject({ ok: false, error: 'INVALID_CODE' });
    expect(communesByProvince('1')).toMatchObject({ ok: false, error: 'INVALID_CODE' });
  });

  it('regionOf', () => {
    const r = regionOf('16101');
    expect(r.ok && r.value.name).toBe('Ñuble');
    expect(regionOf('08101')).toMatchObject({ ok: true, value: { iso: 'CL-BI' } });
    expect(regionOf('99999')).toMatchObject({ ok: false, error: 'NOT_FOUND' });
    expect(regionOf('Ñuñoa')).toMatchObject({ ok: false, error: 'INVALID_CODE' });
  });

  it('has a Spanish message for every error', () => {
    expect(Object.keys(geoErrorMessagesEs).sort()).toEqual([
      'INVALID_CODE',
      'INVALID_NAME',
      'NOT_FOUND',
    ]);
  });

  it('is exported from the root', () => {
    expect(root.findCommune).toBe(findCommune);
    expect(root.COMMUNES).toBe(COMMUNES);
  });
});
