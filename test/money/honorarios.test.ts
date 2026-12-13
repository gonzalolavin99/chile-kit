import { describe, expect, it } from 'vitest';
import * as root from '../../src/index';
import {
  HONORARIOS_MAX_AMOUNT,
  HONORARIOS_MAX_YEAR,
  HONORARIOS_MIN_YEAR,
  honorarios,
} from '../../src/money/index';

const { retentionRate, fromGross, fromNet } = honorarios;

// SII, "¿Cuáles son las tasas de retenciones de honorarios…?" and
// "Aumento Gradual de Retención de Honorarios" (docs/SOURCES.md).
const SII_TABLE: [number, number][] = [
  [2020, 0.1075],
  [2021, 0.115],
  [2022, 0.1225],
  [2023, 0.13],
  [2024, 0.1375],
  [2025, 0.145],
  [2026, 0.1525],
  [2027, 0.16],
  [2028, 0.17],
];

describe('honorarios.retentionRate', () => {
  it.each(SII_TABLE)('%i → %d', (year, rate) => {
    expect(retentionRate(year)).toBe(rate);
  });

  it('covers exactly the published years', () => {
    expect(HONORARIOS_MIN_YEAR).toBe(2020);
    expect(HONORARIOS_MAX_YEAR).toBe(2028);
  });

  it.each([2019, 2029, 2026.5, Number.NaN])('throws RangeError for %s', (year) => {
    expect(() => retentionRate(year)).toThrow(RangeError);
  });

  it('throws TypeError for a non-number year', () => {
    expect(() => retentionRate('2026' as unknown as number)).toThrow(TypeError);
  });
});

describe('honorarios.fromGross', () => {
  it('matches the SII example for 2026 ($100.000 → $15.250 withheld)', () => {
    expect(fromGross(100_000, 2026)).toEqual({
      gross: 100_000,
      retention: 15_250,
      net: 84_750,
      rate: 0.1525,
      year: 2026,
    });
  });

  it('uses each year’s rate', () => {
    expect(fromGross(100_000, 2025).retention).toBe(14_500);
    expect(fromGross(100_000, 2027).retention).toBe(16_000);
    expect(fromGross(100_000, 2028).retention).toBe(17_000);
  });

  it('rounds the retention half away from zero', () => {
    // 2 × 0,1525 = 0,305 → 0; 10 × 0,1525 = 1,525 → 2; 2 × 0,1075 = 0,215 → 0
    expect(fromGross(2, 2026).retention).toBe(0);
    expect(fromGross(10, 2026).retention).toBe(2);
    // 20 × 0,1525 = 3,05 → 3; 100 × 0,1075 = 10,75 → 11
    expect(fromGross(20, 2026).retention).toBe(3);
    expect(fromGross(100, 2020).retention).toBe(11);
    // exactly half a peso: 1000 × 0,1525 = 152,5 → 153
    expect(fromGross(1000, 2026).retention).toBe(153);
  });

  it('rounds the gross to whole pesos first', () => {
    expect(fromGross(99_999.5, 2026).gross).toBe(100_000);
    expect(fromGross(0.4, 2026)).toMatchObject({ gross: 0, retention: 0, net: 0 });
  });

  it('accepts the largest amount and keeps the arithmetic exact', () => {
    const r = fromGross(HONORARIOS_MAX_AMOUNT, 2028);
    expect(r.retention).toBe(170_000_000_000);
    expect(r.net + r.retention).toBe(HONORARIOS_MAX_AMOUNT);
  });

  it.each([-1, HONORARIOS_MAX_AMOUNT + 1, Number.NaN, Number.POSITIVE_INFINITY])(
    'throws RangeError for amount %s',
    (amount) => {
      expect(() => fromGross(amount, 2026)).toThrow(RangeError);
    },
  );

  it('throws TypeError for a non-number amount and RangeError for an unknown year', () => {
    expect(() => fromGross('100' as unknown as number, 2026)).toThrow(TypeError);
    expect(() => fromGross(100, 2030)).toThrow(RangeError);
  });
});

describe('honorarios.fromNet', () => {
  it('inverts the SII example for 2026', () => {
    expect(fromNet(84_750, 2026)).toEqual(fromGross(100_000, 2026));
  });

  it('returns zero for a zero net', () => {
    expect(fromNet(0, 2026)).toMatchObject({ gross: 0, retention: 0, net: 0 });
  });

  it.each(SII_TABLE.map(([year]) => year))(
    'reaches every net from 0 to 50 000 exactly, with the smallest gross, in %i',
    (year) => {
      for (let net = 0; net <= 50_000; net++) {
        const r = fromNet(net, year);
        expect(r.net).toBe(net);
        expect(fromGross(r.gross, year)).toEqual(r);
        if (r.gross > 0) {
          expect(fromGross(r.gross - 1, year).net).toBeLessThan(net);
        }
      }
    },
  );

  it('handles large nets', () => {
    for (const net of [999_999, 12_345_678, 987_654_321, 800_000_000_000]) {
      const r = fromNet(net, 2026);
      expect(r.net).toBe(net);
      expect(fromGross(r.gross - 1, 2026).net).toBeLessThan(net);
    }
  });

  it('throws when the gross would be above the maximum amount', () => {
    expect(() => fromNet(HONORARIOS_MAX_AMOUNT, 2026)).toThrow(RangeError);
  });

  it('rounds the net to whole pesos first', () => {
    expect(fromNet(84_749.5, 2026).net).toBe(84_750);
  });

  it('throws for bad input', () => {
    expect(() => fromNet(-1, 2026)).toThrow(RangeError);
    expect(() => fromNet(1, 2019)).toThrow(RangeError);
    expect(() => fromNet(null as unknown as number, 2026)).toThrow(TypeError);
  });
});

describe('exports', () => {
  it('is frozen and exported from the root entry', () => {
    expect(Object.isFrozen(honorarios)).toBe(true);
    expect(root.honorarios).toBe(honorarios);
    expect('fromGross' in root).toBe(false);
  });
});
