# chile-utils — Build Plan

> The package and the repository were called `chile-kit` until CK-20; that npm name belongs to someone else, so both are now `chile-utils` (§5.11).

> Single source of truth for building `chile-utils`. Every task in the backlog (§10) references a section of this file.
> Status: **in progress**. CK-01 to CK-08 are implemented.

---

## 1. Vision

`chile-utils` is a zero-dependency TypeScript library (plus a small CLI) with the utilities every developer in Chile ends up rewriting badly:

- RUT validation and formatting
- Public holidays (national, regional, "irrenunciables", one-off holidays by law)
- Business-day arithmetic (standard, administrative, banking calendars)
- CLP money formatting, VAT (IVA) and *boleta de honorarios* withholding
- UF / UTM indicators (UF daily series computed from IPC, the way the Central Bank does it)
- Regions and communes (official codes)
- Chilean phone number normalization
- Vehicle plate (patente) validation

The goal is **correctness you can trust**: every rule is backed by a cited legal source and by tests built from official published data.

### Why it matters

- Most existing snippets validate RUTs but silently fail on `K`, dots or leading zeros.
- Holiday lists are usually hard-coded per year and break every January or whenever Congress passes a one-off holiday.
- Date handling around `America/Santiago` daylight saving time produces off-by-one-day bugs (`new Date("2026-04-05")` is parsed as UTC).
- UF values are usually fetched from an API; there is no tested offline implementation of the official interpolation.

### Non-goals

- No network calls at runtime. Ever. Data that changes (UF, UTM, ad-hoc holidays) is bundled data + user-supplied values.
- No AI/ML features.
- Not a tax-advice tool. Rates come from cited sources and are documented as such.
- No real personal data in fixtures (RUTs in tests are generated, names are invented).

---

## 2. Users and use cases

| User | Use case |
|---|---|
| Backend dev | Validate a RUT in a form, compute a payment due date "10 business days from today". |
| Frontend dev | Format `$1.234.567`, mask a RUT as the user types, normalize a phone. |
| Freelancer tool / invoicing app | Compute gross ↔ net for a *boleta de honorarios* for a given year. |
| Fintech / accounting app | Compute UF for any date from the UF of the 9th and the monthly IPC. |
| Scheduling app | Know if a date is a holiday in a specific region (e.g. Arica on 7 June). |

---

## 3. Package design

### 3.1 Principles

1. **Zero runtime dependencies.**
2. **Tree-shakeable subpath exports**: `chile-utils/rut`, `chile-utils/holidays`, `chile-utils/business-days`, `chile-utils/money`, `chile-utils/indicators`, `chile-utils/geo`, `chile-utils/phone`, `chile-utils/plates`. The root export re-exports everything.
3. **Dates are calendar dates, not instants.** Public APIs take and return `PlainDate` strings (`"YYYY-MM-DD"`) or a tiny internal `CalendarDate` type. Never `Date` for calendar logic. A helper converts an instant to the Chilean local date (§5.3.4).
4. **Pure functions, no global state.** Anything configurable is an options object.
5. **Two flavours of every validator**: `isValidX(input): boolean` and `parseX(input): Result<X, XError>` with a typed error code (no thrown exceptions for invalid user input; throw only for programmer errors like wrong argument types).
6. **Data is versioned and cited.** Every data table lives in `src/data/*.ts` with a `source` field (law number, URL title, retrieval date).
7. **ESM + CJS builds with `.d.ts`**, Node ≥ 22, works in browsers and edge runtimes.

### 3.2 Stack

| Concern | Choice |
|---|---|
| Language | TypeScript (strict, `noUncheckedIndexedAccess`) |
| Build | `tsup` (ESM + CJS + d.ts) |
| Tests | `vitest` + `fast-check` (property-based) |
| Lint / format | ESLint (typescript-eslint) + Prettier |
| Bundle budget | `scripts/size.mjs` (`npm run size`): esbuild bundle + minify + gzip per entry, budgets in the script (CK-19) |
| Docs | TypeDoc → static site in `docs-site/` (optional, later) |
| Releases | `CHANGELOG.md` kept by hand and a manual `Release` workflow with npm provenance (CK-20, §5.11); Changesets deferred |
| CI | GitHub Actions: lint, typecheck, tests and build (incl. the exports-map check, scripts/check-exports.mjs) on Node 22/24 × `TZ=UTC` and `TZ=America/Santiago`; `npm audit --audit-level=high` on one job; the packed-package smoke test (ESM and CJS) and the size budgets |

Dev tooling is pinned to exact versions. In December 2026 the maintainer decided to require Node ≥ 22 (engines `>=22`): Node 18 and 20 are past end of life, the package is not published yet, and the current tooling (vitest 5, ESLint 10) needs Node 22.13 or newer to run. CI covers Node 22 and 24. The library code itself only uses `Intl` and plain ECMAScript (tsup target `es2020`), so it may still run on older runtimes, but they are not tested or supported. The lockfile was first regenerated with `npm install --legacy-peer-deps` because npm 10.9 crashed resolving vitest ≥ 4.1.11 peers; with vitest 5 a plain `npm install` works, and `npm ci` works with the committed lockfile.

### 3.3 Repository layout

```
chile-utils/
├─ src/
│  ├─ index.ts                 # re-exports
│  ├─ core/                    # CalendarDate, Result, errors, normalization helpers
│  ├─ rut/
│  ├─ holidays/
│  │  ├─ rules.ts              # rule engine (fixed, moved-to-monday, easter-based, solstice…)
│  │  ├─ catalog.ts            # list of holiday definitions with validity ranges
│  │  └─ overrides.ts          # one-off holidays by year (data)
│  ├─ business-days/
│  ├─ money/
│  ├─ indicators/
│  ├─ geo/
│  ├─ phone/
│  ├─ plates/
│  └─ data/                    # cited data tables
├─ cli/                        # `chile-utils` binary
├─ scripts/                    # build helpers (check-exports.mjs)
├─ test/
│  ├─ fixtures/                # official published lists (holidays per year, UF samples…)
│  └─ property/                # property suites (seeded generators)
├─ docs/
│  ├─ PLAN.md                  # this file
│  ├─ SOURCES.md               # every legal/data source with what it backs
│  └─ adr/                     # architecture decision records
├─ .github/workflows/ci.yml
├─ package.json  tsconfig.json  tsup.config.ts  vitest.config.ts  eslint.config.js
└─ README.md  CONTRIBUTING.md  LICENSE  CHANGELOG.md
```

---

## 4. Core types (`src/core`)

```ts
type PlainDate = `${number}-${number}-${number}`;    // "2026-12-06"

interface CalendarDate { year: number; month: number; day: number }   // month 1-12

type Result<T, E extends string> =
  | { ok: true; value: T }
  | { ok: false; error: E; message: string };
```

Also `type DateInput = PlainDate | CalendarDate` and `type DateError = 'INVALID_FORMAT' | 'INVALID_MONTH' | 'INVALID_DAY' | 'OUT_OF_RANGE'`. Supported range: `1900-01-01` to `9999-12-31`. `core` is exported only from the root (`chile-utils`); there is no `chile-utils/core` subpath, and future modules import `../core/index`.

Helpers (all tested):

