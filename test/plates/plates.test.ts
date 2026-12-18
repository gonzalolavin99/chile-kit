import { describe, expect, it } from 'vitest';
import * as root from '../../src/index';
import {
  CURRENT_SERIES_LETTERS,
  formatPlate,
  isValidPlate,
  normalizePlate,
  parsePlate,
  plateErrorMessagesEs,
  plateType,
  type PlateError,
} from '../../src/plates/index';

const errorOf = (input: unknown, strict = false): PlateError | undefined => {
  const r = parsePlate(input, { strict });
  return r.ok ? undefined : r.error;
};

describe('parsePlate: layouts', () => {
  it.each([
    ['AB1234', 'AB', '1234', 'vehicle', 'LL-NNNN'],
    ['BBBB12', 'BBBB', '12', 'vehicle', 'LLLL-NN'],
    ['BBBBB0', 'BBBBB', '0', 'vehicle', 'LLLLL-N'],
    ['AB123', 'AB', '123', 'motorcycle', 'LL-NNN'],
    ['BBB10', 'BBB', '10', 'motorcycle', 'LLL-NN'],
    ['BBBB0', 'BBBB', '0', 'motorcycle', 'LLLL-N'],
  ])('%s is %s + %s, a %s plate in %s', (input, letters, digits, type, format) => {
    expect(parsePlate(input)).toEqual({
      ok: true,
      value: { plate: input, letters, digits, type, format },
    });
  });

  it.each([
    'bb·bb·12',
    'BB.BB.12',
    'BB-BB-12',
    'BBBB - 12',
    ' bbbb12 ',
    'BBBB‐12',
    'BBBB–12',
    'BBBB—12',
    'BBBB_12',
    'ＢＢＢＢ１２',
    'BB•BB•12',
    'BBBB\t12',
  ])('accepts the separators and widths in %j', (input) => {
    expect(normalizePlate(input)).toEqual({ ok: true, value: 'BBBB12' });
  });

  it('accepts the old form with a middle dot', () => {
    expect(normalizePlate('ab·1234')).toEqual({ ok: true, value: 'AB1234' });
  });
});

describe('parsePlate: errors', () => {
  it.each([
    ['', 'EMPTY'],
    ['  - · ', 'EMPTY'],
    [undefined, 'INVALID_CHARS'],
    [123456, 'INVALID_CHARS'],
    [null, 'INVALID_CHARS'],
    ['ÑAÑA12', 'INVALID_CHARS'],
    ['BBBB/12', 'INVALID_CHARS'],
    ['BBBB*12', 'INVALID_CHARS'],
    ['ÁBBB12', 'INVALID_CHARS'],
    ['12BBBB', 'INVALID_FORMAT'],
    ['BB12BB', 'INVALID_FORMAT'],
    ['BBBBBB', 'INVALID_FORMAT'],
    ['123456', 'INVALID_FORMAT'],
    ['ABC123', 'INVALID_FORMAT'],
    ['A12345', 'INVALID_FORMAT'],
    ['BBBBBB1', 'INVALID_FORMAT'],
    ['B1', 'INVALID_FORMAT'],
    ['AB12345', 'INVALID_FORMAT'],
    ['BBBBB12', 'INVALID_FORMAT'],
  ])('%j fails with %s', (input, code) => {
    expect(errorOf(input)).toBe(code);
  });

  it('returns English messages and has a Spanish message for every code', () => {
    const r = parsePlate('ABC123');
    expect(r.ok).toBe(false);
    if (!r.ok) expect(r.message).toMatch(/letters followed by digits/);
    const codes: PlateError[] = ['EMPTY', 'INVALID_CHARS', 'INVALID_FORMAT', 'INVALID_SERIES'];
    for (const code of codes) expect(plateErrorMessagesEs[code]).toBeTypeOf('string');
    expect(Object.keys(plateErrorMessagesEs).sort()).toEqual([...codes].sort());
    expect(Object.isFrozen(plateErrorMessagesEs)).toBe(true);
  });
});

