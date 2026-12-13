import { roundHalfAwayFromZero } from './clp';

/**
 * Withholding rate on *boletas de honorarios* per calendar year, in basis
 * points (1 525 = 15,25 %). Ley 21.133 schedule as published by the SII
 * (docs/SOURCES.md). Years outside this table are not supported yet.
 */
const RATE_BASIS_POINTS: Readonly<Record<number, number>> = Object.freeze({
  2020: 1075,
  2021: 1150,
  2022: 1225,
  2023: 1300,
  2024: 1375,
  2025: 1450,
  2026: 1525,
  2027: 1600,
  2028: 1700,
});

/** First year with a known withholding rate. */
export const HONORARIOS_MIN_YEAR = 2020;
/** Last year with a known withholding rate. */
export const HONORARIOS_MAX_YEAR = 2028;
/** Largest gross or net amount accepted, in pesos (keeps the arithmetic exact). */
export const HONORARIOS_MAX_AMOUNT = 1_000_000_000_000;

/** Gross, withholding and net amounts of a *boleta de honorarios*, in whole pesos. */
export interface HonorariosBreakdown {
  /** Amount before withholding (*monto bruto*). */
  gross: number;
  /** Tax withheld (*retención*). */
  retention: number;
  /** Amount the worker receives (*monto líquido*). */
  net: number;
  /** Withholding rate used, as a fraction (0.1525 for 2026). */
  rate: number;
  /** Calendar year whose rate was used. */
  year: number;
}

function basisPoints(fn: string, year: number): number {
  if (typeof year !== 'number') {
    throw new TypeError(`${fn}: year must be a number`);
  }
  const bp = Number.isInteger(year) ? RATE_BASIS_POINTS[year] : undefined;
  if (bp === undefined) {
    throw new RangeError(
      `${fn}: no withholding rate for ${String(year)} (supported: ${HONORARIOS_MIN_YEAR}–${HONORARIOS_MAX_YEAR})`,
    );
  }
  return bp;
}

function wholePesos(fn: string, amount: number): number {
  if (typeof amount !== 'number') {
    throw new TypeError(`${fn}: expected a number`);
  }
  if (!Number.isFinite(amount) || amount < 0 || amount > HONORARIOS_MAX_AMOUNT) {
    throw new RangeError(`${fn}: amount must be from 0 to ${HONORARIOS_MAX_AMOUNT}`);
  }
  return roundHalfAwayFromZero(amount);
}

/** Retention in whole pesos, half away from zero, with integer arithmetic only. */
function retentionFor(gross: number, bp: number): number {
  return Math.floor((2 * gross * bp + 10_000) / 20_000);
}

function breakdown(gross: number, bp: number, year: number): HonorariosBreakdown {
  const retention = retentionFor(gross, bp);
  return { gross, retention, net: gross - retention, rate: bp / 10_000, year };
}

/**
 * Withholding rate on *boletas de honorarios* for a calendar year, as a fraction.
 *
 * @throws TypeError if `year` is not a number.
 * @throws RangeError if the year has no known rate (supported: 2020–2028).
 *
 * @example
 * retentionRate(2026); // 0.1525
 */
export function retentionRate(year: number): number {
  return basisPoints('retentionRate', year) / 10_000;
}

/**
 * Splits a gross amount (*monto bruto*) into retention and net.
 * The gross is rounded to whole pesos first; the retention is
 * `round(gross × rate)`, half away from zero.
 *
 * @throws TypeError / RangeError for a non-number, negative or too large amount, or an unsupported year.
 *
 * @example
 * fromGross(100000, 2026); // { gross: 100000, retention: 15250, net: 84750, rate: 0.1525, year: 2026 }
 */
export function fromGross(gross: number, year: number): HonorariosBreakdown {
  const bp = basisPoints('fromGross', year);
  return breakdown(wholePesos('fromGross', gross), bp, year);
}

/**
 * Finds the gross amount whose net (*monto líquido*) is exactly `net`.
 * Every whole-peso net is reachable, because raising the gross by one peso
 * raises the net by 0 or 1; when two grosses give the same net, the smaller
 * one is returned. The net is rounded to whole pesos first.
 *
 * @throws TypeError / RangeError for a non-number, negative or too large amount (including a
 * net whose gross would be above `HONORARIOS_MAX_AMOUNT`), or an unsupported year.
 *
 * @example
 * fromNet(84750, 2026); // { gross: 100000, retention: 15250, net: 84750, rate: 0.1525, year: 2026 }
 */
export function fromNet(net: number, year: number): HonorariosBreakdown {
  const bp = basisPoints('fromNet', year);
  const target = wholePesos('fromNet', net);
  // Estimate, then step down to the smallest gross whose net reaches the target.
  let gross = Math.ceil(target / (1 - bp / 10_000)) + 2;
  while (gross > 0 && gross - 1 - retentionFor(gross - 1, bp) >= target) {
    gross -= 1;
  }
  if (gross > HONORARIOS_MAX_AMOUNT) {
    throw new RangeError(`fromNet: the gross for that net is above ${HONORARIOS_MAX_AMOUNT}`);
  }
  return breakdown(gross, bp, year);
}

/**
 * *Boletas de honorarios*: `honorarios.retentionRate(year)`,
 * `honorarios.fromGross(gross, year)` and `honorarios.fromNet(net, year)`.
 */
export const honorarios = Object.freeze({ retentionRate, fromGross, fromNet });
