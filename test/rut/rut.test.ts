import { describe, expect, it } from 'vitest';
import * as root from '../../src/index';
import {
  RUT_MAX_BODY_LENGTH,
  cleanRut,
  computeDv,
  formatRut,
  generateRut,
  isValidRut,
  maskRutInput,
  parseRut,
  rutErrorMessagesEs,
  type RutError,
} from '../../src/rut/index';

// Bodies and check digits below were computed by hand with módulo 11 (docs/PLAN.md §5.1)
// and are arithmetic examples, not RUTs of real people.

describe('cleanRut', () => {
  it.each([
    ['12.345.678-5', '123456785'],
    [' 12 345 678 - 5 ', '123456785'],
    ['12.345.678-k', '12345678K'],
    ['0012345678-5', '123456785'],
    ['0-0', '0'],
    ['00', '0'],
    ['', ''],
    ['12.345.678–5', '123456785'], // en dash
    ['12.345.678—5', '123456785'], // em dash
    ['12.345.678‐5', '123456785'], // Unicode hyphen
    ['12.345.678−5', '123456785'], // minus sign
    ['１２．３４５．６７８－５', '123456785'], // full-width digits, dots and hyphen
    ['12 345\t678-5', '123456785'], // no-break space and tab
    ['12a45678-5', '12A456785'], // does not validate
  ])('%j → %j', (input, expected) => {
    expect(cleanRut(input)).toBe(expected);
  });

  it('throws TypeError on non-string input', () => {
    expect(() => cleanRut(12345678 as unknown as string)).toThrow(TypeError);
    expect(() => cleanRut(null as unknown as string)).toThrow(TypeError);
  });
});

describe('computeDv', () => {
  it.each([
    ['12345678', '5'],
    ['1', '9'],
    ['5', '1'],
    ['6', 'K'],
    ['11', '6'],
    ['0', '0'],
    ['1000013', '0'],
    ['1000005', 'K'],
    ['99999999', '9'],
    ['999999999', '6'],
    ['0012345678', '5'], // leading zeros do not change the sum
  ])('body %s → %s', (body, dv) => {
    expect(computeDv(body)).toBe(dv);
  });

  it('accepts numbers', () => {
    expect(computeDv(12345678)).toBe('5');
    expect(computeDv(6)).toBe('K');
    expect(computeDv(0)).toBe('0');
  });

  it.each(['', '12.345.678', '1234567K', ' 1', '-1'])('rejects string body %j', (body) => {
    expect(() => computeDv(body)).toThrow(RangeError);
  });

  it.each([-1, 1.5, Number.NaN, Number.POSITIVE_INFINITY, 2 ** 53])(
    'rejects number body %s',
    (body) => {
      expect(() => computeDv(body)).toThrow(RangeError);
    },
  );

  it('rejects other types', () => {
    expect(() => computeDv(null as unknown as string)).toThrow(TypeError);
    expect(() => computeDv({} as unknown as string)).toThrow(TypeError);
  });
});

describe('parseRut', () => {
  it.each([
    ['12.345.678-5', '12345678', '5'],
    ['123456785', '12345678', '5'],
    ['12345678-5', '12345678', '5'],
    ['0012345678-5', '12345678', '5'],
    ['1.000.005-k', '1000005', 'K'],
    ['1.000.005-K', '1000005', 'K'],
    ['1.000.013-0', '1000013', '0'],
    ['6-K', '6', 'K'],
    ['1-9', '1', '9'],
    ['12.345.678–5', '12345678', '5'],
    ['12.345.678—5', '12345678', '5'],
    ['１２３４５６７８－５', '12345678', '5'],
    [' 12 . 345 . 678 - 5 ', '12345678', '5'],
    ['1234567-85', '12345678', '5'], // dash position is not checked
    ['999.999.999-6', '999999999', '6'],
  ])('%j is valid', (input, body, dv) => {
    expect(parseRut(input)).toEqual({ ok: true, value: { body, dv } });
  });

  it.each<[unknown, RutError]>([
    ['', 'EMPTY'],
    ['   ', 'EMPTY'],
    ['.-', 'EMPTY'],
    [null, 'EMPTY'],
    [undefined, 'EMPTY'],
    [12345678, 'INVALID_CHARS'],
    [{}, 'INVALID_CHARS'],
    ['12.345.67A-5', 'INVALID_CHARS'],
    ['12K45678-5', 'INVALID_CHARS'],
    ['12345678-KK', 'INVALID_CHARS'],
    ['12,345,678-5', 'INVALID_CHARS'],
    ['12.345.678/5', 'INVALID_CHARS'],
    ['0-0', 'TOO_SHORT'],
    ['000-0', 'TOO_SHORT'],
    ['5', 'TOO_SHORT'],
    ['K', 'TOO_SHORT'],
    ['-5', 'TOO_SHORT'],
    ['1.000.000.000-K', 'TOO_LONG'],
    ['1234567890-1', 'TOO_LONG'],
    ['12.345.678-9', 'BAD_DV'],
    ['12.345.678-K', 'BAD_DV'],
    ['1.000.005-0', 'BAD_DV'],
  ])('%j → %s', (input, error) => {
    const r = parseRut(input);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toBe(error);
      expect(r.message.length).toBeGreaterThan(0);
    }
  });

  it('accepts the longest body and rejects one digit more', () => {
    const longest = '1'.repeat(RUT_MAX_BODY_LENGTH);
    expect(parseRut(longest + computeDv(longest)).ok).toBe(true);
    const tooLong = '1'.repeat(RUT_MAX_BODY_LENGTH + 1);
    expect(parseRut(tooLong + computeDv(tooLong))).toMatchObject({ ok: false, error: 'TOO_LONG' });
  });
});

