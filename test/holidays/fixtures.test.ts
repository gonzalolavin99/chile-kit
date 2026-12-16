import { describe, expect, it } from 'vitest';
import { getHolidays } from '../../src/holidays/index';
import y2015 from '../fixtures/holidays/2015.json';
import y2016 from '../fixtures/holidays/2016.json';
import y2017 from '../fixtures/holidays/2017.json';
import y2018 from '../fixtures/holidays/2018.json';
import y2019 from '../fixtures/holidays/2019.json';
import y2020 from '../fixtures/holidays/2020.json';
import y2021 from '../fixtures/holidays/2021.json';
import y2022 from '../fixtures/holidays/2022.json';
import y2023 from '../fixtures/holidays/2023.json';
import y2024 from '../fixtures/holidays/2024.json';
import y2025 from '../fixtures/holidays/2025.json';
import y2026 from '../fixtures/holidays/2026.json';

interface YearFixture {
  year: number;
  holidays: { date: string; name: string; law: string }[];
}

/**
 * CK-10 (docs/PLAN.md §5.2.2): the national holidays of each year must equal
 * the list built from the laws, exactly. A difference is a bug in the rules
 * or a missing override, never a reason to edit the fixture. Election days
 * and regional holidays are not in these lists (see docs/SOURCES.md).
 */
const fixtures: YearFixture[] = [
  y2015,
  y2016,
  y2017,
  y2018,
  y2019,
  y2020,
  y2021,
  y2022,
  y2023,
  y2024,
  y2025,
  y2026,
];

describe('national holidays 2015–2026 match the lists built from the laws', () => {
  it('has one fixture per year, 2015 to 2026', () => {
    expect(fixtures.map((f) => f.year)).toEqual([
      2015, 2016, 2017, 2018, 2019, 2020, 2021, 2022, 2023, 2024, 2025, 2026,
    ]);
  });

  it.each(fixtures)('$year: same dates, same count', (fixture) => {
    const r = getHolidays(fixture.year);
    if (!r.ok) throw new Error(r.message);
    expect(r.value.map((h) => h.date)).toEqual(fixture.holidays.map((h) => h.date));
  });

  it.each(fixtures)('$year: every fixture date is in its year and listed once', (fixture) => {
    const dates = fixture.holidays.map((h) => h.date);
    expect(new Set(dates).size).toBe(dates.length);
    for (const date of dates) expect(date.startsWith(`${fixture.year}-`)).toBe(true);
  });
});
