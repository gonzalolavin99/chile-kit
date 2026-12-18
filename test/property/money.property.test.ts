import { describe, expect, it } from 'vitest';
import {
  HONORARIOS_MAX_AMOUNT,
  HONORARIOS_MAX_YEAR,
  HONORARIOS_MIN_YEAR,
  formatCLP,
  honorarios,
  iva,
  ivaFromGross,
  parseCLP,
} from '../../src/money/index';

// Property suite for docs/PLAN.md §5.4. Inputs come from a small seeded generator,
// so every run is reproducible offline and needs no extra dependency.
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const RUNS = 3000;

/** A whole number with a random number of digits (1 to `maxDigits`), so small and large amounts are both common. */
function wholeAmount(next: () => number, maxDigits: number, max = Number.MAX_SAFE_INTEGER): number {
  const digits = 1 + Math.floor(next() * maxDigits);
  return Math.min(max, Math.floor(next() * 10 ** digits));
}

const value = <T>(r: { ok: true; value: T } | { ok: false; error: string }): T => {
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.value;
};

/** Reference rounding with BigInt: `amount` given as an exact count of 10^-scale units. */
function referenceRound(units: bigint, scale: number, decimals: number): bigint {
  const step = 10n ** BigInt(scale - decimals);
  const negative = units < 0n;
  const abs = negative ? -units : units;
  const rounded = (abs + step / 2n) / step; // half away from zero
  return negative ? -rounded : rounded;
}

describe('CLP properties', () => {
  it('parseCLP(formatCLP(n)) === n for every safe whole amount, with and without $', () => {
    const next = rng(20261218);
    for (let i = 0; i < RUNS; i++) {
      const n = wholeAmount(next, 16) * (next() < 0.3 ? -1 : 1);
      for (const symbol of [true, false]) {
        expect(value(parseCLP(formatCLP(n, { symbol })))).toBe(n === 0 ? 0 : n);
      }
    }
    for (const n of [Number.MAX_SAFE_INTEGER, -Number.MAX_SAFE_INTEGER, 999, 1000, -1000]) {
      expect(value(parseCLP(formatCLP(n)))).toBe(n);
    }
  });

  it('formatCLP rounds half away from zero exactly, for amounts with up to 4 decimals', () => {
    const next = rng(42);
    for (let i = 0; i < RUNS; i++) {
      const scale = 4;
      // Up to 15 significant digits, the most a decimal amount can carry exactly in a double.
      const units = BigInt(wholeAmount(next, 15)) * (next() < 0.3 ? -1n : 1n);
      const text = units.toString();
      const amount = Number(`${text}e-${scale}`);
      for (const decimals of [0, 1, 2, 3, 4]) {
        const expected = referenceRound(units, scale, decimals);
        const got = formatCLP(amount, { decimals, symbol: false });
        const digits = got.replace(/[.,-]/g, '');
        const sign = expected < 0n ? '-' : '';
        const abs = (expected < 0n ? -expected : expected).toString().padStart(decimals + 1, '0');
        expect(sign + digits.replace(/^0+(?=\d)/, '')).toBe(sign + abs.replace(/^0+(?=\d)/, ''));
        expect(got.startsWith('-')).toBe(expected < 0n);
      }
    }
  });

  it('formatCLP output always has the Chilean shape, and parses back unless it is ambiguous', () => {
    const next = rng(7);
    const shape = /^-?\$?(0|[1-9]\d{0,2}(\.\d{3})*)(,\d{1,4})?$/;
    for (let i = 0; i < RUNS; i++) {
      const amount = (wholeAmount(next, 12) + next()) * (next() < 0.3 ? -1 : 1);
      const decimals = Math.floor(next() * 5);
      const text = formatCLP(amount, { decimals });
      expect(text).toMatch(shape);
      const parsed = parseCLP(text);
      const intPart = text.replace(/^-?\$?/, '').split(',')[0] as string;
      if (decimals === 3 && !intPart.includes('.')) {
        // "$1,234" reads as one thousand in English, so parseCLP refuses it on purpose.
        expect(parsed.ok ? 'ok' : parsed.error).toBe('AMBIGUOUS');
      } else {
        // formatCLP(parseCLP(x)) reproduces the same text.
        expect(formatCLP(value(parsed), { decimals })).toBe(text);
      }
    }
  });
});

describe('IVA properties', () => {
  it('iva(n) adds up, and ivaFromGross undoes it, for every safe whole net', () => {
    const next = rng(1190);
    for (let i = 0; i < RUNS; i++) {
      const n = wholeAmount(next, 16, Math.floor(Number.MAX_SAFE_INTEGER / 1.19));
      const b = iva(n);
      expect(b.gross).toBe(b.net + b.iva);
      // The VAT is n × 19 / 100 rounded half up, checked with exact integers.
      expect(BigInt(b.iva)).toBe((BigInt(n) * 19n + 50n) / 100n);
      expect(ivaFromGross(b.gross).net).toBe(n);
      expect(ivaFromGross(b.gross)).toEqual(b);
    }
  });

  it('ivaFromGross(g) always adds up and gives back g through iva for some net', () => {
    const next = rng(19);
    for (let i = 0; i < RUNS; i++) {
      const g = wholeAmount(next, 15);
      const b = ivaFromGross(g);
      expect(b.net + b.iva).toBe(g);
      // The VAT of the net found is within one peso of what is left.
      expect(Math.abs(iva(b.net).iva - b.iva)).toBeLessThanOrEqual(1);
    }
  });
});

describe('honorarios properties', () => {
  it('fromNet finds the smallest gross whose net is exactly the target', () => {
    const next = rng(21133);
    for (let i = 0; i < RUNS; i++) {
      const year = HONORARIOS_MIN_YEAR + (i % (HONORARIOS_MAX_YEAR - HONORARIOS_MIN_YEAR + 1));
      const n = wholeAmount(next, 12, Math.floor(HONORARIOS_MAX_AMOUNT * 0.8));
      const b = honorarios.fromNet(n, year);
      expect(b.net).toBe(n);
      expect(honorarios.fromGross(b.gross, year)).toEqual(b);
      if (b.gross > 0) expect(honorarios.fromGross(b.gross - 1, year).net).toBeLessThan(n);
    }
  });

  it('fromGross keeps the retention at round(gross × rate), exactly, and the net never goes down', () => {
    const next = rng(1525);
    for (let i = 0; i < RUNS; i++) {
      const year = HONORARIOS_MIN_YEAR + (i % (HONORARIOS_MAX_YEAR - HONORARIOS_MIN_YEAR + 1));
      const g = wholeAmount(next, 13, HONORARIOS_MAX_AMOUNT - 1);
      const b = honorarios.fromGross(g, year);
      const bp = BigInt(Math.round(b.rate * 10_000));
      expect(BigInt(b.retention)).toBe((BigInt(g) * bp + 5_000n) / 10_000n);
      expect(b.gross).toBe(b.net + b.retention);
      const after = honorarios.fromGross(g + 1, year).net - b.net;
      expect(after === 0 || after === 1).toBe(true);
    }
  });
});
