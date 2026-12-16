import { MAX_YEAR, MIN_YEAR, daysInMonth, toPlainDate, type PlainDate } from '../core/date';
import { err, ok, type Result } from '../core/result';

/**
 * Input of `computeUfPeriod`: the period that starts on the 10th of `month` of `year`.
 */
export interface UfPeriodInput {
  /** UF of the 9th of `month`, as published (two decimals). Must be greater than 0. */
  uf9: number;
  /**
   * Monthly IPC (CPI) variation of the month before `month`, as a fraction:
   * `0.004` for 0.4 %. Use the figure the INE publishes. Must be greater than -1.
   */
  ipc: number;
  year: number;
  /** 1–12. */
  month: number;
}

/** One day of a UF period. */
export interface UfDay {
  date: PlainDate;
  /** Pesos, rounded to two decimals. */
  value: number;
}

/** Error codes of the UF functions. */
export type UfError = 'INVALID_UF' | 'INVALID_IPC' | 'INVALID_MONTH' | 'OUT_OF_RANGE';

const messages: Readonly<Record<UfError, string>> = Object.freeze({
  INVALID_UF: 'uf9 must be a finite number greater than 0',
  INVALID_IPC: 'ipc must be a finite fraction greater than -1 (0.004 means 0.4 %)',
  INVALID_MONTH: 'month must be an integer from 1 to 12',
  OUT_OF_RANGE: `The period must fall between ${MIN_YEAR}-01-10 and ${MAX_YEAR}-12-31`,
});

/** Spanish messages for each `UfError` code. */
export const ufErrorMessagesEs: Readonly<Record<UfError, string>> = Object.freeze({
  INVALID_UF: 'uf9 debe ser un número finito mayor que 0',
  INVALID_IPC: 'ipc debe ser una fracción finita mayor que -1 (0.004 es 0,4 %)',
  INVALID_MONTH: 'El mes debe ser un número entero de 1 a 12',
  OUT_OF_RANGE: `El período debe caer entre el 10-01-${MIN_YEAR} y el 31-12-${MAX_YEAR}`,
});

function fail(code: UfError): { ok: false; error: UfError; message: string } {
  return err(code, messages[code]);
}

/**
 * Daily UF values of one period, computed as the Banco Central de Chile does
 * (docs/PLAN.md §5.5.1, docs/SOURCES.md). The period runs from the 10th of
 * `month` to the 9th of the next month, both included, so it has as many days
 * as `month` (D). Day d of the period (d = 1 on the 10th, d = D on the 9th) is
 *
 *     UF = uf9 × (1 + ipc)^(d / D)
 *
 * rounded to two decimals, half up. Each day starts from `uf9`, not from the
 * day before, so rounding never accumulates. With a negative `ipc` the UF goes
 * down; with `ipc = 0` it stays at `uf9`. Never throws.
 *
 * @example
 * const r = computeUfPeriod({ uf9: 41130.94, ipc: 0.004, year: 2026, month: 10 });
 * // r.value[0]  → { date: '2026-10-10', value: 41136.24 }
 * // r.value[30] → { date: '2026-11-09', value: 41295.46 }
 */
export function computeUfPeriod(input: UfPeriodInput): Result<UfDay[], UfError> {
  const { uf9, ipc, year, month } = input;
  if (typeof uf9 !== 'number' || !Number.isFinite(uf9) || uf9 <= 0) return fail('INVALID_UF');
  if (typeof ipc !== 'number' || !Number.isFinite(ipc) || ipc <= -1) return fail('INVALID_IPC');
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) {
    return fail('INVALID_MONTH');
  }
  const lastYear = month === 12 ? year + 1 : year;
  if (!Number.isInteger(year) || year < MIN_YEAR || lastYear > MAX_YEAR) {
    return fail('OUT_OF_RANGE');
  }
  const total = daysInMonth(year, month);
  const factor = 1 + ipc;
  const days: UfDay[] = [];
  for (let d = 1; d <= total; d++) {
    const dayOfMonth = 9 + d;
    const date =
      dayOfMonth <= total
        ? toPlainDate({ year, month, day: dayOfMonth })
        : toPlainDate({
            year: lastYear,
            month: month === 12 ? 1 : month + 1,
            day: dayOfMonth - total,
          });
    // toFixed rounds the exact binary value half up, which is the published rounding.
    days.push({ date, value: Number((uf9 * factor ** (d / total)).toFixed(2)) });
  }
  return ok(days);
}