- `toCalendarDate(input: unknown): Result<CalendarDate, DateError>` — never throws; accepts only a strict `"YYYY-MM-DD"` string or a `{ year, month, day }` object of integers; validates ranges (Feb 29 only in leap years, months 1–12, years 1900–9999). `isValidDate(input)` is its boolean form; `isLeapYear` and `daysInMonth` are exported too.
- `ok(value)` / `err(error, message)` — build a `Result`.
- `toPlainDate(d: CalendarDate): PlainDate` — zero-padded.
- `addDays`, `dayOfWeek` (ISO, 1 = Monday), `compare`, `daysBetween` — implemented with an epoch-day integer (no `Date`, no time zones). They return plain values and throw `RangeError` on an invalid day or a result outside the supported range (programmer error: validate user input with `toCalendarDate` first).
- `chileToday(now?: Date, zone?: 'America/Santiago' | 'America/Punta_Arenas' | 'Pacific/Easter')` — (CK-03) converts an instant to the local calendar date using `Intl.DateTimeFormat(…, { timeZone })`. `now` is injectable for tests. Implemented in `src/core/today.ts`, the only file in `src/core` allowed to use the JS date object and `Intl` (enforced by `test/core/no-date.test.ts` and a line-level lint exception). It returns a `PlainDate`, throws `TypeError` if `now` is not a date object and `RangeError` for an invalid date, a non-Chilean zone or a day outside 1900–9999. `CHILE_ZONES` lists the three zones. Results follow the tz database shipped with the runtime.
- `normalizeText(s)` — trims, collapses whitespace, removes accents for comparisons (`"Ñuñoa"` vs `"Nunoa"`); it does not change letter case.

Edge cases to cover: year 1900 (not leap), 2000 (leap), 2100 (not leap); negative day offsets; dates before 1900 rejected with an error.

---

## 5. Modules

### 5.1 RUT (`chile-utils/rut`)

**Algorithm (módulo 11):** reverse the digits of the body, multiply by the cycle 2,3,4,5,6,7,2,3…, sum, `dv = 11 - (sum % 11)`; 11 → `0`, 10 → `K`.

API:

| Function | Behaviour |
|---|---|
| `cleanRut(input)` | Remove dots, spaces, hyphens; uppercase `k`; strip leading zeros. |
| `computeDv(body: string \| number)` | Returns `'0'-'9' \| 'K'`. |
| `parseRut(input)` | `Result<{ body: string; dv: string }, 'EMPTY' \| 'INVALID_CHARS' \| 'TOO_SHORT' \| 'TOO_LONG' \| 'BAD_DV'>` |
| `isValidRut(input)` | Boolean shortcut. |
| `formatRut(input, { dots?: boolean; dash?: boolean })` | `12.345.678-5` by default. Throws `TypeError` only on non-string input; invalid RUTs return the cleaned input unchanged (documented). |
| `maskRutInput(partial)` | For "format as you type": tolerates incomplete input, never throws. |
| `generateRut({ seed, min, max })` | Deterministic generator for tests and demos (seeded PRNG, e.g. mulberry32). Explicitly documented as producing **fictitious** RUTs. |

Edge cases: `"0-0"`, body with leading zeros (`"0012345678-5"`), lowercase `k`, unicode dashes (`–`, `—`), full-width digits, body longer than 9 digits, empty string, `null`/`undefined` from JS callers (typed as `unknown` → error, not crash), whitespace inside.

Tests: property — `isValidRut(formatRut(generateRut()))` is always true; changing any single digit makes it invalid (true for mod 11 single-digit errors); `cleanRut(formatRut(x)) === cleanRut(x)`.

Decisions taken in CK-04 (implemented and tested):

- `cleanRut`, `formatRut` throw `TypeError` on non-string input (programmer error); `parseRut`/`isValidRut` take `unknown` and never throw: `null`/`undefined` → `EMPTY`, any other non-string (including numbers) → `INVALID_CHARS`.
- Leading zeros are stripped but the last character is kept, so `"0-0"` cleans to `"0"` and parses as `TOO_SHORT` (a RUT needs a non-zero body). Body length is 1–9 digits.
- Unicode dashes (U+2010–U+2015, U+2212, small and full-width hyphen) count as separators; full-width digits are folded to ASCII with NFKC. The position of the dash is not checked (`"1234567-85"` reads as `12345678-5`).
- `formatRut(x, { dash: false })` keeps the dots: `"12.345.6785"`.
- `maskRutInput` keeps digits and a final `K` only, drops a `K` typed in the middle, stops at 9 body digits + check digit, and does not validate the check digit.
- `generateRut({ seed = 1, min = 1_000_000, max = 99_999_999 })` returns one RUT formatted `12.345.678-5`; the range must be inside 1–999.999.999.
- The property suite (`test/property/rut.property.test.ts`) uses `generateRut` with 2 000 seeds instead of `fast-check`, so it needs no new dev dependency; `fast-check` can replace it later.

### 5.2 Holidays (`chile-utils/holidays`)

#### 5.2.1 Model

```ts
interface Holiday {
  date: PlainDate;
  name: string;                 // Spanish official name
  nameEn?: string;
  kind: 'civil' | 'religious';
  irrenunciable: boolean;       // retail workers' non-waivable holidays (Ley 19.973 and later)
  scope: { type: 'national' } | { type: 'regional'; regions: RegionCode[]; communes?: CommuneCode[] };
  source: string;               // law number / decree
  movedFrom?: PlainDate;        // when a "trasladable" rule moved it
}
```

API: `getHolidays(year, { region?, commune?, includeRegional? })`, `isHoliday(date, opts)`, `nextHoliday(date, opts)`, `getHolidaysBetween(from, to, opts)`, `getIrrenunciables(year, opts)`.

#### 5.2.2 Rule types (rules engine)

Each catalog entry is `{ id, rule, validFrom, validTo?, … }` so the history is reproducible (a holiday that did not exist in 2010 must not appear for 2010).

| Rule | Examples (verify every entry against the law before coding — see §5.2.4) |
|---|---|
| `fixed(month, day)` | 1 Jan, 1 May, 21 May, 16 Jul, 15 Aug, 18 Sep, 19 Sep, 1 Nov, 8 Dec, 25 Dec |
| `movedToMonday(month, day)` | Holidays under the "traslado" law (e.g. San Pedro y San Pablo, Encuentro de Dos Mundos): the law defines which weekdays move to the previous Monday and which to the following Monday. Encode the exact mapping from the law text. |
| `evangelical(month=10, day=31)` | Día de las Iglesias Evangélicas has its own moving rule (Tuesday / Wednesday cases differ). Encode from its law. |
| `easterOffset(n)` | Good Friday (−2), Holy Saturday (−1). Easter via the anonymous Gregorian algorithm (Meeus/Jones/Butcher). |
| `solstice()` | Día Nacional de los Pueblos Indígenas — date of the southern winter solstice (20 or 21 June). Implement a solstice table for the supported year range (data, cited) rather than an astronomical computation, plus a test that each table entry is 20 or 21 June. |
| `override(year, date)` | One-off holidays by law (e.g. extra days around 18 September in some years, election days, census day). Stored in `overrides.ts` with the law number. |
| `regional(...)` | e.g. Arica y Parinacota (7 June), Chillán / Chillán Viejo (20 August). Each with its law and its scope. |

