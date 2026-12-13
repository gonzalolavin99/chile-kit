/**
 * Day of June of the southern winter solstice in continental Chile, 2021–2035
 * (Ley 21.357, Día Nacional de los Pueblos Indígenas).
 *
 * Data, not an astronomical computation (docs/PLAN.md §5.2.2): the June
 * solstice instants published by F. Espenak and the U.S. Naval Observatory
 * (docs/SOURCES.md), converted to continental Chile's winter time (UTC−4).
 * 2021 is 21 June because the law's transitory article says so, although the
 * solstice fell at 23:32 on the 20th in Chile. The tests check every entry
 * against the published instants and against an independent computation.
 */
export const JUNE_SOLSTICE_DAY: Readonly<Record<number, 20 | 21>> = Object.freeze({
  2021: 21,
  2022: 21,
  2023: 21,
  2024: 20,
  2025: 20,
  2026: 21,
  2027: 21,
  2028: 20,
  2029: 20,
  2030: 21,
  2031: 21,
  2032: 20,
  2033: 20,
  2034: 21,
  2035: 21,
});

/**
 * Day of June of the solstice holiday in `year`.
 *
 * @throws {RangeError} for a year outside the table (2021–2035).
 */
export function solsticeDay(year: number): 20 | 21 {
  const day = JUNE_SOLSTICE_DAY[year];
  if (day === undefined) {
    throw new RangeError(`No solstice date for ${year} (table covers 2021–2035)`);
  }
  return day;
}
