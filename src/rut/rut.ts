import { err, ok, type Result } from '../core/index';

/** Check digit of a RUT: `'0'`–`'9'` or `'K'`. */
export type RutDv = '0' | '1' | '2' | '3' | '4' | '5' | '6' | '7' | '8' | '9' | 'K';

/** A parsed RUT: body without leading zeros and its check digit. */
export interface Rut {
  body: string;
  dv: RutDv;
}

/** Stable error codes returned by `parseRut`. */
export type RutError = 'EMPTY' | 'INVALID_CHARS' | 'TOO_SHORT' | 'TOO_LONG' | 'BAD_DV';

/** Longest accepted body, in digits (docs/PLAN.md §5.1). */
export const RUT_MAX_BODY_LENGTH = 9;

const rutErrorMessages: Readonly<Record<RutError, string>> = Object.freeze({
  EMPTY: 'The RUT is empty',
  INVALID_CHARS: 'The RUT may only contain digits, dots, spaces, a dash and a final K',
  TOO_SHORT: 'The RUT needs a non-zero body and a check digit',
  TOO_LONG: `The RUT body has more than ${RUT_MAX_BODY_LENGTH} digits`,
  BAD_DV: 'The check digit does not match the RUT body',
});

/** Spanish messages for `RutError` codes, for user interfaces. */
export const rutErrorMessagesEs: Readonly<Record<RutError, string>> = Object.freeze({
  EMPTY: 'El RUT está vacío',
  INVALID_CHARS: 'El RUT solo puede tener números, puntos, espacios, un guion y una K al final',
  TOO_SHORT: 'Al RUT le falta el número o el dígito verificador',
  TOO_LONG: `El número del RUT tiene más de ${RUT_MAX_BODY_LENGTH} dígitos`,
  BAD_DV: 'El dígito verificador no corresponde al RUT',
});

// Hyphen-minus, Unicode hyphens and dashes (U+2010–U+2015), minus sign, small and full-width hyphen-minus.
const SEPARATORS_RE = /[.\s\-‐-―−﹣－]/g;
const COMPACT_RE = /^[0-9]*[0-9K]$/;

/**
 * Removes dots, whitespace and dashes (including Unicode dashes), turns full-width
 * digits into ASCII, uppercases `k` and strips leading zeros. It does not validate.
 *
 * @throws {TypeError} if `input` is not a string (programmer error).
 * @example
 * cleanRut(' 0012.345.678-k '); // '12345678K'
 */
export function cleanRut(input: string): string {
  if (typeof input !== 'string') {
    throw new TypeError('cleanRut: expected a string');
  }
  return (
    input
      .normalize('NFKC')
      .replace(SEPARATORS_RE, '')
      .toUpperCase()
      // Keep the last character so "0-0" cleans to "0", not to an empty string.
      .replace(/^0+(?=.)/, '')
  );
}

/**
 * Check digit for a RUT body using módulo 11 (docs/PLAN.md §5.1).
 *
 * @throws {TypeError} if `body` is neither a string nor a number.
 * @throws {RangeError} if `body` is not a non-negative integer written with digits only.
 * @example
 * computeDv('12345678'); // '5'
 * computeDv(6); // 'K'
 */
export function computeDv(body: string | number): RutDv {
  let digits: string;
  if (typeof body === 'number') {
    if (!Number.isSafeInteger(body) || body < 0) {
      throw new RangeError('computeDv: body must be a non-negative integer');
    }
    digits = String(body);
  } else if (typeof body === 'string') {
    if (!/^[0-9]+$/.test(body)) {
      throw new RangeError('computeDv: body must contain digits only');
    }
    digits = body;
  } else {
    throw new TypeError('computeDv: expected a string or a number');
  }
  let sum = 0;
  let weight = 2;
  for (let i = digits.length - 1; i >= 0; i--) {
    sum += Number(digits[i]) * weight;
    weight = weight === 7 ? 2 : weight + 1;
  }
  const dv = 11 - (sum % 11);
  if (dv === 11) return '0';
  if (dv === 10) return 'K';
  return String(dv) as RutDv;
}

function fail(code: RutError): Result<Rut, RutError> {
  return err(code, rutErrorMessages[code]);
}

/**
 * Parses and validates a RUT. Never throws: `null`, `undefined` and other
 * non-string values come back as errors.
 *
 * Separators are not checked for position (`'1234567-85'` is read as `12345678-5`).
 *
 * @example
 * parseRut('12.345.678-5'); // { ok: true, value: { body: '12345678', dv: '5' } }
 * parseRut('12.345.678-9'); // { ok: false, error: 'BAD_DV', message: '…' }
 */
