import { describe, expect, it } from 'vitest';
import * as root from '../../src/index';
import { computeUfPeriod, ufErrorMessagesEs, type UfPeriodInput } from '../../src/indicators/index';
import daily2025 from '../fixtures/uf/daily-2025.json';
import daily2026 from '../fixtures/uf/daily-2026.json';
import ipcFixture from '../fixtures/uf/ipc.json';

const published: Record<string, number> = { ...daily2025.values, ...daily2026.values };
const ipcPercent: Record<string, number> = ipcFixture.variationPercent;

function pad(n: number): string {
  return String(n).padStart(2, '0');
}

/** The periods whose 31 (or 28–30) days are all in the fixtures: 2025-01 to 2026-11. */
const periods: { year: number; month: number }[] = [];
for (let year = 2025; year <= 2026; year++) {
  for (let month = 1; month <= 12; month++) {
    if (year === 2026 && month === 12) break;
    periods.push({ year, month });
  }
}

function ipcMonthBefore(year: number, month: number): string {
  return month === 1 ? `${year - 1}-12` : `${year}-${pad(month - 1)}`;
}

describe('computeUfPeriod against published values (CK-13)', () => {
  it('covers at least 12 periods', () => {
    expect(periods.length).toBeGreaterThanOrEqual(12);
    expect(periods.length).toBe(23);
  });

  it.each(periods)(
    'matches every day of the period starting $year-$month-10 to the cent',
    ({ year, month }) => {
      const uf9 = published[`${year}-${pad(month)}-09`];
      const percent = ipcPercent[ipcMonthBefore(year, month)];
      expect(uf9).toBeTypeOf('number');
      expect(percent).toBeTypeOf('number');
      const r = computeUfPeriod({ uf9: uf9!, ipc: percent! / 100, year, month });
      if (!r.ok) throw new Error(r.message);
      for (const day of r.value) {
        expect([day.date, day.value]).toEqual([day.date, published[day.date]]);
      }
    },
  );

  it('chains: the last day of each period is the uf9 of the next one', () => {
    for (const { year, month } of periods) {
      const r = computeUfPeriod({
        uf9: published[`${year}-${pad(month)}-09`]!,
        ipc: ipcPercent[ipcMonthBefore(year, month)]! / 100,
        year,
        month,
      });
      if (!r.ok) throw new Error(r.message);
      const next = month === 12 ? `${year + 1}-01-09` : `${year}-${pad(month + 1)}-09`;
      expect(r.value[r.value.length - 1]).toEqual({ date: next, value: published[next] });
    }
  });
});

describe('computeUfPeriod shape and edge cases', () => {
  const base: UfPeriodInput = { uf9: 41130.94, ipc: 0.004, year: 2026, month: 10 };

  it('runs from the 10th to the 9th of the next month, as many days as the month', () => {
    const r = computeUfPeriod(base);
    if (!r.ok) throw new Error(r.message);
    expect(r.value).toHaveLength(31);
    expect(r.value[0]).toEqual({ date: '2026-10-10', value: 41136.24 });
    expect(r.value[21]).toEqual({ date: '2026-10-31', value: 41247.63 });
    expect(r.value[22]).toEqual({ date: '2026-11-01', value: 41252.94 });
    expect(r.value[30]).toEqual({ date: '2026-11-09', value: 41295.46 });
  });

  it('handles February (28 and 29 days) and the year end', () => {
    const feb2026 = computeUfPeriod({ ...base, month: 2 });
    const feb2028 = computeUfPeriod({ ...base, year: 2028, month: 2 });
    const dec = computeUfPeriod({ ...base, month: 12 });
    if (!feb2026.ok || !feb2028.ok || !dec.ok) throw new Error('unexpected error');
    expect(feb2026.value.map((d) => d.date).slice(-10)).toEqual([
      '2026-02-28',
      '2026-03-01',
      '2026-03-02',
      '2026-03-03',
      '2026-03-04',
      '2026-03-05',
      '2026-03-06',
      '2026-03-07',
      '2026-03-08',
      '2026-03-09',
    ]);
    expect(feb2028.value).toHaveLength(29);
    expect(feb2028.value[19]!.date).toBe('2028-02-29');
    expect(feb2028.value[20]!.date).toBe('2028-03-01');
    expect(dec.value[21]!.date).toBe('2026-12-31');
    expect(dec.value[22]!.date).toBe('2027-01-01');
    expect(dec.value[30]!.date).toBe('2027-01-09');
  });

  it('keeps the UF flat with ipc 0 and lowers it with a negative ipc', () => {
    const flat = computeUfPeriod({ ...base, ipc: 0 });
    const down = computeUfPeriod({ ...base, ipc: -0.002 });
    if (!flat.ok || !down.ok) throw new Error('unexpected error');
    expect(new Set(flat.value.map((d) => d.value))).toEqual(new Set([41130.94]));
    for (let i = 1; i < down.value.length; i++) {
      expect(down.value[i]!.value).toBeLessThanOrEqual(down.value[i - 1]!.value);
    }
    expect(down.value[30]!.value).toBe(Number((41130.94 * 0.998).toFixed(2)));
  });

  it('rounds half up on the exact value', () => {
    // 0.125 is exact in binary, so it is a true tie and rounds up.
    const r = computeUfPeriod({ uf9: 0.125, ipc: 0, year: 2026, month: 1 });
    if (!r.ok) throw new Error(r.message);
    expect(r.value[0]!.value).toBe(0.13);
  });

  it.each([
    [{ uf9: 0 }, 'INVALID_UF'],
    [{ uf9: -1 }, 'INVALID_UF'],
    [{ uf9: Number.NaN }, 'INVALID_UF'],
    [{ uf9: Number.POSITIVE_INFINITY }, 'INVALID_UF'],
    [{ uf9: '41130.94' as unknown as number }, 'INVALID_UF'],
    [{ ipc: -1 }, 'INVALID_IPC'],
    [{ ipc: Number.NaN }, 'INVALID_IPC'],
    [{ ipc: null as unknown as number }, 'INVALID_IPC'],
    [{ month: 0 }, 'INVALID_MONTH'],
    [{ month: 13 }, 'INVALID_MONTH'],
    [{ month: 1.5 }, 'INVALID_MONTH'],
    [{ month: '10' as unknown as number }, 'INVALID_MONTH'],
    [{ year: 1899 }, 'OUT_OF_RANGE'],
    [{ year: 2026.5 }, 'OUT_OF_RANGE'],
    [{ year: 9999, month: 12 }, 'OUT_OF_RANGE'],
  ] as [Partial<UfPeriodInput>, string][])('rejects %o with %s', (patch, code) => {
    const r = computeUfPeriod({ ...base, ...patch });
    expect(r.ok).toBe(false);
    if (r.ok) return;
    expect(r.error).toBe(code);
    expect(r.message.length).toBeGreaterThan(0);
  });

  it('accepts the last period that fits and the first year', () => {
    expect(computeUfPeriod({ ...base, year: 9999, month: 11 }).ok).toBe(true);
    expect(computeUfPeriod({ ...base, year: 1900, month: 1 }).ok).toBe(true);
  });

  it('has a Spanish message for every error and exports from the root', () => {
    expect(Object.keys(ufErrorMessagesEs).sort()).toEqual(
      ['INVALID_IPC', 'INVALID_MONTH', 'INVALID_UF', 'OUT_OF_RANGE'].sort(),
    );
    expect(Object.isFrozen(ufErrorMessagesEs)).toBe(true);
    expect(root.computeUfPeriod).toBe(computeUfPeriod);
  });
});
