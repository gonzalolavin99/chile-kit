import { err, ok, type Result } from '../core/result';
import { normalizeText } from '../core/text';
import type { RegionCode } from '../holidays/regional';
import { COMMUNE_ALIASES, COMMUNE_DATA, PROVINCE_DATA, REGION_DATA } from './data';

/** One of the 16 regions. */
export interface Region {
  /** Two-digit CUT code, such as `'13'`. */
  code: string;
  /** ISO 3166-2:CL code, such as `'CL-RM'`. */
  iso: RegionCode;
  /** Roman numeral, such as `'XIII'`. */
  roman: string;
  /** Official name, such as `'Metropolitana de Santiago'`. */
  name: string;
  /** Short everyday name, such as `'Metropolitana'`. */
  shortName: string;
}

/** One of the 56 provinces. */
export interface Province {
  /** Three-digit CUT code, such as `'131'`. */
  code: string;
  name: string;
  /** Two-digit CUT code of its region. */
  region: string;
}

/** One of the 346 communes. */
export interface Commune {
  /** Five-digit CUT code, such as `'13101'`. */
  code: string;
  name: string;
  /** Three-digit CUT code of its province. */
  province: string;
  /** Two-digit CUT code of its region. */
  region: string;
  /** Other spellings that `findCommune` accepts. Not official names. */
  aliases: readonly string[];
}

/** Error codes of the geo functions. */
export type GeoError = 'INVALID_CODE' | 'NOT_FOUND' | 'INVALID_NAME';

const messages: Readonly<Record<GeoError, string>> = Object.freeze({
  INVALID_CODE: 'expected a CUT code (2 digits for a region, 3 for a province, 5 for a commune)',
  NOT_FOUND: 'no region, province or commune has that code or name',
  INVALID_NAME: 'expected a non-empty name',
});

/** Spanish messages for each `GeoError` code. */
export const geoErrorMessagesEs: Readonly<Record<GeoError, string>> = Object.freeze({
  INVALID_CODE:
    'Se esperaba un código CUT (2 dígitos para una región, 3 para una provincia, 5 para una comuna)',
  NOT_FOUND: 'Ninguna región, provincia o comuna tiene ese código o nombre',
  INVALID_NAME: 'Se esperaba un nombre no vacío',
});

/** The 16 regions, in CUT code order. */
export const REGIONS: readonly Region[] = Object.freeze(
  REGION_DATA.map(([code, iso, roman, name, shortName]) =>
    Object.freeze({ code, iso, roman, name, shortName }),
  ),
);

/** The 56 provinces, in CUT code order. */
export const PROVINCES: readonly Province[] = Object.freeze(
  PROVINCE_DATA.map(([code, name]) => Object.freeze({ code, name, region: code.slice(0, 2) })),
);

/** The 346 communes, in CUT code order. */
export const COMMUNES: readonly Commune[] = Object.freeze(
  COMMUNE_DATA.map(([code, name]) =>
    Object.freeze({
      code,
      name,
      province: code.slice(0, 3),
      region: code.slice(0, 2),
      aliases: Object.freeze([...(COMMUNE_ALIASES[code] ?? [])]),
    }),
  ),
);

const regionByKey = new Map<string, Region>();
for (const r of REGIONS) {
  regionByKey.set(r.code, r);
  regionByKey.set(r.iso, r);
}
const provinceByCode = new Map(PROVINCES.map((p) => [p.code, p]));
const communeByCode = new Map(COMMUNES.map((c) => [c.code, c]));

/** Lower case, no accents, no apostrophes; any other run of non-letters is one space. */
function searchKey(s: string): string {
  return normalizeText(s)
    .toLowerCase()
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, ' ')
    .trim();
}

const communeByName = new Map<string, Commune>();
for (const c of COMMUNES) {
  for (const n of [c.name, ...c.aliases]) communeByName.set(searchKey(n), c);
}

function byCode<T>(
  code: unknown,
  digits: number,
  table: ReadonlyMap<string, T>,
): Result<T, GeoError> {
  if (typeof code !== 'string' || !new RegExp(`^\\d{${digits}}$`).test(code.trim())) {
    return err('INVALID_CODE', messages.INVALID_CODE);
  }
  const found = table.get(code.trim());
  return found === undefined ? err('NOT_FOUND', messages.NOT_FOUND) : ok(found);
}

