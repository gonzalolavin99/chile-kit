import { err, ok, type Result } from '../core/result';

/** First month of the UTM table. */
export const UTM_FIRST = Object.freeze({ year: 2013, month: 1 });
/** Last month of the UTM table. Later months are added as the SII publishes them. */
export const UTM_LAST = Object.freeze({ year: 2026, month: 12 });

/**
 * Unidad Tributaria Mensual in pesos, one value per month from `UTM_FIRST`
 * (SII, "Unidad Tributaria Mensual", one page per year; docs/SOURCES.md).
 */
const UTM: readonly number[] = Object.freeze([
  // 2013
  40_005, 40_005, 40_085, 40_125, 40_286, 40_085, 40_085, 40_326, 40_447, 40_528, 40_731, 40_772,
  // 2014
  40_935, 41_181, 41_263, 41_469, 41_801, 42_052, 42_178, 42_220, 42_304, 42_431, 42_770, 43_198,
  // 2015
  43_198, 43_025, 43_068, 43_240, 43_499, 43_760, 43_848, 44_067, 44_243, 44_553, 44_776, 44_955,
  // 2016
  44_955, 44_955, 45_180, 45_316, 45_497, 45_633, 45_724, 45_907, 45_999, 45_999, 46_091, 46_183,
  // 2017
  46_229, 46_137, 46_368, 46_461, 46_647, 46_740, 46_787, 46_600, 46_693, 46_786, 46_692, 46_972,
  // 2018
  47_019, 47_066, 47_301, 47_301, 47_396, 47_538, 47_681, 47_729, 47_920, 48_016, 48_160, 48_353,
  // 2019
  48_353, 48_305, 48_353, 48_353, 48_595, 48_741, 49_033, 49_033, 49_131, 49_229, 49_229, 49_623,
  // 2020
  49_673, 49_723, 50_021, 50_221, 50_372, 50_372, 50_322, 50_272, 50_322, 50_372, 50_674, 51_029,
  // 2021
  50_978, 51_131, 51_489, 51_592, 51_798, 52_005, 52_161, 52_213, 52_631, 52_842, 53_476, 54_171,
  // 2022
  54_442, 54_878, 55_537, 55_704, 56_762, 57_557, 58_248, 58_772, 59_595, 60_310, 60_853, 61_157,
  // 2023
  61_769, 61_954, 62_450, 62_388, 63_074, 63_263, 63_326, 63_199, 63_452, 63_515, 63_960, 64_216,
  // 2024
  64_666, 64_343, 64_793, 65_182, 65_443, 65_770, 65_967, 65_901, 66_362, 66_561, 66_628, 67_294,
  // 2025
  67_429, 67_294, 68_034, 68_306, 68_648, 68_785, 68_923, 68_647, 69_265, 69_265, 69_542, 69_542,
  // 2026
  69_751, 69_611, 69_889, 69_889, 70_588, 71_506, 71_649, 71_649, 71_721, 72_151, 72_440, 72_802,
]);

/** Error codes of the UTM/UTA functions. */
export type UtmError = 'INVALID_MONTH' | 'OUT_OF_RANGE';

const messages: Readonly<Record<UtmError, string>> = Object.freeze({
  INVALID_MONTH: 'month must be an integer from 1 to 12',
  OUT_OF_RANGE: 'chile-utils has the UTM from 2013-01 to 2026-12',
});

/** Spanish messages for each `UtmError` code. */
export const utmErrorMessagesEs: Readonly<Record<UtmError, string>> = Object.freeze({
  INVALID_MONTH: 'El mes debe ser un número entero de 1 a 12',
  OUT_OF_RANGE: 'chile-utils tiene la UTM de enero de 2013 a diciembre de 2026',
});

function lookup(year: number, month: number): Result<number, UtmError> {
  if (typeof month !== 'number' || !Number.isInteger(month) || month < 1 || month > 12) {
    return err('INVALID_MONTH', messages.INVALID_MONTH);
  }
  const index =
    typeof year === 'number' && Number.isInteger(year)
      ? (year - UTM_FIRST.year) * 12 + month - 1
      : -1;
  const value = UTM[index];
  if (value === undefined) return err('OUT_OF_RANGE', messages.OUT_OF_RANGE);
  return ok(value);
}

/**
 * Unidad Tributaria Mensual of a month, in whole pesos. Never throws.
 *
 * @example
 * getUtm(2026, 12); // { ok: true, value: 72802 }
 * getUtm(2012, 12); // { ok: false, error: 'OUT_OF_RANGE', message: '…' }
 */
export function getUtm(year: number, month: number): Result<number, UtmError> {
  return lookup(year, month);
}

/**
 * Unidad Tributaria Anual: 12 times the UTM of `month` (Código Tributario
 * art. 8 n° 10). For a commercial year that ends in December, the default,
 * that is the UTM of December. For a fine expressed in UTA, pass the month in
 * which the fine is applied. A commercial year shorter than 12 months
 * multiplies by its number of months instead; compute that from `getUtm`.
 * Never throws.
 *
 * @example
 * getUta(2026);    // { ok: true, value: 873624 }
 * getUta(2026, 6); // { ok: true, value: 858072 }
 */
export function getUta(year: number, month = 12): Result<number, UtmError> {
  const r = lookup(year, month);
  return r.ok ? ok(r.value * 12) : r;
}
