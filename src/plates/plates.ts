import { err, ok, type Result } from '../core/result';

/**
 * Kind of vehicle the plate belongs to. DS 53/1984 art. 2 gives one layout to
 * vehicles of four or more wheels, trailers and semi-trailers (`'vehicle'`) and
 * another to vehicles of two or three wheels (`'motorcycle'`).
 */
export type PlateType = 'vehicle' | 'motorcycle';

/**
 * Layout of letters (`L`) and digits (`N`):
 * - `'LL-NNNN'`: vehicles, older series (2 letters + 4 digits).
 * - `'LLLL-NN'`: vehicles, current series (DS 53 art. 2).
 * - `'LLLLL-N'`: vehicles, next series once the current one runs out (DS 114/2025).
 * - `'LL-NNN'`: motorcycles, older series (DS 53 art. 2).
 * - `'LLL-NN'`: motorcycles, current series (DS 53 art. 2 bis).
 * - `'LLLL-N'`: motorcycles, next series (DS 114/2025).
 */
export type PlateFormat = 'LL-NNNN' | 'LLLL-NN' | 'LLLLL-N' | 'LL-NNN' | 'LLL-NN' | 'LLLL-N';

/** A plate that `parsePlate` accepted. */
export interface Plate {
  /** Letters and digits without separators, such as `'BBBB12'`. */
  plate: string;
  /** The letters, such as `'BBBB'`. */
  letters: string;
  /** The digits, such as `'12'`. */
  digits: string;
  type: PlateType;
  format: PlateFormat;
}

/** Error codes of `parsePlate`. */
export type PlateError = 'EMPTY' | 'INVALID_CHARS' | 'INVALID_FORMAT' | 'INVALID_SERIES';

const messages: Readonly<Record<PlateError, string>> = Object.freeze({
  EMPTY: 'The plate is empty',
  INVALID_CHARS: 'A plate may only contain letters A to Z, digits, spaces, dots and dashes',
  INVALID_FORMAT:
    'A plate is letters followed by digits: 6 characters for a vehicle (LL-NNNN, LLLL-NN, LLLLL-N) or 5 for a motorcycle (LL-NNN, LLL-NN, LLLL-N)',
  INVALID_SERIES:
    'The current vehicle series uses only the consonants B C D F G H J K L P R S T V W X Y Z and the numbers 10 to 99',
});

/** Spanish messages for each `PlateError` code. */
export const plateErrorMessagesEs: Readonly<Record<PlateError, string>> = Object.freeze({
  EMPTY: 'La patente está vacía',
  INVALID_CHARS:
    'Una patente solo puede tener letras de la A a la Z, dígitos, espacios, puntos y guiones',
  INVALID_FORMAT:
    'Una patente son letras seguidas de dígitos: 6 caracteres para un vehículo (LL-NNNN, LLLL-NN, LLLLL-N) o 5 para una moto (LL-NNN, LLL-NN, LLLL-N)',
  INVALID_SERIES:
    'La serie actual de vehículos usa solo las consonantes B C D F G H J K L P R S T V W X Y Z y los números del 10 al 99',
});

/**
 * Letters of the current `LLLL-NN` series, as published by secondary sources
 * (see docs/SOURCES.md). DS 53/1984 does not list the letters.
 */
export const CURRENT_SERIES_LETTERS: readonly string[] = Object.freeze(
  'BCDFGHJKLPRSTVWXYZ'.split(''),
);

const CURRENT_LETTERS = new Set(CURRENT_SERIES_LETTERS);

// Letter count and digit count of each layout, keyed by `letters + digits`.
const FORMATS: ReadonlyMap<string, readonly [PlateFormat, PlateType]> = new Map([
  ['2-4', ['LL-NNNN', 'vehicle']],
  ['4-2', ['LLLL-NN', 'vehicle']],
  ['5-1', ['LLLLL-N', 'vehicle']],
  ['2-3', ['LL-NNN', 'motorcycle']],
  ['3-2', ['LLL-NN', 'motorcycle']],
  ['4-1', ['LLLL-N', 'motorcycle']],
]);

// Separators people type: whitespace, dots (also the middle dot of `AB·1234`),
// underscores and every dash.
const SEPARATORS = /[\s._\u00B7\u2022\u2219\u30FB\-\u2010-\u2015\u2212\uFE58\uFE63\uFF0D]/g;

