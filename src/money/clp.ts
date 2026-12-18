import { err, ok, type Result } from '../core/index';

/** Stable error codes returned by `parseCLP`. */
export type MoneyError = 'EMPTY' | 'INVALID_FORMAT' | 'AMBIGUOUS' | 'OUT_OF_RANGE';

const moneyErrorMessages: Readonly<Record<MoneyError, string>> = Object.freeze({
  EMPTY: 'The amount is empty',
  INVALID_FORMAT: 'Expected an amount like "$1.234.567" or "1.234.567,50"',
  AMBIGUOUS:
    'A comma followed by exactly three digits could be a thousands separator; write "1.234" or "1,2340"',
  OUT_OF_RANGE: 'The amount is larger than the largest safe integer',
});

/** Spanish messages for `MoneyError` codes, for user interfaces. */
export const moneyErrorMessagesEs: Readonly<Record<MoneyError, string>> = Object.freeze({
  EMPTY: 'El monto está vacío',
  INVALID_FORMAT: 'Se esperaba un monto como "$1.234.567" o "1.234.567,50"',
  AMBIGUOUS:
    'Una coma seguida de tres dígitos puede ser separador de miles; escribe "1.234" o "1,2340"',
  OUT_OF_RANGE: 'El monto es demasiado grande',
});

/** Largest number of decimals `formatCLP` accepts. */
export const MAX_CLP_DECIMALS = 4;

/**
 * Rounds half away from zero (2.5 → 3, −2.5 → −3) after removing binary noise,
 * so `1.005` rounds to `1.01` and `50 × 0.19` (9.500000000000002) to `10`.
 * Internal: not exported from the package.
 */
export function roundHalfAwayFromZero(value: number, decimals = 0): number {
  // Integers are already exact (and toPrecision would lose digits above 1e15).
  if (Number.isInteger(value)) return value;
  // From 1e15 up, a double has no binary noise to remove below the peso, and
  // toPrecision(15) would change the whole-peso digits (1234567890123456.5).
  const snapped = Math.abs(value) < 1e15 ? Number(value.toPrecision(15)) : value;
  // Below this, String() switches to exponent notation and the result rounds to 0 anyway.
  if (Math.abs(snapped) < 1e-6) return 0;
  const scaled = Number(`${Math.abs(snapped)}e${decimals}`);
  const rounded = Number(`${Math.floor(scaled + 0.5)}e-${decimals}`);
  return snapped < 0 && rounded !== 0 ? -rounded : rounded;
}

function groupThousands(digits: string): string {
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
}

/** Options for `formatCLP`. */
export interface FormatClpOptions {
  /** Put `$` in front. Default `true`. */
  symbol?: boolean;
  /** Decimals to show (0–4), rounded half away from zero. Default `0`. */
  decimals?: number;
}

/**
 * Formats Chilean pesos: dots for thousands, comma for decimals, `-$` for
 * negatives. Grouping is done by hand, so it does not depend on the runtime's
 * locale data.
 *
 * @throws {TypeError} if `amount` is not a number.
 * @throws {RangeError} if `amount` is not finite or larger than the largest safe integer, or `decimals` is not an integer from 0 to 4.
 * @example
 * formatCLP(1234567); // '$1.234.567'
 * formatCLP(-1234); // '-$1.234'
 * formatCLP(1234.5, { decimals: 2, symbol: false }); // '1.234,50'
 */
export function formatCLP(amount: number, options: FormatClpOptions = {}): string {
  if (typeof amount !== 'number') {
    throw new TypeError('formatCLP: expected a number');
  }
  if (!Number.isFinite(amount) || Math.abs(amount) > Number.MAX_SAFE_INTEGER) {
    throw new RangeError('formatCLP: amount must be a finite number within the safe range');
  }
  const { symbol = true, decimals = 0 } = options;
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > MAX_CLP_DECIMALS) {
    throw new RangeError(`formatCLP: decimals must be an integer from 0 to ${MAX_CLP_DECIMALS}`);
  }
  const rounded = roundHalfAwayFromZero(amount, decimals);
  const [intPart = '0', fracPart = ''] = Math.abs(rounded).toFixed(decimals).split('.');
  const body = groupThousands(intPart) + (decimals > 0 ? ',' + fracPart : '');
  return (rounded < 0 ? '-' : '') + (symbol ? '$' : '') + body;
}

const AMOUNT_RE = /^(\d{1,3}(?:\.\d{3})+|\d+)(?:,(\d+))?$/;

function fail(code: MoneyError): Result<number, MoneyError> {
  return err(code, moneyErrorMessages[code]);
}

/**
 * Parses an amount written the Chilean way. Never throws.
 * Accepts `"$ 1.234.567"`, `"1234567"`, `"1.234.567,50"`, `"-$1.234"` and `"$-1.234"`.
 * Rejects `"1,234"` (`AMBIGUOUS`: it reads as one thousand in English) and dots
 * that are not thousands separators such as `"1.5"` (`INVALID_FORMAT`).
 *
 * @example
 * parseCLP('$ 1.234.567'); // { ok: true, value: 1234567 }
 * parseCLP('1.234.567,50'); // { ok: true, value: 1234567.5 }
 * parseCLP('1,234'); // { ok: false, error: 'AMBIGUOUS', message: '…' }
 */
export function parseCLP(input: unknown): Result<number, MoneyError> {
  if (input === null || input === undefined) return fail('EMPTY');
  if (typeof input !== 'string') return fail('INVALID_FORMAT');
  let s = input
    .normalize('NFKC')
    .replace(/\s+/g, '')
    .replace(/\u2212/g, '-');
  if (s === '') return fail('EMPTY');
  // Always matches: every part is optional.
  const sign = /^(-?)(\$?)(-?)/.exec(s) as RegExpExecArray;
  const [prefix = '', before = '', , after = ''] = sign;
  if (before && after) return fail('INVALID_FORMAT');
  const negative = before === '-' || after === '-';
  s = s.slice(prefix.length);
  if (s === '') return fail('INVALID_FORMAT'); // only a sign or a $ was given
  const m = AMOUNT_RE.exec(s);
  if (!m) return fail('INVALID_FORMAT');
  const [, intPart = '', fracPart] = m;
  if (fracPart !== undefined && fracPart.length === 3 && !intPart.includes('.')) {
    return fail('AMBIGUOUS');
  }
  const value = Number(intPart.replace(/\./g, '') + (fracPart ? '.' + fracPart : ''));
  if (value > Number.MAX_SAFE_INTEGER) return fail('OUT_OF_RANGE');
  return ok(negative && value !== 0 ? -value : value);
}