describe('parsePlate: strict', () => {
  it('lists 18 consonants without M, N, Ñ, Q or vowels', () => {
    expect(CURRENT_SERIES_LETTERS).toHaveLength(18);
    expect(CURRENT_SERIES_LETTERS.join('')).toBe('BCDFGHJKLPRSTVWXYZ');
    for (const l of ['A', 'E', 'I', 'O', 'U', 'M', 'N', 'Q']) {
      expect(CURRENT_SERIES_LETTERS).not.toContain(l);
    }
    expect(Object.isFrozen(CURRENT_SERIES_LETTERS)).toBe(true);
  });

  it('accepts current-series plates', () => {
    expect(errorOf('BBBB10', true)).toBeUndefined();
    expect(errorOf('ZZZZ99', true)).toBeUndefined();
    expect(errorOf('KLPR55', true)).toBeUndefined();
  });

  it.each(['ABCD12', 'BBBM12', 'BBBN12', 'QBBB12', 'BBBB05', 'BBBB00'])(
    'rejects %s in the current series',
    (input) => {
      expect(errorOf(input, true)).toBe('INVALID_SERIES');
      expect(errorOf(input)).toBeUndefined();
    },
  );

  it('does not apply to the other layouts', () => {
    for (const input of ['AE1234', 'AEIOU1', 'AE123', 'AEI10', 'AEIO1']) {
      expect(errorOf(input, true)).toBeUndefined();
    }
  });

  it('is passed through by the other functions', () => {
    expect(isValidPlate('ABCD12')).toBe(true);
    expect(isValidPlate('ABCD12', { strict: true })).toBe(false);
    expect(normalizePlate('BBBB05', { strict: true }).ok).toBe(false);
    expect(formatPlate('BBBB05', { strict: true }).ok).toBe(false);
  });
});

describe('formatPlate', () => {
  it.each([
    ['bbbb12', undefined, 'BBBB-12'],
    ['bbbb12', 'dash', 'BBBB-12'],
    ['bb·bb·12', 'dot', 'BBBB·12'],
    ['BB-BB-12', 'compact', 'BBBB12'],
    ['ab1234', 'dot', 'AB·1234'],
    ['bbbbb0', 'dash', 'BBBBB-0'],
    ['bbb10', 'dash', 'BBB-10'],
  ] as const)('%s with %s is %s', (input, style, expected) => {
    expect(formatPlate(input, style ? { style } : {})).toEqual({ ok: true, value: expected });
  });

  it('passes errors through', () => {
    expect(formatPlate('ABC123')).toMatchObject({ ok: false, error: 'INVALID_FORMAT' });
  });
});

describe('isValidPlate, normalizePlate and plateType', () => {
  it('agree with parsePlate', () => {
    expect(isValidPlate('BBBB-12')).toBe(true);
    expect(isValidPlate('ABC123')).toBe(false);
    expect(isValidPlate(undefined)).toBe(false);
    expect(normalizePlate('ABC123')).toMatchObject({ ok: false, error: 'INVALID_FORMAT' });
    expect(plateType('BBBB12')).toBe('vehicle');
    expect(plateType('AB1234')).toBe('vehicle');
    expect(plateType('BBBBB0')).toBe('vehicle');
    expect(plateType('BBB10')).toBe('motorcycle');
    expect(plateType('AB123')).toBe('motorcycle');
    expect(plateType('BBBB0')).toBe('motorcycle');
    expect(plateType('ABC123')).toBeUndefined();
    expect(plateType(42)).toBeUndefined();
  });

  it('are re-exported from the package root', () => {
    expect(root.parsePlate).toBe(parsePlate);
    expect(root.formatPlate).toBe(formatPlate);
    expect(root.plateType).toBe(plateType);
    expect(root.CURRENT_SERIES_LETTERS).toBe(CURRENT_SERIES_LETTERS);
  });
});
