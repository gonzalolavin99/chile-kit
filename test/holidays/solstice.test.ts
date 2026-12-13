import { describe, expect, it } from 'vitest';
import { JUNE_SOLSTICE_DAY, solsticeDay } from '../../src/holidays/solstice';
import fixture from '../fixtures/holidays/june-solstice-2021-2036.json';

const utc = fixture.utc as Record<string, string>;
const years = Object.keys(JUNE_SOLSTICE_DAY).map(Number);

/** Day of June in continental Chile in winter (UTC−4) of a UTC instant "YYYY-06-DDTHH:MM". */
function chileDay(instant: string): number {
  const ms = Date.parse(`${instant}:00Z`) - 4 * 3600 * 1000;
  return new Date(ms).getUTCDate();
}

/**
 * Independent check: June solstice by J. Meeus, "Astronomical Algorithms"
 * (2nd ed.), chapter 27 (mean solstice, table 27.A, corrected by the 24
 * periodic terms of table 27.C), in UT with ΔT taken as 70 seconds.
 * Returns milliseconds since 1970 in UTC.
 */
function meeusJuneSolstice(year: number): number {
  const Y = (year - 2000) / 1000;
  const jde0 =
    2451716.56767 + 365241.62603 * Y + 0.00325 * Y ** 2 + 0.00888 * Y ** 3 - 0.0003 * Y ** 4;
  const T = (jde0 - 2451545) / 36525;
  const rad = Math.PI / 180;
  const W = (35999.373 * T - 2.47) * rad;
  const dl = 1 + 0.0334 * Math.cos(W) + 0.0007 * Math.cos(2 * W);
  const terms: [number, number, number][] = [
    [485, 324.96, 1934.136],
    [203, 337.23, 32964.467],
    [199, 342.08, 20.186],
    [182, 27.85, 445267.112],
    [156, 73.14, 45036.886],
    [136, 171.52, 22518.443],
    [77, 222.54, 65928.934],
    [74, 296.72, 3034.906],
    [70, 243.58, 9037.513],
    [58, 119.81, 33718.147],
    [52, 297.17, 150.678],
    [50, 21.02, 2281.226],
    [45, 247.54, 29929.562],
    [44, 325.15, 31555.956],
    [29, 60.93, 4443.417],
    [18, 155.12, 67555.328],
    [17, 288.79, 4562.452],
    [16, 198.04, 62894.029],
    [14, 199.76, 31436.921],
    [12, 95.39, 14577.848],
    [12, 287.11, 31931.756],
    [12, 320.81, 34777.259],
    [9, 227.73, 1222.114],
    [8, 15.45, 16859.074],
  ];
  const S = terms.reduce((sum, [A, B, C]) => sum + A * Math.cos((B + C * T) * rad), 0);
  const jde = jde0 + (0.00001 * S) / dl;
  return (jde - 2440587.5) * 86400000 - 70000;
}

describe('June solstice table', () => {
  it('covers 2021–2035 with 20 or 21 June', () => {
    expect(years).toEqual(Array.from({ length: 15 }, (_, i) => 2021 + i));
    for (const y of years) expect([20, 21]).toContain(JUNE_SOLSTICE_DAY[y]);
  });

  it('matches the published instants in Chilean winter time (UTC−4)', () => {
    for (const y of years.filter((y) => y !== 2021)) {
      expect(JUNE_SOLSTICE_DAY[y], String(y)).toBe(chileDay(utc[String(y)]!));
    }
  });

  it('uses 21 June for 2021, as Ley 21.357 transitory article says, though the solstice was on the 20th in Chile', () => {
    expect(chileDay(utc['2021']!)).toBe(20);
    expect(JUNE_SOLSTICE_DAY[2021]).toBe(21);
  });

  it('agrees with an independent astronomical computation within 3 minutes', () => {
    for (const [year, instant] of Object.entries(utc)) {
      const published = Date.parse(`${instant}:00Z`);
      expect(Math.abs(meeusJuneSolstice(Number(year)) - published), year).toBeLessThan(180000);
    }
  });

  it('is never within an hour of midnight in Chile after 2021, so the day is not in doubt', () => {
    for (const [year, instant] of Object.entries(utc)) {
      if (year === '2021') continue;
      const local = new Date(Date.parse(`${instant}:00Z`) - 4 * 3600 * 1000);
      const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
      expect(Math.min(minutes, 1440 - minutes), instant).toBeGreaterThanOrEqual(60);
    }
  });

  it('throws outside the table', () => {
    expect(solsticeDay(2026)).toBe(21);
    expect(() => solsticeDay(2020)).toThrow(RangeError);
    expect(() => solsticeDay(2036)).toThrow(RangeError);
  });
});