/**
 * A region by its two-digit CUT code (`'13'`) or its ISO 3166-2:CL code
 * (`'CL-RM'`, any letter case). Never throws.
 *
 * @example
 * getRegion('CL-NB'); // { ok: true, value: { code: '16', name: 'Ñuble', … } }
 */
export function getRegion(code: string): Result<Region, GeoError> {
  if (typeof code === 'string' && /^cl-[a-z]{2}$/i.test(code.trim())) {
    const found = regionByKey.get(code.trim().toUpperCase());
    return found === undefined ? err('NOT_FOUND', messages.NOT_FOUND) : ok(found);
  }
  return byCode(code, 2, regionByKey);
}

/**
 * A province by its three-digit CUT code. Never throws.
 *
 * @example
 * getProvince('058'); // { ok: true, value: { code: '058', name: 'Marga Marga', region: '05' } }
 */
export function getProvince(code: string): Result<Province, GeoError> {
  return byCode(code, 3, provinceByCode);
}

/**
 * A commune by its five-digit CUT code. Never throws.
 *
 * @example
 * getCommune('13114'); // { ok: true, value: { code: '13114', name: 'Las Condes', … } }
 */
export function getCommune(code: string): Result<Commune, GeoError> {
  return byCode(code, 5, communeByCode);
}

/**
 * A commune by its name, ignoring accents, letter case, apostrophes, hyphens
 * and extra spaces. Also accepts the aliases in `Commune.aliases`
 * (`'Stgo'`, `'Santiago Centro'`, `'Coyhaique'`, …). Only whole names match.
 * Never throws.
 *
 * @example
 * findCommune('nunoa');       // { ok: true, value: { code: '13120', name: 'Ñuñoa', … } }
 * findCommune('OHIGGINS');    // { ok: true, value: { code: '11302', name: "O'Higgins", … } }
 * findCommune('Springfield'); // { ok: false, error: 'NOT_FOUND', message: '…' }
 */
export function findCommune(name: string): Result<Commune, GeoError> {
  if (typeof name !== 'string') return err('INVALID_NAME', messages.INVALID_NAME);
  const key = searchKey(name);
  if (key === '') return err('INVALID_NAME', messages.INVALID_NAME);
  const found = communeByName.get(key);
  return found === undefined ? err('NOT_FOUND', messages.NOT_FOUND) : ok(found);
}

/**
 * The provinces of a region (CUT or ISO code), in code order. Never throws.
 *
 * @example
 * provincesByRegion('CL-NB'); // Diguillín, Itata, Punilla
 */
export function provincesByRegion(region: string): Result<readonly Province[], GeoError> {
  const r = getRegion(region);
  return r.ok ? ok(PROVINCES.filter((p) => p.region === r.value.code)) : r;
}

/**
 * The communes of a region (CUT or ISO code), in code order. Never throws.
 *
 * @example
 * communesByRegion('13'); // 52 communes, from Santiago (13101) to Padre Hurtado (13605)
 */
export function communesByRegion(region: string): Result<readonly Commune[], GeoError> {
  const r = getRegion(region);
  return r.ok ? ok(COMMUNES.filter((c) => c.region === r.value.code)) : r;
}

/**
 * The communes of a province (three-digit CUT code), in code order. Never throws.
 *
 * @example
 * communesByProvince('058'); // Quilpué, Limache, Olmué, Villa Alemana
 */
export function communesByProvince(province: string): Result<readonly Commune[], GeoError> {
  const p = getProvince(province);
  return p.ok ? ok(COMMUNES.filter((c) => c.province === p.value.code)) : p;
}

/**
 * The region of a commune, given its five-digit CUT code. To start from a
 * name, call `findCommune` first. Never throws.
 *
 * @example
 * regionOf('16101'); // { ok: true, value: { code: '16', name: 'Ñuble', … } }
 */
export function regionOf(commune: string): Result<Region, GeoError> {
  const c = getCommune(commune);
  return c.ok ? ok(regionByKey.get(c.value.region)!) : c;
}