describe('isValidRut', () => {
  it('mirrors parseRut', () => {
    expect(isValidRut('12.345.678-5')).toBe(true);
    expect(isValidRut('12.345.678-4')).toBe(false);
    expect(isValidRut(null)).toBe(false);
    expect(isValidRut(undefined)).toBe(false);
    expect(isValidRut(123456785)).toBe(false);
  });
});

describe('formatRut', () => {
  it.each([
    ['123456785', {}, '12.345.678-5'],
    ['12345678-5', undefined, '12.345.678-5'],
    ['0012.345.678-5', {}, '12.345.678-5'],
    ['1000005k', {}, '1.000.005-K'],
    ['6k', {}, '6-K'],
    ['1-9', {}, '1-9'],
    ['999999999-6', {}, '999.999.999-6'],
    ['12.345.678-5', { dots: false }, '12345678-5'],
    ['12.345.678-5', { dash: false }, '12.345.6785'],
    ['12.345.678-5', { dots: false, dash: false }, '123456785'],
  ])('%j with %j → %j', (input, options, expected) => {
    expect(formatRut(input, options)).toBe(expected);
  });

  it('returns the cleaned input when the RUT is invalid', () => {
    expect(formatRut('12.345.678-9')).toBe('123456789');
    expect(formatRut('12.345.67a-5')).toBe('1234567A5');
    expect(formatRut('')).toBe('');
    expect(formatRut('0-0')).toBe('0');
  });

  it('throws TypeError on non-string input', () => {
    expect(() => formatRut(123456785 as unknown as string)).toThrow(TypeError);
    expect(() => formatRut(undefined as unknown as string)).toThrow(TypeError);
  });
});

describe('maskRutInput', () => {
  it.each([
    ['', ''],
    ['1', '1'],
    ['12', '1-2'],
    ['123', '12-3'],
    ['1234', '123-4'],
    ['12345', '1.234-5'],
    ['123456785', '12.345.678-5'],
    ['12.345.678-5', '12.345.678-5'],
    ['12345678k', '12.345.678-K'],
    ['1k2', '1-2'], // a K in the middle is dropped
    ['k', 'K'],
    ['0', ''],
    ['0012', '1-2'],
    ['abc', ''],
    ['１２３', '12-3'],
    ['12345678901234', '123.456.789-0'], // stops at 9 body digits + check digit
  ])('%j → %j', (input, expected) => {
    expect(maskRutInput(input)).toBe(expected);
  });

  it.each([null, undefined, 42, {}, []])('never throws on %j', (input) => {
    expect(maskRutInput(input)).toBe('');
  });
});

describe('generateRut', () => {
  it('is deterministic for a seed', () => {
    expect(generateRut({ seed: 42 })).toBe(generateRut({ seed: 42 }));
    expect(generateRut()).toBe(generateRut({ seed: 1 }));
  });

  it('changes with the seed', () => {
    const many = new Set(Array.from({ length: 50 }, (_, seed) => generateRut({ seed })));
    expect(many.size).toBeGreaterThan(45);
  });

  it('formats with dots and dash and stays in range', () => {
    for (let seed = 0; seed < 200; seed++) {
      const rut = generateRut({ seed, min: 5_000_000, max: 5_000_100 });
      expect(rut).toMatch(/^5\.000\.\d{3}-[0-9K]$/);
      const parsed = parseRut(rut);
      expect(parsed.ok).toBe(true);
      const body = parsed.ok ? Number(parsed.value.body) : Number.NaN;
      expect(body).toBeGreaterThanOrEqual(5_000_000);
      expect(body).toBeLessThanOrEqual(5_000_100);
    }
  });

  it('can return a single fixed value', () => {
    expect(generateRut({ min: 6, max: 6 })).toBe('6-K');
  });

  it.each([
    { seed: 1.5 },
    { seed: Number.NaN },
    { min: 0 },
    { max: 1_000_000_000 },
    { min: 10, max: 9 },
    { min: 1.5 },
    { max: Number.POSITIVE_INFINITY },
  ])('rejects %j', (options) => {
    expect(() => generateRut(options)).toThrow(RangeError);
  });
});

describe('Spanish messages', () => {
  it('has a message for every error code', () => {
    const codes: RutError[] = ['EMPTY', 'INVALID_CHARS', 'TOO_SHORT', 'TOO_LONG', 'BAD_DV'];
    expect(Object.keys(rutErrorMessagesEs).sort()).toEqual([...codes].sort());
    for (const code of codes) expect(rutErrorMessagesEs[code].length).toBeGreaterThan(0);
    expect(Object.isFrozen(rutErrorMessagesEs)).toBe(true);
  });
});

describe('root exports of rut', () => {
  it.each([
    'cleanRut',
    'computeDv',
    'parseRut',
    'isValidRut',
    'formatRut',
    'maskRutInput',
    'generateRut',
  ])('exports %s', (name) => {
    expect(typeof (root as Record<string, unknown>)[name]).toBe('function');
  });
});