Supported range: **2000–2035**. Outside the range: `getHolidays` returns a `Result` error `'YEAR_OUT_OF_RANGE'` (never silently wrong).

**Decisions taken in CK-07.** `easterSunday(year): PlainDate` lives in `src/holidays/easter.ts` and is public from `chile-utils/holidays` (and the root). It accepts the library's whole date range (1900–9999), throwing `RangeError` outside it or for non-integers and `TypeError` for non-numbers, because it is plain arithmetic and not limited by the holiday catalog's 2000–2035 range. Good Friday and Holy Saturday are left to the rules engine (CK-08) as `addDays(easterSunday(year), -2 | -1)`. The reference table is 1900–2099 from the U.S. Census Bureau plus 2100 from the Royal Observatory of Belgium (docs/SOURCES.md).

**Decisions taken in CK-08.** The catalog (`src/holidays/catalog.ts`) holds the permanent national rules with `validFrom`/`validTo` years; the engine (`src/holidays/rules.ts`) has, besides the rule types above, `nthWeekday` (Día de la Unidad Nacional, first Monday of September, 2000–2001) and `conditional` (a day that is a holiday only when another day falls on given weekdays: 2 January, 17 and 20 September). Laws as read on bcn.cl (docs/SOURCES.md):
- Ley 19.668: Tuesday, Wednesday and Thursday move to the Monday of the same week, Friday to the Monday of the next week; Saturday, Sunday and Monday stay. It applies to 29 June and 12 October from 2000 and to Corpus Christi until Ley 20.148 (6 January 2007) replaced it with 16 July. Corpus Christi (Thursday, Easter + 60) is therefore the Monday Easter + 57 in 2000–2006; this is derived from the two laws, not from a published list.
- Ley 20.299 (from 2008): 31 October on a Wednesday → Friday 2 November; on a Tuesday → Friday 27 October.
- Código del Trabajo art. 35 ter (Ley 20.215, from 2007): Monday 17 September when the 18th is a Tuesday, Friday 20 when the 18th is a Wednesday. Ley 20.983 (from 2017): Friday 17 when the 18th is a Saturday, and Monday 2 January when the 1st is a Sunday.
- Ley 21.357 (from 2021): the day of the southern winter solstice, taken in continental Chile's winter time (UTC−4); the law names no time zone. Magallanes (UTC−3) gives the same days for 2022–2035, as no solstice falls within an hour of midnight. 2021 is 21 June by the law's transitory article.
- The API returns `Result`s: `getHolidays(year)`, `holidaysOn(date)`, `isHoliday(date)`, `getHolidaysBetween(from, to)` (both ends included) and `nextHoliday(date)` (strictly after). Errors: the core date errors, `YEAR_OUT_OF_RANGE` and `INVALID_RANGE`, with `holidayErrorMessagesEs`. National holidays have `scope: { type: 'national' }`; regional ones and the `{ region, commune, includeRegional }` options came with CK-09 (see its decisions below), and `irrenunciable` came with CK-11 (see its decisions in §5.2.3). One-off holidays such as 17 September 2004 (Ley 19.973 art. 1) are CK-09.

**Decisions taken in CK-09 (first part).** One-off national holidays live in `src/holidays/overrides.ts`, each with its law, and are listed with the permanent ones (docs/SOURCES.md):
- 17 September 2004 (Ley 19.973 art. 1), 17 and 20 September 2010 (Ley 20.450) and 16 September 2022 (Ley 21.482), named like the other extra September days.
- Census days: Ley 19.790 makes the census day a holiday and the INE fixes it; that gave 24 April 2002 and 19 April 2017. The 2012 and 2024 censuses had no census day.
- Election and plebiscite days are holidays by Ley 18.700 (art. 169, now art. 180 of DFL 2 of 2017). They are left for a later task because their dates come from Servel and have to be sourced one by one; almost all fall on a Sunday, and the exceptions (Saturday 15 May 2021, Saturday 26 October 2024) are two-day votes.
- The searches on bcn.cl for laws that declare a holiday (published 1999–2026) found no other national one-off holiday in 2000–2026. The regional ones (permanent: 7 June in Arica y Parinacota, Ley 20.663; 20 August in Chillán and Chillán Viejo, Ley 20.768; and about fifteen single-year laws) are the second part of CK-09, with the `{ region, commune, includeRegional }` options.

