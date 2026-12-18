import { err, ok, type Result } from '../core/result';
import { AREA_CODE_DATA, SPECIAL_DATA, type SpecialService } from './data';

export type { SpecialService } from './data';

/**
 * Kind of number, by the range it belongs to. Since 5 September 2016 a number can
 * move between fixed and mobile service (fixed-mobile portability), so this says
 * which range the number comes from, not which network serves it today.
 */
export type PhoneType = 'mobile' | 'landline' | 'special';

/** A landline area code. */
export interface AreaCode {
  /** `'2'` for Santiago, two digits elsewhere, such as `'32'`. */
  code: string;
  /** Zone named by SUBTEL, such as `'Valparaíso y Viña del Mar'`. */
  zone: string;
  /** Two-digit CUT code of the zone's region today, as in `chile-utils/geo`. */
  region: string;
}

/** A Chilean phone number that `parsePhone` accepted. */
export interface Phone {
  /** E.164 form, such as `'+56912345678'`. */
  e164: string;
  /** The national digits without the country code, such as `'912345678'`. */
  national: string;
  type: PhoneType;
  /** Area code of a landline, such as `'2'` or `'32'`. */
  areaCode?: string;
  /** Block of a special number, such as `'toll-free'` for 800. */
  service?: SpecialService;
}

/** Error codes of `parsePhone`. */
export type PhoneError =
  | 'EMPTY'
  | 'INVALID_CHARS'
  | 'INVALID_COUNTRY_CODE'
  | 'INVALID_LENGTH'
  | 'UNKNOWN_PREFIX'
  | 'LEGACY_FORMAT';

const messages: Readonly<Record<PhoneError, string>> = Object.freeze({
  EMPTY: 'The phone number is empty',
  INVALID_CHARS:
    'The phone number may only contain digits, spaces, dots, dashes, parentheses and a leading +',
  INVALID_COUNTRY_CODE: 'Only Chilean numbers (+56) are accepted',
  INVALID_LENGTH: 'A Chilean number has 9 digits after +56 (special numbers: 7, 9 or 10)',
  UNKNOWN_PREFIX:
    'The number does not start with 9 (mobile), a landline area code or a special prefix',
  LEGACY_FORMAT:
    'This is the older 8-digit format: for a mobile, add a 9 in front; for a landline, add a 2 after the area code',
});

/** Spanish messages for each `PhoneError` code. */
export const phoneErrorMessagesEs: Readonly<Record<PhoneError, string>> = Object.freeze({
  EMPTY: 'El teléfono está vacío',
  INVALID_CHARS:
    'El teléfono solo puede tener dígitos, espacios, puntos, guiones, paréntesis y un + al inicio',
  INVALID_COUNTRY_CODE: 'Solo se aceptan números de Chile (+56)',
  INVALID_LENGTH:
    'Un número chileno tiene 9 dígitos después del +56 (los números especiales: 7, 9 o 10)',
  UNKNOWN_PREFIX:
    'El número no empieza con 9 (celular), un código de área de teléfono fijo ni un prefijo especial',
  LEGACY_FORMAT:
    'Es el formato antiguo de 8 dígitos: si es celular, agrega un 9 adelante; si es fijo, agrega un 2 después del código de área',
});

/** The 24 landline area codes, Santiago first, then by code. */
export const AREA_CODES: readonly AreaCode[] = Object.freeze(
  AREA_CODE_DATA.map(([code, zone, region]) => Object.freeze({ code, zone, region })),
);

const AREA_BY_CODE: ReadonlyMap<string, AreaCode> = new Map(AREA_CODES.map((a) => [a.code, a]));

const fail = (code: PhoneError): Result<never, PhoneError> => err(code, messages[code]);

