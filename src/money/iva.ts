import { roundHalfAwayFromZero } from './clp';

/** General VAT (IVA) rate in Chile: 19 % (see docs/SOURCES.md). */
export const IVA_RATE = 0.19;

/** Net, VAT and gross amounts in whole pesos. */
export interface IvaBreakdown {
  net: number;
  iva: number;
  gross: number;
}

/** Options for `iva` and `ivaFromGross`. */
export interface IvaOptions {
  /** VAT rate as a fraction from 0 to 1. Default `IVA_RATE` (0.19). */
  rate?: number;
}

function checkAmount(fn: string, value: number): void {
  if (typeof value !== 'number') {
    throw new TypeError(`${fn}: expected a number`);
  }
  if (!Number.isFinite(value) || Math.abs(value) > Number.MAX_SAFE_INTEGER) {
    throw new RangeError(`${fn}: amount must be a finite number within the safe range`);
  }
}

function checkRate(fn: string, rate: number): void {
  if (typeof rate !== 'number' || !Number.isFinite(rate) || rate < 0 || rate >= 1) {
    throw new RangeError(`${fn}: rate must be a number from 0 to less than 1`);
  }
}

/** The rate as an exact fraction of its decimal digits: 0.19 → 19 / 100, 1e-7 → 1 / 10^7. */
function rateFraction(rate: number): [bigint, bigint] {
  // Always matches: `rate` is a finite number from 0 to less than 1 (checkRate).
  const [, int = '', frac = '', exp = '0'] = /^(\d+)(?:\.(\d+))?(?:e([+-]\d+))?$/.exec(
    String(rate),
  ) as RegExpExecArray;
  const shift = Number(exp) - frac.length;
  const digits = BigInt(int + frac);
  return [digits * 10n ** BigInt(Math.max(shift, 0)), 10n ** BigInt(Math.max(-shift, 0))];
}

/** `a / b` rounded to a whole number, half away from zero (`b` > 0), with exact integers. */
function divideRounded(a: bigint, b: bigint): number {
  const negative = a < 0n;
  const q = ((negative ? -a : a) * 2n + b) / (2n * b);
  return Number(negative ? -q : q);
}

function checkGross(fn: string, gross: number): void {
  if (Math.abs(gross) > Number.MAX_SAFE_INTEGER) {
    throw new RangeError(`${fn}: the gross amount would be above the largest safe integer`);
  }
}

/**
 * Adds VAT to a net amount. VAT is rounded to the nearest peso, half away from
 * zero (`net × rate` ending in .5 goes up), and `gross = net + iva`. The rate is
 * read as the decimal it is written as (0.19 is exactly 19 %) and the arithmetic
 * is exact for every safe amount.
 *
 * @throws {TypeError | RangeError} on a non-finite amount, a rate outside [0, 1)
 * or a gross above the largest safe integer.
 * @example
 * iva(1000); // { net: 1000, iva: 190, gross: 1190 }
 * iva(50); // { net: 50, iva: 10, gross: 60 } (9.5 rounds up)
 */
export function iva(net: number, options: IvaOptions = {}): IvaBreakdown {
  const { rate = IVA_RATE } = options;
  checkAmount('iva', net);
  checkRate('iva', rate);
  const n = roundHalfAwayFromZero(net);
  const [num, den] = rateFraction(rate);
  const tax = divideRounded(BigInt(n) * num, den);
  checkGross('iva', n + tax);
  return { net: n, iva: tax, gross: n + tax };
}

/**
 * Splits a gross amount (VAT included) into net and VAT. The net is
 * `gross / (1 + rate)` rounded to the nearest peso, half away from zero, and
 * `iva = gross − net`, with exact arithmetic. For any whole-peso net,
 * `ivaFromGross(iva(net).gross).net === net`.
 *
 * @throws {TypeError | RangeError} on a non-finite amount or a rate outside [0, 1).
 * @example
 * ivaFromGross(1190); // { net: 1000, iva: 190, gross: 1190 }
 */
export function ivaFromGross(gross: number, options: IvaOptions = {}): IvaBreakdown {
  const { rate = IVA_RATE } = options;
  checkAmount('ivaFromGross', gross);
  checkRate('ivaFromGross', rate);
  const g = roundHalfAwayFromZero(gross);
  const [num, den] = rateFraction(rate);
  const net = divideRounded(BigInt(g) * den, den + num);
  return { net, iva: g - net, gross: g };
}