**Decisions taken in CK-09 (second part).** Regional and commune holidays live in `src/holidays/regional.ts`, each with its law (docs/SOURCES.md), and are added only when the caller asks:
- Options `{ region, commune, includeRegional }` on all five functions. `region` (ISO 3166-2:CL, such as `CL-RM`) adds the holidays of that whole region; `commune` (today's five-digit CUT code) adds the holidays of that commune plus those of its whole region, taken from the code's first two digits; `includeRegional: true` adds all of them. Without options the result is the national list, as before. New errors: `INVALID_REGION`, and `INVALID_COMMUNE` for a code that is not five digits, whose prefix is not a region, or that is not in the `region` also given. Whether a commune code exists is not checked until the geo data (CK-15).
- A scope with `communes` applies only in those communes. A law that names a whole region and part of another (Magallanes and the province of Chiloé, Leyes 21.034 and 21.704) gives two entries on that day, one per scope.
- Commune and region codes are today's. Chillán and Chillán Viejo (Ley 20.768) are listed under Biobío for 2014–2018 and under Ñuble from 2019, because Ñuble was created by Ley 21.033 and started in September 2018; the commune codes are the current ones in every year.
- A holiday's name gives its reason only where the law's text states it (San Lorenzo, Guadalupe de Ayquina, La Pampilla, Día del Minero, the 2018 papal visit, the Battle of Rancagua); otherwise it is "Feriado regional" or "Feriado comunal".
- The list comes from the bcn.cl searches of CK-09: two permanent laws and fifteen single-year laws, 2011–2024. A regional law that those searches missed would be missing here too; CK-10's fixtures are the check.
- Ley 20.783 (Rancagua, 2 October 2014) also makes its day *irrenunciable* for retail workers; CK-11 flags it.

**Decisions taken in CK-10.** `test/fixtures/holidays/<year>.json` holds the national holidays of each year 2015–2026 (date, name, law), and `test/holidays/fixtures.test.ts` checks that `getHolidays(year)` returns exactly those dates, in order, with the same count:
- The official list of Gobierno Digital ("Feriados legales de Chile", apis.digital.gob.cl/fl) could not be read from the environment where CK-10 was made. With the owner's agreement, the lists were built from the laws themselves (docs/SOURCES.md) with a short script written apart from `src/`, then checked by hand: 2015–2016 against calendariochile.com and 2025–2026 against 24horas.cl, leaving out elections and regional holidays. They agree. When the official list can be read, compare it with these files; a difference is still a bug in the rules, not in the fixture, unless the official list itself is shown to be wrong.
- Election and plebiscite days (Ley 18.700) are not in the fixtures, because the library does not list them yet (see the CK-09 decisions). When they are added, add them to these fixtures too.
- Regional holidays are not in the fixtures: they only check the national list. The regional laws of CK-09 still rest on the bcn.cl searches alone.
- All twelve years matched on the first run; no rule or override had to change.

#### 5.2.3 Irrenunciables

Flag the days that are non-waivable for retail workers (currently 1 Jan, 1 May, 18 Sep, 19 Sep, 25 Dec — verify current law, and the special rules about 17/20 September when 18–19 fall on certain weekdays). Expose `getIrrenunciables(year)`.

**Decisions taken in CK-11.** Every `Holiday` now has `irrenunciable: boolean`, and `getIrrenunciables(year, options?)` returns the flagged holidays of a year in date order, with the same `region`/`commune`/`includeRegional` options and errors as `getHolidays`. The rules live in `src/holidays/irrenunciables.ts`, each with its law (docs/SOURCES.md), read on bcn.cl:
- Ley 19.973 art. 2 (DO 10 September 2004): 1 January, 1 May, 18 September and 25 December "de cada año". It is applied from the day it was published, so 2004 has only 18 September and 25 December. Ley 20.629 (DO 14 September 2012) added 19 September, from 2012.
- Single days named by a law: 19 and 20 September 2010 (Ley 20.465), 19 September 2011 (Ley 20.538), 2 October 2014 in the commune of Rancagua (Ley 20.783, inciso 2, regional: only with the commune or `includeRegional`) and the 2017 census day (Ley 17.374 art. 44 as replaced by Ley 20.992, published in February 2017).
- 17 and 20 September are not irrenunciable in any other year: Ley 20.215 (Código del Trabajo art. 35 ter), Ley 20.983, Leyes 19.973 art. 1, 20.450 and 21.482 declare those days holidays without that word, and the Dirección del Trabajo says the same. Neither is 2 January (Ley 20.983) nor the 2002 census day (Ley 19.790 only made it a holiday).
- Not modelled: the shops that Ley 19.973 art. 2 leaves out (clubs, restaurants, entertainment, airports, casinos, fuel stations and pharmacies on duty, among others), the rest from 21:00 on 17 September to 06:00 on 20 September for retail workers, and irrenunciable election days (Ley 19.973 art. 3; Ley 21.341 for 15 and 16 May 2021), because election days are not listed yet. A bcn.cl search for "feriado irrenunciable" (27 results, all read) found no other law in 2000–2026.

#### 5.2.4 Data validation process (mandatory)

1. For every year 2015–2026, store the official published list as a fixture in `test/fixtures/holidays/<year>.json` (dates + names), with the source noted in `docs/SOURCES.md`.
2. Test: `getHolidays(year)` equals the fixture **exactly** (same dates, same count). Differences are bugs in rules or missing overrides, never "fix the fixture".
3. For future years (2027–2035) only rules apply; document that one-off holidays can be added by law and will need a release.

#### 5.2.5 Edge cases

- Two holidays on the same date (e.g. a moved holiday landing on another one): both kept, `isHoliday` true once.
- Holidays falling on Sunday are **not** moved unless a law says so.
- Elections: some are on Sundays (already non-working) — still listed as holidays because the law declares them.
- Regional holiday requested without region → excluded by default (`includeRegional: false`).

### 5.3 Business days (`chile-utils/business-days`)

#### 5.3.1 Calendars

| Calendar | Non-business days |
|---|---|
| `standard` | Saturday, Sunday, national holidays |
| `administrative` | Same as standard (Ley 19.880 defines "días hábiles administrativos" as Monday–Friday excluding holidays). Kept as a named alias so callers express intent. |
| `banking` | Standard + 31 December (banks closed to the public). Verify against CMF/banking rules and document the source. |
| `civil` | Monday–Saturday excluding holidays (civil procedure counts Saturdays as business days unless stated otherwise — verify and cite). |

All accept `{ region }` to include regional holidays, and `{ extraHolidays: PlainDate[] }`.

#### 5.3.2 API

`isBusinessDay(date, opts)`, `addBusinessDays(date, n, opts)` (n may be negative; n = 0 returns the same date if it is a business day, otherwise the next one — document this), `nextBusinessDay`, `previousBusinessDay`, `countBusinessDays(from, to, { inclusive })`, `businessDaysInMonth(year, month, opts)`.

#### 5.3.3 Properties to test

- `countBusinessDays(d, addBusinessDays(d, n)) === n` for business-day `d` and n ≥ 0.
- `addBusinessDays(addBusinessDays(d, n), -n) === d` for business-day `d`.
- Result of `addBusinessDays` is always a business day (n ≠ 0).
- Monotonic: n1 < n2 ⇒ result1 < result2.

**Decisions taken in CK-12.** `src/business-days/business-days.ts`, read on bcn.cl (docs/SOURCES.md):
- `banking` adds 31 December to `standard` for every year 2000–2035. The Ley General de Bancos (DFL 3 of 1997) art. 38 says banks do not serve the public (since 2019 "presencialmente") on Saturdays and on 31 December, "salvo autorización" of the regulator, and that those days are not legal holidays except for bills of exchange. Ley 21.521 rewrote art. 38 without that rule from 1 August 2025, and Ley 21.791 (DO 17 December 2025) put it back; no 31 December falls in the gap. CMF exceptions for single branches are not modelled.
- `administrative`: Ley 19.880 art. 25, terms of days are *días hábiles* and "son inhábiles los días sábados, los domingos y los festivos". Same days as `standard`.
- `civil`: Código de Procedimiento Civil art. 66, terms of days of that Code "se entenderán suspendidos durante los feriados", and Sundays are *feriados* while Saturdays are not (derechopedia.cl, "Plazo procesal"). It is for CPC terms only: terms of the Código Civil (art. 50) run on every day, and labour courts have their own rule (Código del Trabajo art. 435).
- Options: `calendar` (default `standard`), the `region`/`commune`/`includeRegional` options of `chile-utils/holidays` with the same errors, and `extraHolidays` (any valid days). New errors `INVALID_CALENDAR`, `INVALID_EXTRA_HOLIDAY`, `INVALID_COUNT`; Spanish messages in `businessDayErrorMessagesEs`. Every date, input or result, must be in 2000–2035, else `YEAR_OUT_OF_RANGE`.
- `addBusinessDays(d, 0)` is `d` when it is a business day, else the next one. `nextBusinessDay` and `previousBusinessDay` are strictly after and before. `countBusinessDays(from, to)` counts the days after `from` up to `to`, so the §5.3.3 property holds; `{ inclusive: true }` counts `from` too; `to` before `from` is `INVALID_RANGE`. `businessDaysInMonth(year, month)` returns the list of days (its `length` is the count).
- The §5.3.3 properties are checked in `test/property/business-days.property.test.ts` with a seeded generator (400 cases over the four calendars, a region and `extraHolidays`), as the RUT suite does, instead of adding `fast-check`.

#### 5.3.4 Time zones

- `chileToday()` with an injected `now` around DST transitions: last instant before the change, first instant after, and a date at 23:30 UTC (already "tomorrow" or still "today" depending on offset).
- Magallanes (`America/Punta_Arenas`) has no DST since 2017; Easter Island (`Pacific/Easter`) has its own offset. Tests for both.
- CI runs the whole suite with `TZ=UTC` and `TZ=America/Santiago`; results must be identical.

### 5.4 Money (`chile-utils/money`)

| Function | Notes |
|---|---|
| `formatCLP(amount, { symbol?, decimals? })` | `$1.234.567`; negative as `-$1.234`; default 0 decimals. Do **not** depend on `Intl` locale data availability (some runtimes ship small ICU); implement grouping manually and test against `Intl` where available. |
| `parseCLP(input)` | Accepts `"$ 1.234.567"`, `"1234567"`, `"1.234.567,50"`; returns `Result<number, …>`. Rejects ambiguous `"1,234"`. |
| `iva(net, { rate = 0.19 })` / `fromGross(gross)` | Rounding to the nearest peso (half up) — document rounding and test with values ending in .5. |
| `honorarios.retentionRate(year)` | Withholding rate table (data, cited: Ley 21.133 and any later law changing the schedule). Out-of-range year → error. |
| `honorarios.fromGross(gross, year)` / `fromNet(net, year)` | `retention = round(gross × rate)`, `net = gross − retention`. `fromNet` must invert exactly: search the integer gross whose net equals the target; if no integer gross yields it exactly, return the smallest gross with net ≥ target and flag `exact: false`. |

Property: `fromGross(fromNet(n).gross).net >= n` and difference ≤ 1 peso.

Decisions taken in CK-05 (implemented and tested):

- The IVA pair is `iva(net, { rate })` and `ivaFromGross(gross, { rate })`, both returning `{ net, iva, gross }` in whole pesos. The name `ivaFromGross` (instead of `fromGross`) avoids a clash with `honorarios.fromGross` in the root export.
- Rounding everywhere is to the nearest peso, half away from zero, after removing binary floating-point noise (`50 × 0.19` = 9,5 → 10; −9,5 → −10 for credit notes). The net is rounded to whole pesos before computing VAT. For every whole-peso net, `ivaFromGross(iva(net).gross).net === net` (tested for 0–200 000 and large values).
- `formatCLP` writes negatives as `-$1.234` (Intl `es-CL` writes `$-1.234`, so the Intl comparison covers non-negative amounts only); `decimals` goes from 0 to 4; non-finite or unsafe amounts throw `RangeError`.
- `parseCLP` returns `Result<number, 'EMPTY' | 'INVALID_FORMAT' | 'AMBIGUOUS' | 'OUT_OF_RANGE'>`. A comma followed by exactly three digits with no dot before it (`"1,234"`) is `AMBIGUOUS`; a dot that is not a thousands separator (`"1.5"`) is `INVALID_FORMAT`. Spaces anywhere are ignored, `-$1.234` and `$-1.234` are both accepted.

Decisions taken in CK-06 (implemented and tested):

- The API is a frozen namespace object, `honorarios.retentionRate(year)`, `honorarios.fromGross(gross, year)` and `honorarios.fromNet(net, year)`, so the root export has no bare `fromGross`. Both amount functions return `{ gross, retention, net, rate, year }` in whole pesos.
- The rate table covers 2020–2028, the years the SII publishes (docs/SOURCES.md). Other years throw `RangeError` instead of guessing; 2019 and the years after 2028 can be added once a source is cited. Rates are stored in basis points and the retention is computed with integer arithmetic (half away from zero), so `100 000` in 2026 gives exactly `15 250`.
- `fromNet` needs no `exact` flag: raising the gross by one peso raises the net by 0 or 1 (the rate is below 50 %), so every whole-peso net is reached exactly. When two grosses give the same net, the smaller one is returned. Tested for every net 0–50 000 in every year, plus large values.
- Amounts must be from 0 to `HONORARIOS_MAX_AMOUNT` (10^12 pesos), which keeps the arithmetic exact; `fromNet` also throws when the gross it would need is above that limit.

Property suite for §5.4 (after CK-20, `test/property/money.property.test.ts`, seeded generator, 3 000 cases per property): `parseCLP(formatCLP(n)) === n` for every safe whole amount; `formatCLP` rounds amounts with up to 4 decimals exactly as a BigInt reference; its output always has the Chilean shape and parses back (except 3 decimals under 1 000, `AMBIGUOUS` on purpose); `iva` and `ivaFromGross` add up and invert each other; `fromNet` returns the smallest gross with exactly that net; `fromGross` keeps `round(gross × rate)` exactly. It found two bugs with amounts near the top of the safe range, both fixed:

- `roundHalfAwayFromZero` snapped to 15 significant digits to remove binary noise, which from 10^15 up changed the whole-peso digits (`formatCLP(1234567890123456.5)` gave `$1.234.567.890.123.460`). It now leaves values from 10^15 up as they are; a double there has no noise below the peso.
- `iva` and `ivaFromGross` computed `net × rate` and `gross / (1 + rate)` in floating point, which drifts by a few pesos above about 10^15. They now read the rate as the decimal it is written as (0.19 = 19/100) and divide with exact integers (BigInt), so the result is exact for every safe amount, and `iva` throws `RangeError` when the gross would be above `Number.MAX_SAFE_INTEGER` instead of returning an inexact number.

### 5.5 Indicators (`chile-utils/indicators`)

#### 5.5.1 UF

Official methodology (Banco Central de Chile): the UF changes daily from the 10th of month *m* to the 9th of month *m+1*, so that it accumulates the CPI (IPC) variation of month *m−1* geometrically over the period.

```
UF(d) = UF(9 of m) × (1 + ipc)^(k / D)
  k = days elapsed since the 9th of m
  D = number of days in the period (10 of m → 9 of m+1)
```
Rounded to 2 decimals. **Verify the exact formula and rounding against the Central Bank's published methodology before coding**, then confirm with fixtures.

API: `computeUfPeriod({ uf9: number, ipc: number, year, month }) → Array<{ date, value }>`.

Optional data package (later, separate entry `chile-utils/indicators/data`): historical UF on the 9th + monthly IPC, so `getUf(date)` works offline for past dates. Keeps the core small.

Fixtures: ≥ 12 periods of officially published daily UF values. Test: every computed value equals the published one to the cent.

Edge cases: IPC negative (UF decreases), IPC zero, periods crossing February (28/29 days) and year end.

**Decisions taken in CK-13.** `src/indicators/uf.ts`, from the Banco Central de Chile methodology note "Unidad de Fomento (UF)" (docs/SOURCES.md):
- The formula above is the official one, with d from 1 (the 10th) to D (the 9th of the next month) and D the number of days from the 10th to the 9th, so D equals the days of month *m*. Every day multiplies the published UF of the 9th, at two decimals, by (1 + ΔIPC/100)^(d/D); days are not chained. Values are rounded to two decimals, half up on the exact binary value (`toFixed(2)`).
- `ipc` is a fraction (`0.004` for 0.4 %), as in the CLI example of §6, and must be the variation the INE publishes, with its decimals. Validation returns a `Result` (`INVALID_UF`, `INVALID_IPC`, `INVALID_MONTH`, `OUT_OF_RANGE`) and never throws.
- Fixtures: every daily UF of 2025 and 2026 as listed by the SII (`test/fixtures/uf/daily-2025.json`, `daily-2026.json`) and the monthly IPC (`ipc.json`). The 23 periods from 10 January 2025 to 9 December 2026 match to the cent, including negative IPC (December 2024, June 2025, December 2025), zero IPC (August and October 2025, February and June 2026) and February periods of 28 days. A leap February is covered by unit tests only.
- The IPC of each period in `ipc.json` is the one-decimal value that reproduces its published days. All of them, December 2024 to October 2026, equal the INE figures in the SII UTM tables (CK-14). The function does not model historical methods older than the current note.

#### 5.5.2 UTM / UTA

Monthly UTM table (data, cited). `getUtm(year, month)`, `uta(year) = 12 × UTM of December` (verify definition). Out of range → error.

**Decisions taken in CK-14.** `src/indicators/utm.ts` (docs/SOURCES.md):
- Data: every UTM from January 2013 to December 2026 as the SII lists it, one page per year. `UTM_FIRST` and `UTM_LAST` say the range; anything outside returns `OUT_OF_RANGE` (a `Result`, never a throw). New months are a data change.
- `getUta(year, month = 12)` returns 12 × the UTM of `month`. Código Tributario art. 8 n° 10 defines the UTA as the UTM of the last month of the commercial year × 12 (or × its number of months if shorter), and, for fines, 12 × the UTM in force when the fine is applied. December is the calendar commercial year; other months cover fines and other closing months. A shorter commercial year is left to the caller.
- The definition in the plan was right. The SII tables also confirm it: their UTA column is always 12 × UTM.
- The tests check the data against itself too: each UTM equals the month before × (1 + the INE IPC of two months before), rounded to whole pesos as art. 8 n° 10 says. It holds for all 166 months where it can be checked. This is a check of the typed data, not a rule the code applies: the law that sets the monthly update was not read for this task.

### 5.6 Geography (`chile-utils/geo`)

- 16 regions with official code (CUT), roman numeral, name, short name, ISO 3166-2 code (`CL-RM`, …).
- 346 communes with CUT code, region, province.
- `findCommune(name)` accent/case-insensitive, with aliases (`"Stgo"`, `"Santiago Centro"`).
- `communesByRegion(code)`, `regionOf(commune)`.
- Data source: SUBDERE/INE official list; note the date. Test: count = 346, codes unique, every commune maps to an existing region.

**Decisions taken in CK-15.** `src/geo/data.ts` holds 16 regions, 56 provinces and 346 communes; `src/geo/geo.ts` the lookups (docs/SOURCES.md):
- The codes come from the MINSAL list of CUT codes already used in CK-09 (346 codes), and every name and every commune's province were checked against the BCN list "Regiones, provincias y comunas de Chile". They agree except where BCN is older than Marga Marga (2010) and Ñuble region (2018), and in a few spellings.
- After CK-15 was merged, the owner supplied the official SUBDERE list (`CUT_2018_v04.xls`, stored as `test/fixtures/geo/subdere-cut-2018.json`). All 16 regions, 56 provinces and 346 communes have the same codes and the same grouping. Two names changed to follow it: the region "Magallanes y de la Antártica Chilena", and `Coyhaique` for both the commune and the province ("Coihaique" stays as an alias). SUBDERE writes "Los Alamos", "Los Angeles" and "Ranquil" without accents; the library keeps `Los Álamos`, `Los Ángeles` and `Ránquil`, and the test compares those names without accents. Every other name, `Paiguano` and `Santiago` included, is the same as SUBDERE's.
- Names: `Santiago` (not "Santiago Centro"), `Estación Central`, `Vichuquén`, `Ñuñoa`, `Antártica`, `Padre Las Casas`, `Paiguano`, `Coyhaique`. Aliases are conveniences, not official names: `Santiago Centro`, `Stgo`, `Stgo Centro`, `Coihaique`, `Paihuano`, `Aisén`, `Llay-Llay`, `Llay Llay`, `La Calera`, `Chol Chol`, `Marchigüe`, `Rapa Nui`, `Til Til`. Towns that are not communes (Puerto Natales, Puerto Williams) are not aliases.
- A province's code is the first three digits of its communes' codes; its region, the first two. The test checks each province's number of communes against the Wikipedia table and the BCN grouping, and that the region codes agree with the holidays module (`REGION_OF_CUT_PREFIX`).
- API: `REGIONS`, `PROVINCES`, `COMMUNES` (frozen, in code order), `getRegion` (CUT `'13'` or ISO `'CL-RM'`), `getProvince`, `getCommune`, `findCommune(name)`, `provincesByRegion`, `communesByRegion`, `communesByProvince`, `regionOf(communeCode)`. All return a `Result` with `INVALID_CODE`, `NOT_FOUND` or `INVALID_NAME`. `findCommune` matches whole names only, ignoring accents, case, apostrophes, hyphens and extra spaces; a search by prefix for autocomplete is not included. `regionOf` takes a code; start from a name with `findCommune`.
- The holidays module still does not check that a commune code exists: doing so would put the 346 codes in the `holidays` bundle. Callers can check with `getCommune` first.

### 5.7 Phone (`chile-utils/phone`)

- Normalize to E.164 (`+56912345678`).
- Mobile: 9 digits starting with 9. Landline: 9 digits starting with the area code (Santiago `2`, regions two-digit codes) — encode the numbering plan from the regulator (SUBTEL) and cite.
- Accept `+56 9 1234 5678`, `09 1234 5678`, `(2) 2123 4567`, `56912345678`.
- `parsePhone` → `{ e164, type: 'mobile' | 'landline' | 'special', areaCode? }` or error.
- Edge cases: 600/800 numbers (`special`), old 8-digit mobiles (pre-2012 format) → `LEGACY_FORMAT` error with hint.

**Decisions taken in CK-16.** `src/phone/data.ts` holds the numbering data and `src/phone/phone.ts` the functions (docs/SOURCES.md):
- National numbers have 9 digits. A leading 9 is a mobile number. A landline starts with an area code: `2` for Santiago or one of 23 two-digit codes. The 24 codes and their zones come from the SUBTEL table "Area Code in Chile" sent to the ITU on 2 July 2014 (the "add a 2" change of 2012–2013). The digit after the area code is not checked.
- Since 5 September 2016 a number can move between fixed and mobile service (SUBTEL to the ITU, 8 September 2016). So `type` says which range the number comes from, not which network serves it today. Long-distance dialing no longer exists, but the area code is still the start of every landline number.
- Special numbers follow SUBTEL Resolución Exenta N° 1.319 of 2004: `600` + 7 digits (requested mass calls), `800` + 6 (toll-free), `809` + 6 (unsolicited mass calls), `700` + 4 (information) and `300` + 4 (voice messaging). They come back as `type: 'special'` with a `service`. The 2026 change to that resolution (prefix `702` for mass calls of state bodies, in full use from March 2027) was read only in a news article (emol.com, 4 June 2026) and is not included yet.
- Accepted input: `+56`, `0056` or a bare `56` in front, the old trunk `0` (`09 …`, `02 …`), and spaces, dots, slashes, parentheses and any dash. Full-width digits are folded with NFKC. Other country codes fail with `INVALID_COUNTRY_CODE`.
- Any 8-digit number starting with 2–9 fails with `LEGACY_FORMAT`: it may be an old mobile (add a 9 in front) or an old landline (add a 2 after the area code), and the library cannot tell which. `09 8123 4567` is read as the modern mobile `+56 9 8123 4567`, not as an old mobile dialed with `09`.
- A 9-digit number that starts with neither 9 nor a known area code (for example `1…`, `8…` or `44…`) fails with `UNKNOWN_PREFIX`. Ranges outside the 2014 table, such as VoIP numbers, were not researched for this task.
- `formatPhone` writes `+56 9 1234 5678`, `+56 2 2123 4567`, `+56 32 212 3456`, `600 123 4567`, `800 123 456` and `700 1234` (styles `international`, `national`, `e164`). These groupings are a common layout, not a regulator rule.

### 5.8 Vehicle plates (`chile-utils/plates`)

- Formats: old `AB·1234` (2 letters + 4 digits) and current `BBBB·12` (4 letters + 2 digits, restricted alphabet without vowels and some letters — verify the allowed set), motorcycles (verify formats).
- `parsePlate`, `formatPlate`, `plateType`.

**Decisions taken in CK-17.** `src/plates/plates.ts` holds the functions (docs/SOURCES.md):
- A plate is letters followed by digits; the count of each gives the layout. Decreto Supremo N° 53 of 1984 (MTT), art. 2, as in force on 16 June 2015: four letters and two digits for vehicles of four or more wheels, trailers and semi-trailers (`LLLL-NN`), two letters and three digits for vehicles of two or three wheels (`LL-NNN`); art. 2 bis: three letters and two digits for motorcycles once the earlier series runs out (`LLL-NN`). Decreto Supremo N° 114 of 2025 (Diario Oficial of 16 January 2026): five letters and one digit for vehicles (`LLLLL-N`) and four letters and one digit for motorcycles (`LLLL-N`) once the Registro Civil declares the current series used up. The older vehicle layout of two letters and four digits (`LL-NNNN`, until 2007) comes from a secondary source; the original 1984 wording of art. 2 was not read.
- Vehicle layouts have 6 characters and motorcycle layouts 5, so `plateType` needs no guess. `type` is `'vehicle'` for cars, trucks, buses, trailers and semi-trailers alike, because the decree gives them one layout.
- DS 53 does not list which letters a series uses, and has no check digit. By default every letter A–Z is accepted (not Ñ). `{ strict: true }` also checks the current vehicle series (`LLLL-NN`) against the 18 consonants B C D F G H J K L P R S T V W X Y Z and the numbers 10 to 99, taken from secondary sources. The letters of the motorcycle series and of the 2026 series are not checked: news of DS 114 speaks of more than 40 million combinations for `LLLLL-N`, more than 18 letters allow, so the letter set is not known.
- Not modelled: the check digit that the Registro Civil prints on the vehicle's register (it is not part of the plate), green plates for electric vehicles (DS 114, same layout), and special plates (diplomatic, police, armed forces, temporary).

### 5.9 CLI (`cli/`)

```
npx chile-utils rut 12345678          # → 12.345.678-5
npx chile-utils rut --validate 12.345.678-5
npx chile-utils holidays 2027 [--region RM]
npx chile-utils business-days add 2026-12-20 10
npx chile-utils uf --uf9 39000.12 --ipc 0.004 --month 2027-01
```

No CLI framework dependency (parse `process.argv` by hand) to keep zero deps; `--json` flag for machine output; exit code 1 on invalid input.

**Decisions taken in CK-18.** `cli/run.ts` holds the commands and `cli/main.ts` the entry; tsup builds them into one self-contained ESM file, `dist/cli.js` (Node 22, with a `#!/usr/bin/env node` line), named in `bin`:
- `run(argv)` returns `{ stdout, stderr, code }` and never throws, so the unit tests call it directly; `scripts/smoke-cli.mjs` (`npm run smoke`, in CI after the build) runs the built binary.
- Exit codes: 0 done, 1 invalid input (the library's `Result` error, printed as `Error CODE: message`, or a RUT that fails `--validate`), 2 wrong usage (unknown command or option, missing or extra arguments, a flag without its value), with the help text.
- `rut`: digits alone are a body and get their check digit; with a dash or a K the input is a full RUT, which is checked and formatted. `--validate` prints `valid <rut>` or fails with code 1.
- `holidays <year>` and the `business-days` commands (`add`, `next`, `count`, `is`) take `--region` (`RM`, `rm` or `CL-RM`), `--commune` and, for business days, `--calendar`. `uf` takes `--uf9`, `--ipc` (a fraction) and `--month YYYY-MM` and lists the 10th to the 9th.
- Messages are in English, like the library's. Options may be written `--flag value` or `--flag=value`; a negative number such as `-3` is an argument.

### 5.10 Package checks (CK-19)

**Decisions taken in CK-19.**
- No `size-limit` dependency. `scripts/size.mjs` bundles each built ESM entry with esbuild (already installed by tsup), minified and tree-shaken as an app bundler would, gzips it at level 9 and compares it with its budget (1 kB = 1000 bytes). `npm run size` runs in CI after the build and fails when an entry is over.
- Budgets, with the size at the time in brackets: `rut`, `money`, `indicators`, `phone`, `plates` 3 kB (1.2 to 2.1 kB); `geo` 15 kB (4.8 kB); `holidays` 7 kB (5.7 kB); `business-days` 8 kB (6.4 kB); root `chile-utils` 20 kB (17.7 kB).
- `holidays` and `business-days` are above the 3 kB target of §7 because they carry the holiday catalog built from the laws (CK-08 to CK-11); `business-days` includes `holidays`. Shrinking them would mean dropping data, so the budget follows the data, with about 1.5 kB of room. The root bundles every module and is only a guard.
- `scripts/smoke-package.mjs` (part of `npm run smoke`) runs `npm pack`, unpacks the tarball into a temporary `node_modules/chile-utils` and runs `test/smoke/consumer.mjs` (import) and `test/smoke/consumer.cjs` (require) on every subpath and the root, plus the packed `dist/cli.js`. It needs no network.
- The root and each subpath are separate bundles, so a function imported from both is two copies, not the same object; the smoke test compares results, not identity.

### 5.11 Release (CK-20)

**Decisions taken in CK-20.**
- `"private": true` is gone and the version is `0.1.0`; `publishConfig.access` is `public`, `prepublishOnly` runs the build, and `npm run publish:dry` runs `npm publish --dry-run`. CI runs that dry run on the Node 22 · UTC job, so a broken package fails the PR.
- `.github/workflows/release.yml` runs only by hand (`workflow_dispatch`). By default it runs every check and the dry run and publishes nothing. A real publish needs the "publish" box ticked and an `NPM_TOKEN` repository secret, and uses `--provenance`.
- Changesets is not added: it would be the project's first new dev dependency since the scaffold, and one release by hand does not need it. `CHANGELOG.md` is written by hand; Changesets can come later if releases become frequent.
- **Package name (decided after CK-20):** the npm name `chile-kit` already belonged to another publisher (version 1.1.1, a similar Chilean toolkit, checked 2026-12-18), so the owner chose `chile-utils`, free on npm on 2026-12-18 together with `chileutils` and `chile_utils`. The package, its imports and the command are `chile-utils`, and the owner renames the GitHub repository to `chile-utils` too, so `repository.url` matches it (npm trusted publishing checks it).
- **Release security (after CK-20):** `SECURITY.md` asks for private reports. `release.yml` runs only from `main`, inside the `npm` environment, on Node 24 (npm 11, which supports trusted publishing), and both workflows install with `npm ci --ignore-scripts` and check `npm audit signatures`. The first publish uses a short-lived granular token in that environment; after it, npm trusted publishing (OIDC) replaces the token, which is then deleted (CONTRIBUTING, "Releasing"). Repository settings that code cannot set (a ruleset on `main`, Dependabot alerts, secret scanning, private vulnerability reporting, read-only workflow permissions) are applied by the owner in GitHub.

---

## 6. Error handling conventions

- Public validators never throw on bad user input; they return `Result`.
- Error codes are stable string literals exported as a union per module (`RutError`, `HolidayError`, …) and documented.
- `message` is English. For UIs, each module exports a Spanish map per error union, named `<module>ErrorMessagesEs: Readonly<Record<XError, string>>` (e.g. `dateErrorMessagesEs`, later `rutErrorMessagesEs`).

---

## 7. Quality bar (definition of done for v1.0)

- [ ] All modules in §5 implemented with the listed API.
- [x] Holiday fixtures 2015–2026 match exactly.
- [x] UF fixtures (≥ 12 periods) match to the cent (23 periods, CK-13).
- [x] Property suites for RUT, business days, money (seeded generators in `test/property/`, no `fast-check`).
- [x] Coverage ≥ 95 % lines and branches (`vitest --coverage`): 100 %.
- [x] CI green on Node 22/24 × TZ UTC/America_Santiago (see §3.2), with `npm audit --audit-level=high` clean.
- [x] Size budgets (`npm run size`, in CI): each subpath ≤ 3 kB min+gzip except `geo` (data) ≤ 15 kB, `holidays` ≤ 7 kB, `business-days` ≤ 8 kB and the root ≤ 20 kB (see §5.10).
- [x] Every data table has an entry in `docs/SOURCES.md`.
- [x] README with examples for every module.
- [ ] Published to npm with provenance (`npm publish --provenance`).

---

## 8. Test strategy

| Layer | What |
|---|---|
| Unit | Each function, every edge case listed in §5. |
| Fixture | Official data (holidays per year, UF daily values, communes list). |
| Property | Seeded generators (no `fast-check`): invariants in §5.1, §5.3.3, §5.4 (`test/property/`). |
| Cross-runtime | The packed tarball, installed in a temporary folder, imported from a tiny ESM and a CJS script in CI (`test/smoke/`, `scripts/smoke-package.mjs`). |
| Type tests | `expectTypeOf` for public types (`vitest` type testing). |

Command set (must work offline after `npm ci`):

```
npm ci
npm run lint
npm run typecheck
npm test               # vitest run
npm run test:coverage
npm run build
npm run size
```

---

## 9. Milestones

| # | Milestone | Content |
|---|---|---|
| M0 | Scaffold | Tooling, CI, core types |
| M1 | RUT + money | §5.1, §5.4 |
| M2 | Holidays | §5.2 with fixtures |
| M3 | Business days | §5.3 incl. time zones |
| M4 | Indicators | §5.5 |
| M5 | Geo, phone, plates | §5.6–5.8 |
| M6 | CLI + docs + release | §5.9, README, SOURCES, npm |

---

## 10. Backlog (ready for the agent factory)

Each task: one PR, references its ID in the title (`CK-07: …`), includes tests, keeps CI green. "Depends" must be merged first.

| ID | Task | Depends | Acceptance criteria |
|---|---|---|---|
| CK-01 | Scaffold: package.json, tsconfig strict, tsup (ESM+CJS+d.ts), vitest, ESLint, Prettier, subpath exports map, CI workflow (matrix Node × TZ); docs/SOURCES.md skeleton | — | `npm ci && npm run lint && npm run typecheck && npm test && npm run build` pass in CI; exports map resolves every subpath |
| CK-02 | Core: `PlainDate`, `CalendarDate`, epoch-day arithmetic, `dayOfWeek`, `Result`, `normalizeText` | CK-01 | Leap-year and range tests; no `Date` used in arithmetic |
| CK-03 | Core: `chileToday` with injectable `now` and zones | CK-02 | DST transition tests for Santiago; Punta Arenas and Easter Island tests |
| CK-04 | RUT module complete (§5.1) | CK-02 | All edge cases + property tests |
| CK-05 | Money: `formatCLP`, `parseCLP`, IVA | CK-02 | Rounding .5 cases; compare with `Intl` when available |
| CK-06 | Honorarios table + `fromGross`/`fromNet` | CK-05 | Table cited in SOURCES.md; inversion property |
| CK-07 | Easter algorithm + tests 1900–2100 against a reference table | CK-02 | Matches published Easter dates |
| CK-08 | Holiday catalog + rules engine (fixed, movedToMonday, evangelical, easterOffset, solstice) with validity ranges | CK-07 | Each rule unit-tested with the law's own examples |
| CK-09 | Overrides data (one-off holidays 2000–2026) + regional holidays | CK-08 | Sources cited |
| CK-10 | Holiday fixtures 2015–2026 + exact-match test | CK-09 | All years match exactly |
| CK-11 | Irrenunciables API | CK-10 | Tests per year incl. special 17/20 Sep cases |
| CK-12 | Business days: calendars + API (§5.3) | CK-10 | Property suite §5.3.3 |
| CK-13 | UF period computation + fixtures | CK-02 | ≥ 12 periods match to the cent |
| CK-14 | UTM/UTA table + API | CK-02 | Sources cited |
| CK-15 | Geo data + lookups | CK-02 | 346 communes, unique codes, accent-insensitive search |
| CK-16 | Phone parsing | CK-02 | All formats in §5.7 |
| CK-17 | Plates | CK-02 | Old + new + motorcycle formats |
| CK-18 | CLI | CK-04, CK-10, CK-12, CK-13 | Smoke tests run the built binary |
| CK-19 | Smoke tests ESM/CJS + size-limit budgets | CK-18 | Budgets enforced in CI |
| CK-20 | README examples, SOURCES.md complete, Changesets, publish workflow; remove "private": true from package.json | all | Dry-run publish succeeds |

### Later ideas (not v1)

- `chile-utils/indicators/data` with historical UF/UTM.
- Folio/DTE helpers (SII electronic invoice document types).
- Spanish number-to-words for checks and invoices (`"un millón doscientos mil pesos"`).
- React hooks package (`useRutInput`).

---

## 11. Risks and open questions

| Risk | Mitigation |
|---|---|
| Legal rules misremembered (holiday moving rules, retention rates) | Never code from memory: each rule PR must quote the law article in `SOURCES.md` and pass official fixtures. |
| New one-off holidays passed by Congress | Overrides are data; document a release process; `extraHolidays` option for users. |
| npm name `chile-kit` taken by another publisher (found in CK-20) | Renamed to `chile-utils` before the first publish (§5.11). |
| Fixture data accidentally containing personal data | Only public, non-personal data (dates, values, communes). Generated RUTs only. |
| `Intl` differences across runtimes | Manual formatting; `Intl` only used for time-zone conversion, tested in CI. |
| Dev tooling drops support for older Node versions | Exact pins (see §3.2). Engines follow the oldest Node line the tooling still supports (Node ≥ 22 since December 2026); CI runs the full suite on every supported line. `chileToday` (CK-03) depends on the runtime's tz database, which CI checks on Node 22 and 24. |
