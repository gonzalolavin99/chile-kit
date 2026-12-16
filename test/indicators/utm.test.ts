import { describe, expect, it } from 'vitest';
import * as root from '../../src/index';
import {
  UTM_FIRST,
  UTM_LAST,
  getUta,
  getUtm,
  utmErrorMessagesEs,
} from '../../src/indicators/index';
import fixture from '../fixtures/utm/sii-2013-2026.json';

interface MonthRow {
  month: string;
  utm: number;
  uta: number;
  ipcPercent?: number;
}

const rows: MonthRow[] = fixture.months;

function parts(month: string): [number, number] {
  const [y, m] = month.split('-');
  return [Number(y), Number(m)];
}

describe('UTM and UTA against the SII tables (CK-14)', () => {
  it('has every month from UTM_FIRST to UTM_LAST', () => {
    expect(rows).toHaveLength(14 * 12);
    expect(parts(rows[0]!.month)).toEqual([UTM_FIRST.year, UTM_FIRST.month]);
    expect(parts(rows[rows.length - 1]!.month)).toEqual([UTM_LAST.year, UTM_LAST.month]);
  });

  it.each(rows)('$month: UTM $utm, UTA $uta', ({ month, utm, uta }) => {
    const [y, m] = parts(month);
    expect(getUtm(y, m)).toEqual({ ok: true, value: utm });
    expect(getUta(y, m)).toEqual({ ok: true, value: uta });
  });

  it('the published UTA is always 12 × UTM', () => {
    for (const row of rows) expect(row.uta).toBe(row.utm * 12);
  });

  it('data check: each UTM is the one before × (1 + IPC of two months before), rounded to pesos', () => {
    // Rounding as in Código Tributario art. 8 n° 10: below 50 cents down, 50 cents or more up.
    // The check runs in hundredths of a peso so that it is exact.
    for (let i = 2; i < rows.length; i++) {
      const previous = rows[i - 1]!.utm;
      const tenths = Math.round(rows[i - 2]!.ipcPercent! * 10);
      const hundredthsOfPeso = (previous * (1000 + tenths)) / 10;
      expect([rows[i]!.month, Math.floor((hundredthsOfPeso + 50) / 100)]).toEqual([
        rows[i]!.month,
        rows[i]!.utm,
      ]);
    }
  });

  it('getUta defaults to December, the UTA of a calendar commercial year', () => {
    expect(getUta(2026)).toEqual({ ok: true, value: 873_624 });
    expect(getUta(2025)).toEqual({ ok: true, value: 834_504 });
    expect(getUta(2026, 6)).toEqual({ ok: true, value: 858_072 });
  });
});

describe('UTM and UTA errors', () => {
  it.each([
    [2012, 12, 'OUT_OF_RANGE'],
    [2027, 1, 'OUT_OF_RANGE'],
    [2026.5, 1, 'OUT_OF_RANGE'],
    ['2026' as unknown as number, 1, 'OUT_OF_RANGE'],
    [2026, 0, 'INVALID_MONTH'],
    [2026, 13, 'INVALID_MONTH'],
    [2026, 1.5, 'INVALID_MONTH'],
    [2026, '1' as unknown as number, 'INVALID_MONTH'],
  ])('getUtm(%o, %o) → %s', (year, month, code) => {
    for (const r of [getUtm(year, month), getUta(year, month)]) {
      expect(r.ok).toBe(false);
      if (r.ok) continue;
      expect(r.error).toBe(code);
      expect(r.message.length).toBeGreaterThan(0);
    }
  });

  it('has a Spanish message for every error and exports from the root', () => {
    expect(Object.keys(utmErrorMessagesEs).sort()).toEqual(['INVALID_MONTH', 'OUT_OF_RANGE']);
    expect(Object.isFrozen(utmErrorMessagesEs)).toBe(true);
    expect(Object.isFrozen(UTM_FIRST) && Object.isFrozen(UTM_LAST)).toBe(true);
    expect(root.getUtm).toBe(getUtm);
    expect(root.getUta).toBe(getUta);
  });
});
