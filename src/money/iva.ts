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

/**
 * Adds VAT to a net amount. VAT is rounded to the nearest peso, half away from
 * zero (`net × rate` ending in .5 goes up), and `gross = net + iva`.
 *
 * @throws {TypeError | RangeError} on a non-finite amount or a rate outside [0, 1).
 * @example
 * iva(1000); // { net: 1000, iva: 190, gross: 1190 }
 * iva(50); // { net: 50, iva: 10, gross: 60 } (9.5 rounds up)
 */
export function iva(net: number, options: IvaOptions = {}): IvaBreakdown {
  const { rate = IVA_RATE } = options;
  checkAmount('iva', net);
  checkRate('iva', rate);
  const n = roundHalfAwayFromZero(net);
  const tax = roundHalfAwayFromZero(n * rate);
  return { net: n, iva: tax, gross: n + tax };
}

/**
 * Splits a gross amount (VAT included) into net and VAT. The net is
 * `gross / (1 + rate)` rounded to the nearest peso, half away from zero, and
 * `iva = gross − net`. For any whole-peso net, `ivaFromGross(iva(net).gross).net === net`.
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
  const net = roundHalfAwayFromZero(g / (1 + rate));
  return { net, iva: g - net, gross: g };
}
