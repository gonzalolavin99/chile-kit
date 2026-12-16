import { describe, expect, it } from 'vitest';
import { addDays, compare, type PlainDate } from '../../src/core/date';
import {
  BUSINESS_CALENDARS,
  addBusinessDays,
  countBusinessDays,
  isBusinessDay,
  type BusinessDayOptions,
} from '../../src/business-days/index';

// Property suite for docs/PLAN.md §5.3.3. Inputs come from a small seeded generator,
// so every run is reproducible offline and needs no extra dependency.
function rng(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 2 ** 32;
  };
}

const value = <T>(r: { ok: true; value: T } | { ok: false; error: string }): T => {
  if (!r.ok) throw new Error(`expected ok, got ${r.error}`);
  return r.value;
};

const OPTIONS: BusinessDayOptions[] = [
  ...BUSINESS_CALENDARS.map((calendar) => ({ calendar })),
  { region: 'CL-AP' },
  { calendar: 'civil', includeRegional: true, extraHolidays: ['2020-03-02', '2031-07-15'] },
];

interface Case {
  d: PlainDate;
  n: number;
  m: number;
  opts: BusinessDayOptions;
}

function cases(count: number): Case[] {
  const next = rng(20261216);
  const list: Case[] = [];
  while (list.length < count) {
    // Days from 2001 to 2034, so that ±250 business days stay inside 2000–2035.
    const d = addDays('2001-01-01', Math.floor(next() * 12_400));
    const opts = OPTIONS[list.length % OPTIONS.length] as BusinessDayOptions;
    if (!value(isBusinessDay(d, opts))) continue;
    list.push({ d, n: Math.floor(next() * 250), m: Math.floor(next() * 250), opts });
  }
  return list;
}

const SAMPLES = cases(400);

describe('business-day properties (PLAN §5.3.3)', () => {
  it('countBusinessDays(d, addBusinessDays(d, n)) === n for a business day d and n ≥ 0', () => {
    for (const { d, n, opts } of SAMPLES) {
      const end = value(addBusinessDays(d, n, opts));
      expect(value(countBusinessDays(d, end, opts))).toBe(n);
    }
  });

  it('addBusinessDays(addBusinessDays(d, n), -n) === d for a business day d', () => {
    for (const { d, n, opts } of SAMPLES) {
      const there = value(addBusinessDays(d, n, opts));
      expect(value(addBusinessDays(there, -n, opts))).toBe(d);
      const back = value(addBusinessDays(d, -n, opts));
      expect(value(addBusinessDays(back, n, opts))).toBe(d);
    }
  });

  it('the result is always a business day when n ≠ 0', () => {
    for (const { d, n, opts } of SAMPLES) {
      for (const k of [n + 1, -(n + 1)]) {
        expect(value(isBusinessDay(value(addBusinessDays(d, k, opts)), opts))).toBe(true);
      }
    }
  });

  it('is monotonic: n1 < n2 ⇒ result1 < result2', () => {
    for (const { d, n, m, opts } of SAMPLES) {
      if (n === m) continue;
      const [lo, hi] = n < m ? [n, m] : [m, n];
      const a = value(addBusinessDays(d, lo - 125, opts));
      const b = value(addBusinessDays(d, hi - 125, opts));
      expect(compare(a, b)).toBe(-1);
    }
  });

  it('n = 0 never moves a business day and always lands on one', () => {
    const next = rng(7);
    for (let i = 0; i < 300; i++) {
      const d = addDays('2001-01-01', Math.floor(next() * 12_400));
      const opts = OPTIONS[i % OPTIONS.length] as BusinessDayOptions;
      const r = value(addBusinessDays(d, 0, opts));
      expect(value(isBusinessDay(r, opts))).toBe(true);
      if (value(isBusinessDay(d, opts))) expect(r).toBe(d);
      else expect(compare(r, d)).toBe(1);
    }
  });
});