// Separators people type: whitespace, dots, slashes, parentheses and every dash.
const SEPARATORS = /[\s./()\-\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g;

/** Strips the country code or the old trunk prefix 0, leaving the national digits. */
function nationalDigits(input: string): Result<string, PhoneError> {
  const compact = input.normalize('NFKC').replace(SEPARATORS, '');
  if (compact === '') return fail('EMPTY');
  const plus = compact.startsWith('+');
  const digits = plus ? compact.slice(1) : compact;
  if (!/^\d+$/.test(digits)) return fail('INVALID_CHARS');
  if (plus) return digits.startsWith('56') ? ok(digits.slice(2)) : fail('INVALID_COUNTRY_CODE');
  if (digits.startsWith('0056')) return ok(digits.slice(4));
  // No national number starts with 56, so a leading 56 is the country code.
  if (digits.startsWith('56') && digits.length >= 10) return ok(digits.slice(2));
  if (digits.startsWith('0')) return ok(digits.slice(1));
  return ok(digits);
}

/**
 * Parses a Chilean phone number written in any common way: `'+56 9 1234 5678'`,
 * `'09 1234 5678'`, `'(2) 2123 4567'`, `'56912345678'`, `'600 123 4567'`.
 * Mobile numbers start with 9 and landlines with an area code; both have 9 digits.
 * An 8-digit number fails with `LEGACY_FORMAT`.
 *
 * @example
 * parsePhone('09 1234 5678');
 * // { ok: true, value: { e164: '+56912345678', national: '912345678', type: 'mobile' } }
 * parsePhone('(2) 2123 4567').value.areaCode; // '2'
 */
export function parsePhone(input: unknown): Result<Phone, PhoneError> {
  if (typeof input !== 'string') return fail('INVALID_CHARS');
  const digits = nationalDigits(input);
  if (!digits.ok) return digits;
  const national = digits.value;
  const e164 = `+56${national}`;

  // No area code or mobile number starts with these prefixes, so they decide alone.
  const special = SPECIAL_DATA.find(([prefix]) => national.startsWith(prefix));
  if (special) {
    const [, service, length] = special;
    if (national.length !== length) return fail('INVALID_LENGTH');
    return ok({ e164, national, type: 'special', service });
  }

  if (national.length === 8 && /^[2-9]/.test(national)) return fail('LEGACY_FORMAT');
  if (national.length !== 9) return fail('INVALID_LENGTH');
  if (national.startsWith('9')) return ok({ e164, national, type: 'mobile' });
  const area = AREA_BY_CODE.get(national.slice(0, 1)) ?? AREA_BY_CODE.get(national.slice(0, 2));
  if (!area) return fail('UNKNOWN_PREFIX');
  return ok({ e164, national, type: 'landline', areaCode: area.code });
}

/**
 * Returns `true` when `parsePhone` accepts the input.
 *
 * @example
 * isValidPhone('+56 9 1234 5678'); // true
 * isValidPhone('1234 5678'); // false
 */
export function isValidPhone(input: unknown): boolean {
  return parsePhone(input).ok;
}

/**
 * Returns the E.164 form of a Chilean number, such as `'+56912345678'`.
 *
 * @example
 * normalizePhone('09 1234 5678'); // { ok: true, value: '+56912345678' }
 */
export function normalizePhone(input: unknown): Result<string, PhoneError> {
  const parsed = parsePhone(input);
  return parsed.ok ? ok(parsed.value.e164) : parsed;
}

/** Options of `formatPhone`. */
export interface FormatPhoneOptions {
  /** `'international'` (default) `'+56 9 1234 5678'`, `'national'` `'9 1234 5678'`, `'e164'` `'+56912345678'`. */
  style?: 'international' | 'national' | 'e164';
}

const GROUPS: Readonly<Record<string, readonly number[]>> = Object.freeze({
  '600': [3, 3, 4],
  '800': [3, 3, 3],
  '809': [3, 3, 3],
  '700': [3, 4],
  '300': [3, 4],
});

function groupsOf(phone: Phone): readonly number[] {
  if (phone.type === 'special') return GROUPS[phone.national.slice(0, 3)] as readonly number[];
  if (phone.areaCode !== undefined && phone.areaCode.length === 2) return [2, 3, 4];
  return [1, 4, 4];
}

/**
 * Writes a Chilean number in a standard layout: mobiles and Santiago as
 * `+56 9 1234 5678` and `+56 2 2123 4567`, other areas as `+56 32 212 3456`,
 * special numbers as `600 123 4567`, `800 123 456` or `700 1234`.
 *
 * @example
 * formatPhone('912345678'); // { ok: true, value: '+56 9 1234 5678' }
 * formatPhone('+56322123456', { style: 'national' }); // { ok: true, value: '32 212 3456' }
 */
export function formatPhone(
  input: unknown,
  options: FormatPhoneOptions = {},
): Result<string, PhoneError> {
  const parsed = parsePhone(input);
  if (!parsed.ok) return parsed;
  const phone = parsed.value;
  const style = options.style ?? 'international';
  if (style === 'e164') return ok(phone.e164);
  const parts: string[] = [];
  let start = 0;
  for (const size of groupsOf(phone)) {
    parts.push(phone.national.slice(start, start + size));
    start += size;
  }
  const national = parts.join(' ');
  return ok(style === 'national' ? national : `+56 ${national}`);
}

/**
 * Looks up a landline area code, such as `'2'` or `'32'`.
 *
 * @example
 * getAreaCode('45')?.zone; // 'Temuco'
 */
export function getAreaCode(code: string): AreaCode | undefined {
  return typeof code === 'string' ? AREA_BY_CODE.get(code.trim()) : undefined;
}
