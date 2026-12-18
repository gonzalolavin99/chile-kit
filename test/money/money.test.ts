import { describe, expect, it } from 'vitest';
import * as root from '../../src/index';
import { roundHalfAwayFromZero } from '../../src/money/clp';
import {
  IVA_RATE,
  MAX_CLP_DECIMALS,
  formatCLP,
  iva,
  ivaFromGross,
  moneyErrorMessagesEs,
  parseCLP,
  type MoneyError,
} from '../../src/money/index';

describe('roundHalfAwayFromZero', () => {
  it.each([
    [0.5, 0, 1],
    [1.5, 0, 2],
    [2.5, 0, 3],
    [-0.5, 0, -1],
    [-2.5, 0, -3],
    [2.4999, 0, 2],
    [-0.4, 0, 0],
    [1.005, 2, 1.01],
    [1.0049, 2, 1],
    [50 * 0.19, 0, 10], // 9.500000000000002
    [150 * 0.19, 0, 29], // 28.5
    [1e-7, 2, 0],
    [-1e-7, 0, 0],
    [Number.MAX_SAFE_INTEGER, 0, Number.MAX_SAFE_INTEGER],
    [12.3456, 3, 12.346],
    // From 1e15 up the whole-peso digits must survive (found by the property suite).
    [1234567890123456.5, 0, 1234567890123457],
    [-1234567890123456.5, 0, -1234567890123457],
    [4000459369271990.5, 2, 4000459369271990.5],
  ])('%s to %s decimals → %s', (value, decimals, expected) => {
    expect(roundHalfAwayFromZero(value, decimals)).toBe(expected);
  });

  it('never returns negative zero', () => {
    expect(Object.is(roundHalfAwayFromZero(-0.2), 0)).toBe(true);
  });
});