const fail = (code: PlateError): Result<never, PlateError> => err(code, messages[code]);

/** Options of `parsePlate`. */
export interface ParsePlateOptions {
  /**
   * Also check that an `LLLL-NN` plate uses only the letters in
   * `CURRENT_SERIES_LETTERS` and a number from 10 to 99. Default `false`.
   */
  strict?: boolean;
}

/**
 * Parses a Chilean plate written in any common way: `'BBBB12'`, `'BB·BB·12'`,
 * `'bbbb-12'`, `'AB 1234'`, `'BBB.10'`. The layout tells a vehicle (6 characters)
 * from a motorcycle (5 characters). There is no check digit on the plate itself.
 *
 * @example
 * parsePlate('bb·bb·12');
 * // { ok: true, value: { plate: 'BBBB12', letters: 'BBBB', digits: '12', type: 'vehicle', format: 'LLLL-NN' } }
 * parsePlate('BBB-10').value.type; // 'motorcycle'
 */
export function parsePlate(
  input: unknown,
  options: ParsePlateOptions = {},
): Result<Plate, PlateError> {
  if (typeof input !== 'string') return fail('INVALID_CHARS');
  const plate = input.normalize('NFKC').replace(SEPARATORS, '').toUpperCase();
  if (plate === '') return fail('EMPTY');
  if (!/^[A-Z0-9]+$/.test(plate)) return fail('INVALID_CHARS');
  const match = /^([A-Z]+)(\d+)$/.exec(plate);
  if (!match) return fail('INVALID_FORMAT');
  const letters = match[1] as string;
  const digits = match[2] as string;
  const layout = FORMATS.get(`${letters.length}-${digits.length}`);
  if (!layout) return fail('INVALID_FORMAT');
  const [format, type] = layout;
  if (options.strict === true && format === 'LLLL-NN') {
    const lettersOk = [...letters].every((l) => CURRENT_LETTERS.has(l));
    if (!lettersOk || digits.startsWith('0')) return fail('INVALID_SERIES');
  }
  return ok({ plate, letters, digits, type, format });
}

/**
 * Returns `true` when `parsePlate` accepts the input.
 *
 * @example
 * isValidPlate('BBBB-12'); // true
 * isValidPlate('ABC123'); // false
 */
export function isValidPlate(input: unknown, options: ParsePlateOptions = {}): boolean {
  return parsePlate(input, options).ok;
}

/**
 * Returns the plate without separators, in capitals, such as `'BBBB12'`.
 *
 * @example
 * normalizePlate('bb·bb·12'); // { ok: true, value: 'BBBB12' }
 */
export function normalizePlate(
  input: unknown,
  options: ParsePlateOptions = {},
): Result<string, PlateError> {
  const parsed = parsePlate(input, options);
  return parsed.ok ? ok(parsed.value.plate) : parsed;
}

/** Options of `formatPlate`. */
export interface FormatPlateOptions extends ParsePlateOptions {
  /** `'dash'` (default) `'BBBB-12'`, `'dot'` `'BBBB·12'`, `'compact'` `'BBBB12'`. */
  style?: 'dash' | 'dot' | 'compact';
}

/**
 * Writes a plate with the letters and the digits apart: `'BBBB-12'` by default.
 *
 * @example
 * formatPlate('bbbb12'); // { ok: true, value: 'BBBB-12' }
 * formatPlate('ab1234', { style: 'dot' }); // { ok: true, value: 'AB·1234' }
 */
export function formatPlate(
  input: unknown,
  options: FormatPlateOptions = {},
): Result<string, PlateError> {
  const parsed = parsePlate(input, options);
  if (!parsed.ok) return parsed;
  const { letters, digits } = parsed.value;
  const style = options.style ?? 'dash';
  if (style === 'compact') return ok(`${letters}${digits}`);
  return ok(`${letters}${style === 'dot' ? '\u00B7' : '-'}${digits}`);
}

/**
 * Says whether a plate belongs to a vehicle of four or more wheels or a trailer
 * (`'vehicle'`) or to a motorcycle (`'motorcycle'`), or `undefined` when it is not
 * a valid plate.
 *
 * @example
 * plateType('BBBB12'); // 'vehicle'
 * plateType('BBB10'); // 'motorcycle'
 */
export function plateType(input: unknown): PlateType | undefined {
  const parsed = parsePlate(input);
  return parsed.ok ? parsed.value.type : undefined;
}