export function parseRut(input: unknown): Result<Rut, RutError> {
  if (input === null || input === undefined) return fail('EMPTY');
  if (typeof input !== 'string') return fail('INVALID_CHARS');
  const compact = cleanRut(input);
  if (compact === '') return fail('EMPTY');
  if (!COMPACT_RE.test(compact)) return fail('INVALID_CHARS');
  if (compact.length < 2) return fail('TOO_SHORT');
  const body = compact.slice(0, -1);
  if (body.length > RUT_MAX_BODY_LENGTH) return fail('TOO_LONG');
  const dv = compact.slice(-1) as RutDv;
  if (computeDv(body) !== dv) return fail('BAD_DV');
  return ok({ body, dv });
}

/**
 * Whether the input is a valid RUT. Never throws.
 *
 * @example
 * isValidRut('12.345.678-5'); // true
 */
export function isValidRut(input: unknown): boolean {
  return parseRut(input).ok;
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Options for `formatRut`. */
export interface FormatRutOptions {
  /** Group the body with dots (`12.345.678`). Default `true`. */
  dots?: boolean;
  /** Put a dash before the check digit. Default `true`. */
  dash?: boolean;
}

/**
 * Formats a valid RUT, by default as `12.345.678-5`.
 * An invalid RUT is not formatted: you get `cleanRut(input)` back.
 *
 * @throws {TypeError} if `input` is not a string (programmer error).
 * @example
 * formatRut('123456785'); // '12.345.678-5'
 * formatRut('12.345.678-5', { dots: false }); // '12345678-5'
 */
export function formatRut(input: string, options: FormatRutOptions = {}): string {
  if (typeof input !== 'string') {
    throw new TypeError('formatRut: expected a string');
  }
  const parsed = parseRut(input);
  if (!parsed.ok) return cleanRut(input);
  const { dots = true, dash = true } = options;
  const body = dots ? groupThousands(parsed.value.body) : parsed.value.body;
  return body + (dash ? '-' : '') + parsed.value.dv;
}

/**
 * Formats partial input while the user types. Never throws and never validates
 * the check digit: keeps digits and a final `K`, drops leading zeros, stops at
 * 9 body digits plus the check digit, and puts the last character after a dash.
 *
 * @example
 * maskRutInput('1'); // '1'
 * maskRutInput('1234'); // '123-4'
 * maskRutInput('12345678k'); // '12.345.678-K'
 */
export function maskRutInput(partial: unknown): string {
  if (typeof partial !== 'string') return '';
  const kept = partial
    .normalize('NFKC')
    .toUpperCase()
    .replace(/[^0-9K]/g, '');
  // A K is only meaningful as the last character typed.
  const lastIsK = kept.endsWith('K');
  const digits = kept.replace(/K/g, '').replace(/^0+/, '');
  const compact = (lastIsK ? digits + 'K' : digits).slice(0, RUT_MAX_BODY_LENGTH + 1);
  if (compact.length <= 1) return compact;
  return groupThousands(compact.slice(0, -1)) + '-' + compact.slice(-1);
}

/** Options for `generateRut`. */
export interface GenerateRutOptions {
  /** Seed for the pseudo-random generator; the same seed gives the same RUT. Default `1`. */
  seed?: number;
  /** Smallest body. Default `1000000`. */
  min?: number;
  /** Largest body. Default `99999999`. */
  max?: number;
}

/** mulberry32: small, fast seeded PRNG returning a float in [0, 1). */
function mulberry32(seed: number): number {
  let t = (seed + 0x6d2b79f5) | 0;
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}

/**
 * Deterministic generator of **fictitious** RUTs for tests and demos, formatted
 * as `12.345.678-5`. A generated RUT is valid by módulo 11 but may belong to a
 * real person: never use it as real data.
 *
 * @throws {RangeError} if `seed`, `min` or `max` is not an integer, or the range is empty or outside 1–999.999.999.
 * @example
 * generateRut({ seed: 42 }); // always the same RUT for seed 42
 */
export function generateRut(options: GenerateRutOptions = {}): string {
  const { seed = 1, min = 1_000_000, max = 99_999_999 } = options;
  if (!Number.isSafeInteger(seed)) {
    throw new RangeError('generateRut: seed must be an integer');
  }
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max)) {
    throw new RangeError('generateRut: min and max must be integers');
  }
  if (min < 1 || max > 999_999_999 || min > max) {
    throw new RangeError('generateRut: need 1 <= min <= max <= 999999999');
  }
  const body = min + Math.floor(mulberry32(seed) * (max - min + 1));
  return `${groupThousands(String(body))}-${computeDv(body)}`;
}