describe('formatCLP', () => {
  it.each<[number, Parameters<typeof formatCLP>[1], string]>([
    [0, {}, '$0'],
    [5, {}, '$5'],
    [999, {}, '$999'],
    [1000, {}, '$1.000'],
    [1234567, {}, '$1.234.567'],
    [-1234, {}, '-$1.234'],
    [-0, {}, '$0'],
    [-0.4, {}, '$0'],
    [1234.5, {}, '$1.235'],
    [0.5, {}, '$1'],
    [-0.5, {}, '-$1'],
    [1234567, { symbol: false }, '1.234.567'],
    [-1234, { symbol: false }, '-1.234'],
    [1234.5, { decimals: 2 }, '$1.234,50'],
    [1.005, { decimals: 2 }, '$1,01'],
    [-1234.567, { decimals: 1, symbol: false }, '-1.234,6'],
    [0.12345, { decimals: 4 }, '$0,1235'],
    [Number.MAX_SAFE_INTEGER, {}, '$9.007.199.254.740.991'],
  ])('%s with %j → %s', (amount, options, expected) => {
    expect(formatCLP(amount, options)).toBe(expected);
  });

  it('defaults options', () => {
    expect(formatCLP(1000)).toBe('$1.000');
  });

  it('throws on bad input', () => {
    expect(() => formatCLP('1000' as unknown as number)).toThrow(TypeError);
    expect(() => formatCLP(Number.NaN)).toThrow(RangeError);
    expect(() => formatCLP(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => formatCLP(2 ** 53)).toThrow(RangeError);
    expect(() => formatCLP(1, { decimals: -1 })).toThrow(RangeError);
    expect(() => formatCLP(1, { decimals: MAX_CLP_DECIMALS + 1 })).toThrow(RangeError);
    expect(() => formatCLP(1, { decimals: 1.5 })).toThrow(RangeError);
  });

  // Compare with Intl only where the runtime ships Chilean locale data. Intl writes
  // negatives as "$-1.234", so the comparison covers non-negative amounts.
  const intl = new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' });
  const hasChileanLocale = intl.format(1234567) === '$1.234.567';
  it.runIf(hasChileanLocale)('matches Intl es-CL for non-negative amounts', () => {
    const amounts = [0, 1, 12, 999, 1000, 1001, 99999, 100000, 1234567, 2 ** 40, 0.5, 2.5, 1234.5];
    for (let a = 0; a < 3_000_000; a += 7919) amounts.push(a);
    for (const amount of amounts) expect(formatCLP(amount)).toBe(intl.format(amount));
  });
});

describe('parseCLP', () => {
  it.each([
    ['$ 1.234.567', 1234567],
    ['$1.234.567', 1234567],
    ['1234567', 1234567],
    ['1.234.567,50', 1234567.5],
    ['1.234,567', 1234.567],
    ['1,5', 1.5],
    ['1234,50', 1234.5],
    ['0', 0],
    ['$0', 0],
    ['-0', 0],
    ['-$1.234', -1234],
    ['$-1.234', -1234],
    ['- $ 1.234', -1234],
    ['−1.234', -1234], // minus sign
    ['１.２３４', 1234], // full-width digits
    [' 1 234 567 ', 1234567], // spaces are ignored
    ['1.000', 1000],
    ['9.007.199.254.740.991', Number.MAX_SAFE_INTEGER],
  ])('%j → %s', (input, expected) => {
    expect(parseCLP(input)).toEqual({ ok: true, value: expected });
  });

  it.each<[unknown, MoneyError]>([
    ['', 'EMPTY'],
    ['   ', 'EMPTY'],
    [null, 'EMPTY'],
    [undefined, 'EMPTY'],
    [1234, 'INVALID_FORMAT'],
    ['$', 'INVALID_FORMAT'],
    ['-', 'INVALID_FORMAT'],
    ['-$-1', 'INVALID_FORMAT'],
    ['1,234', 'AMBIGUOUS'],
    ['1234,567', 'AMBIGUOUS'],
    ['1.5', 'INVALID_FORMAT'],
    ['1.23', 'INVALID_FORMAT'],
    ['1234.567', 'INVALID_FORMAT'],
    ['1.2345', 'INVALID_FORMAT'],
    ['1.234.56', 'INVALID_FORMAT'],
    ['1,234,567', 'INVALID_FORMAT'],
    ['1.234,', 'INVALID_FORMAT'],
    [',50', 'INVALID_FORMAT'],
    ['12a', 'INVALID_FORMAT'],
    ['US$100', 'INVALID_FORMAT'],
    ['$1.234 CLP', 'INVALID_FORMAT'],
    ['9.007.199.254.740.992', 'OUT_OF_RANGE'],
  ])('%j → %s', (input, error) => {
    const r = parseCLP(input);
    expect(r.ok).toBe(false);
    if (!r.ok) {
      expect(r.error).toBe(error);
      expect(r.message.length).toBeGreaterThan(0);
    }
  });

  it('reads back what formatCLP writes', () => {
    for (const amount of [0, 7, 1000, -1234, 1234567, -987654321, 2 ** 40]) {
      expect(parseCLP(formatCLP(amount))).toEqual({ ok: true, value: amount });
    }
    expect(parseCLP(formatCLP(1234.5, { decimals: 2 }))).toEqual({ ok: true, value: 1234.5 });
  });
});

describe('iva', () => {
  it('uses 19 % by default', () => {
    expect(IVA_RATE).toBe(0.19);
    expect(iva(1000)).toEqual({ net: 1000, iva: 190, gross: 1190 });
  });

  it.each([
    [50, 10, 60], // 9.5 → 10
    [150, 29, 179], // 28.5 → 29
    [250, 48, 298], // 47.5 → 48
    [10, 2, 12], // 1.9 → 2
    [2, 0, 2], // 0.38 → 0
    [0, 0, 0],
    [-50, -10, -60], // credit note: −9.5 → −10
    [100.4, 19, 119], // the net is rounded to whole pesos first
  ])('net %s → iva %s, gross %s', (net, tax, gross) => {
    expect(iva(net)).toEqual({ net: Math.round(net), iva: tax, gross });
  });

  it('takes another rate', () => {
    expect(iva(1000, { rate: 0 })).toEqual({ net: 1000, iva: 0, gross: 1000 });
    expect(iva(1000, { rate: 0.1 })).toEqual({ net: 1000, iva: 100, gross: 1100 });
    // A rate that String() writes with an exponent is read exactly too.
    expect(iva(15_000_000, { rate: 1e-7 })).toEqual({ net: 15_000_000, iva: 2, gross: 15_000_002 });
    expect(iva(5_000_000, { rate: 1e-7 })).toEqual({ net: 5_000_000, iva: 1, gross: 5_000_001 });
  });

  it('is exact for the largest amounts (found by the property suite)', () => {
    expect(iva(4000459369271993)).toEqual({
      net: 4000459369271993,
      iva: 760087280161679, // 4000459369271993 × 0.19 = 760087280161678.67
      gross: 4760546649433672,
    });
    expect(iva(-4000459369271993).iva).toBe(-760087280161679);
  });

  it('throws when the gross would not be a safe integer', () => {
    expect(() => iva(Number.MAX_SAFE_INTEGER)).toThrow(RangeError);
    expect(() => iva(-Number.MAX_SAFE_INTEGER)).toThrow(RangeError);
    expect(iva(Number.MAX_SAFE_INTEGER, { rate: 0 }).gross).toBe(Number.MAX_SAFE_INTEGER);
  });

  it('throws on bad input', () => {
    expect(() => iva('1000' as unknown as number)).toThrow(TypeError);
    expect(() => iva(Number.NaN)).toThrow(RangeError);
    expect(() => iva(2 ** 53)).toThrow(RangeError);
    expect(() => iva(1, { rate: 1 })).toThrow(RangeError);
    expect(() => iva(1, { rate: -0.1 })).toThrow(RangeError);
    expect(() => iva(1, { rate: Number.NaN })).toThrow(RangeError);
    expect(() => iva(1, { rate: '0.19' as unknown as number })).toThrow(RangeError);
  });
});

describe('ivaFromGross', () => {
  it.each([
    [1190, 1000, 190],
    [119, 100, 19],
    [60, 50, 10],
    [1, 1, 0], // 0.84 → 1
    [0, 0, 0],
    [-60, -50, -10],
  ])('gross %s → net %s, iva %s', (gross, net, tax) => {
    expect(ivaFromGross(gross)).toEqual({ net, iva: tax, gross });
  });

  it('inverts iva exactly for every whole-peso net', () => {
    for (let net = 0; net <= 200_000; net++) {
      expect(ivaFromGross(iva(net).gross).net).toBe(net);
    }
    for (let net = 1_000_000; net <= 1e12; net = net * 3 + 7) {
      expect(ivaFromGross(iva(net).gross).net).toBe(net);
    }
  });

  it('always splits the gross exactly', () => {
    for (let gross = 0; gross <= 50_000; gross++) {
      const r = ivaFromGross(gross, { rate: 0.19 });
      expect(r.net + r.iva).toBe(gross);
    }
  });

  it('throws on bad input', () => {
    expect(() => ivaFromGross(Number.POSITIVE_INFINITY)).toThrow(RangeError);
    expect(() => ivaFromGross(1, { rate: 1.19 })).toThrow(RangeError);
  });

  it('is exact for the largest amounts (found by the property suite)', () => {
    expect(ivaFromGross(4760546649433672)).toEqual({
      net: 4000459369271993,
      iva: 760087280161679,
      gross: 4760546649433672,
    });
    expect(ivaFromGross(Number.MAX_SAFE_INTEGER).net).toBe(7569075003984026); // 9007199254740991 / 1.19 = 7569075003984026.05…
  });
});

describe('Spanish messages and root exports', () => {
  it('has a message for every error code', () => {
    const codes: MoneyError[] = ['EMPTY', 'INVALID_FORMAT', 'AMBIGUOUS', 'OUT_OF_RANGE'];
    expect(Object.keys(moneyErrorMessagesEs).sort()).toEqual([...codes].sort());
    expect(Object.isFrozen(moneyErrorMessagesEs)).toBe(true);
  });

  it.each(['formatCLP', 'parseCLP', 'iva', 'ivaFromGross'])('exports %s from the root', (name) => {
    expect(typeof (root as Record<string, unknown>)[name]).toBe('function');
  });

  it('keeps the rounding helper private', () => {
    expect('roundHalfAwayFromZero' in root).toBe(false);
  });
});
