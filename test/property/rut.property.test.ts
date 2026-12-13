import { describe, expect, it } from 'vitest';
import { cleanRut, computeDv, formatRut, generateRut, isValidRut } from '../../src/rut/index';

// Property suite for docs/PLAN.md §5.1. Inputs come from the seeded `generateRut`
// (fictitious RUTs) so every run is reproducible offline; no extra dependency needed.
const RUNS = 2000;
const samples = Array.from({ length: RUNS }, (_, seed) =>
  generateRut({ seed, min: 1, max: 999_999_999 }),
);

/** Independent módulo 11 written differently from src (classic "M, T" loop). */
function referenceDv(body: string): string {
  let t = Number(body);
  let m = 0;
  let s = 1;
  for (; t; t = Math.floor(t / 10)) s = (s + (t % 10) * (9 - (m++ % 6))) % 11;
  return s ? String(s - 1) : 'K';
}

describe('RUT properties', () => {
  it('generated RUTs are always valid once formatted', () => {
    for (const rut of samples) expect(isValidRut(formatRut(rut))).toBe(true);
  });

  it('computeDv agrees with an independent implementation', () => {
    for (const rut of samples) {
      const body = cleanRut(rut).slice(0, -1);
      expect(computeDv(body)).toBe(referenceDv(body));
    }
    for (let body = 0; body <= 20_000; body++) {
      expect(computeDv(body)).toBe(referenceDv(String(body)));
    }
  });

  it('changing any single digit makes the RUT invalid', () => {
    for (const rut of samples.slice(0, 300)) {
      const compact = cleanRut(rut);
      for (let i = 0; i < compact.length; i++) {
        for (const c of '0123456789K') {
          if (c === compact[i]) continue;
          if (c === 'K' && i !== compact.length - 1) continue;
          if (i === 0 && c === '0') continue; // would just drop a leading digit
          const mutated = compact.slice(0, i) + c + compact.slice(i + 1);
          expect(isValidRut(mutated)).toBe(false);
        }
      }
    }
  });

  it('cleanRut(formatRut(x)) === cleanRut(x)', () => {
    const variants = (rut: string) => [
      rut,
      cleanRut(rut),
      rut.replace(/\./g, ''),
      rut.toLowerCase(),
      '00' + rut,
      rut.replace('-', '–'),
      rut.replace(/\./g, ' '),
      rut.slice(0, -1) + 'X', // invalid on purpose
    ];
    for (const rut of samples.slice(0, 500)) {
      for (const x of variants(rut)) expect(cleanRut(formatRut(x))).toBe(cleanRut(x));
    }
  });

  it('formatRut is idempotent and every option combination stays valid', () => {
    for (const rut of samples.slice(0, 500)) {
      const once = formatRut(rut);
      expect(formatRut(once)).toBe(once);
      for (const dots of [true, false]) {
        for (const dash of [true, false]) {
          expect(isValidRut(formatRut(rut, { dots, dash }))).toBe(true);
        }
      }
    }
  });
});
