# chile-utils

Zero-dependency TypeScript utilities for Chilean software: RUT, public holidays, business days, CLP/IVA, *boletas de honorarios*, UF/UTM, regions and communes, phone numbers and vehicle plates.

> **Status: 0.1.0, not on npm yet.** Every module below is implemented and tested (100 % coverage, Node 22 and 24, `TZ=UTC` and `TZ=America/Santiago`). The design and backlog are in [`docs/PLAN.md`](docs/PLAN.md) and the changes in [`CHANGELOG.md`](CHANGELOG.md).

The package and this repository were called `chile-kit` until the first release; the npm name `chile-kit` belongs to someone else.

## Why

Every Chilean project rewrites the same helpers, and they break in the same places: RUTs with `K` or leading zeros, holiday lists hard-coded per year, off-by-one dates around `America/Santiago` daylight saving time, UF values that need an API call. `chile-utils` aims to get these right once, offline, with every rule backed by a cited source and tested against official published data.

## Install

```sh
npm install chile-utils   # once published; Node 22 or newer, or any bundler
```

ESM and CommonJS both work, with types:

```ts
import { formatRut } from 'chile-utils/rut';        // ESM / TypeScript
const { formatRut } = require('chile-utils/rut');   // CommonJS
```

## Quick start

```ts
import { formatRut, isValidRut } from 'chile-utils/rut';
import { addBusinessDays } from 'chile-utils/business-days';
import { honorarios } from 'chile-utils/money';

isValidRut('12.345.678-5'); // true
formatRut('123456785'); // '12.345.678-5'
addBusinessDays('2026-12-23', 3); // { ok: true, value: '2026-12-29' }
honorarios.fromGross(100_000, 2026); // { gross: 100000, retention: 15250, net: 84750, rate: 0.1525, year: 2026 }
```

Import each module from its own path (`chile-utils/rut`, `chile-utils/holidays`, …) to load only what you use; sizes are in [`docs/PLAN.md`](docs/PLAN.md) §5.10. The examples in this README were checked against the 0.1.0 build.

## Modules

| Import | What it does |
|---|---|
| `chile-utils/rut` | Validate, clean, format, mask-as-you-type, generate fictitious RUTs for tests |
| `chile-utils/holidays` | National, regional and one-off holidays (2000–2035), *irrenunciables* |
| `chile-utils/business-days` | Add/count business days (standard, administrative, banking, civil calendars) |
| `chile-utils/money` | Format/parse CLP, IVA, *boleta de honorarios* gross ↔ net by year |
| `chile-utils/indicators` | UF daily series from IPC (Central Bank method), UTM/UTA |
| `chile-utils/geo` | 16 regions and 346 communes with official codes |
| `chile-utils/phone` | Normalize Chilean numbers to E.164, detect mobile/landline |
| `chile-utils/plates` | Vehicle plate validation and formatting |

Plus a CLI: `npx chile-utils holidays 2027 --region RM`.

## Core helpers

Date and text helpers shared by every module. Import them from `chile-utils` (there is no `chile-utils/core` subpath): `toCalendarDate`, `isValidDate`, `toPlainDate`, `addDays`, `dayOfWeek`, `compare`, `daysBetween`, `isLeapYear`, `daysInMonth`, `normalizeText`, `ok`, `err`, `dateErrorMessagesEs`, and `chileToday` with `CHILE_ZONES`. Dates are `"YYYY-MM-DD"` strings from 1900 to 9999; no JS date object is used.

```ts
import { addDays, chileToday, dayOfWeek, toCalendarDate, normalizeText } from 'chile-utils';
addDays('2024-02-28', 1); // '2024-02-29'
dayOfWeek('2026-12-07'); // 1 (Monday)
toCalendarDate('2026-02-30'); // { ok: false, error: 'INVALID_DAY', message: '…' }
normalizeText(' Ñuñoa '); // 'Nunoa'
chileToday(new Date('2026-04-05T02:59:59Z')); // '2026-04-04' (23:59 in Santiago)
chileToday(new Date(), 'Pacific/Easter'); // today on Easter Island
```

## RUT (`chile-utils/rut`)

```ts
import { cleanRut, computeDv, formatRut, isValidRut, maskRutInput, parseRut } from 'chile-utils/rut';
isValidRut('12.345.678-5'); // true (dots, spaces, Unicode dashes, lowercase k and leading zeros are fine)
parseRut('12.345.678-9'); // { ok: false, error: 'BAD_DV', message: '…' }
formatRut('123456785'); // '12.345.678-5' (invalid input comes back as cleanRut(input))
formatRut('123456785', { dots: false }); // '12345678-5'
cleanRut(' 0012.345.678-k '); // '12345678K'
computeDv(12345678); // '5'
maskRutInput('1234'); // '123-4' (format as you type, never throws)
```

Error codes: `EMPTY`, `INVALID_CHARS`, `TOO_SHORT`, `TOO_LONG`, `BAD_DV`, with Spanish texts in `rutErrorMessagesEs`. `generateRut({ seed, min, max })` returns a deterministic **fictitious** RUT for tests and demos; never use it as real data.

## Money (`chile-utils/money`)

```ts
import { formatCLP, iva, ivaFromGross, parseCLP } from 'chile-utils/money';
formatCLP(1234567); // '$1.234.567'
formatCLP(-1234); // '-$1.234'
formatCLP(1234.5, { decimals: 2, symbol: false }); // '1.234,50'
parseCLP('$ 1.234.567'); // { ok: true, value: 1234567 }
parseCLP('1,234'); // { ok: false, error: 'AMBIGUOUS', message: '…' }
iva(1000); // { net: 1000, iva: 190, gross: 1190 }
ivaFromGross(1190); // { net: 1000, iva: 190, gross: 1190 }
```

Amounts round to the nearest peso, half away from zero (`iva(50)` gives 10 because 9,5 goes up). Error codes: `EMPTY`, `INVALID_FORMAT`, `AMBIGUOUS`, `OUT_OF_RANGE`, with Spanish texts in `moneyErrorMessagesEs`.

*Boletas de honorarios* (withholding rate per year, 2020–2028, as published by the SII):

```ts
import { honorarios } from 'chile-utils/money';
honorarios.retentionRate(2026); // 0.1525
honorarios.fromGross(100000, 2026); // { gross: 100000, retention: 15250, net: 84750, rate: 0.1525, year: 2026 }
honorarios.fromNet(84750, 2026); // same result: the smallest gross whose net is exactly 84750
```

A year outside the table throws `RangeError`, so a missing rate is never guessed.

## Holidays (`chile-utils/holidays`)

```ts
import { easterSunday } from 'chile-utils/holidays';
easterSunday(2026); // '2026-04-05'
easterSunday(2027); // '2027-03-28'
```

Western (Gregorian) Easter, for years 1900–9999, checked against a published table for 1900–2100.

```ts
import {
  getHolidays,
  isHoliday,
  nextHoliday,
  getHolidaysBetween,
  getIrrenunciables,
} from 'chile-utils/holidays';
getHolidays(2026);           // { ok: true, value: [{ date: '2026-01-01', name: 'Año Nuevo', … }, …] }
isHoliday('2026-09-18');     // { ok: true, value: true }
nextHoliday('2026-12-13');   // { ok: true, value: { date: '2026-12-25', name: 'Navidad', … } }
getHolidaysBetween('2026-09-01', '2026-09-30'); // 18 and 19 September
getIrrenunciables(2026);     // 1 Jan, 1 May, 18 and 19 Sep, 25 Dec (retail workers)
getHolidays(2040);           // { ok: false, error: 'YEAR_OUT_OF_RANGE', … }

// Regional and commune holidays are added only when you ask for them:
isHoliday('2026-06-07', { region: 'CL-AP' });  // true: Arica y Parinacota, Ley 20.663
isHoliday('2026-08-20', { commune: '16101' }); // true: Chillán, Ley 20.768
getHolidays(2023, { includeRegional: true });  // every regional holiday too
```

National holidays for 2000–2035 from the permanent rules of Chilean law, each with its law in `source` and in [`docs/SOURCES.md`](docs/SOURCES.md): fixed days, Easter, the moves to Monday of Ley 19.668, the Ley 20.299 rule for 31 October, the extra days around 18 September and 2 January, and the winter-solstice holiday from a cited table. A moved holiday keeps its original day in `movedFrom`. One-off national holidays declared by law for a single day are included too (17 and 20 September 2010, 16 September 2022, the 2002 and 2017 census days, …). Regional and commune holidays (two permanent laws and fifteen single-year laws, 2011–2024) are added with the `region` (ISO 3166-2:CL code), `commune` (five-digit CUT code) or `includeRegional` options. The national lists for 2015–2026 are tested day by day against lists built separately from the laws (`test/fixtures/holidays/`). Each holiday also says whether it is *irrenunciable* for retail workers (Ley 19.973 and later laws), and `getIrrenunciables(year)` lists only those days. Not yet included: election days.

## Business days (`chile-utils/business-days`)

```ts
import { addBusinessDays, countBusinessDays, isBusinessDay } from 'chile-utils/business-days';

addBusinessDays('2026-09-17', 1);               // { ok: true, value: '2026-09-21' }
addBusinessDays('2026-12-19', 0);               // '2026-12-21': n = 0 moves a closed day to the next open one
isBusinessDay('2026-12-31', { calendar: 'banking' }); // false: banks close to the public
isBusinessDay('2026-12-19', { calendar: 'civil' });   // true: Saturday counts for civil procedure
countBusinessDays('2026-12-01', '2026-12-31');  // 20 (days after the 1st); { inclusive: true } → 21
```

Four calendars, each with its law in [`docs/SOURCES.md`](docs/SOURCES.md): `standard` (Monday to Friday without holidays), `administrative` (the same, Ley 19.880 art. 25), `banking` (also 31 December, Ley General de Bancos art. 38) and `civil` (Monday to Saturday without holidays, Código de Procedimiento Civil art. 66). Every function takes the `region`, `commune` and `includeRegional` options of `chile-utils/holidays` and `extraHolidays` for your own closed days. Also `nextBusinessDay`, `previousBusinessDay` and `businessDaysInMonth(year, month)`. Dates must be in 2000–2035, like the holidays.

## UF (`chile-utils/indicators`)

```ts
import { computeUfPeriod } from 'chile-utils/indicators';

// UF of 9 October 2026 and the September 2026 IPC (0.4 %, written as a fraction)
const r = computeUfPeriod({ uf9: 41130.94, ipc: 0.004, year: 2026, month: 10 });
// r.value[0]  → { date: '2026-10-10', value: 41136.24 }
// r.value[30] → { date: '2026-11-09', value: 41295.46 }
```

The Banco Central method: from the 10th of a month to the 9th of the next, each day is the UF of the 9th times (1 + IPC)^(d / D), rounded to two decimals. Tested against every published UF from January 2025 to December 2026, to the cent. You supply the UF of the 9th and the IPC; nothing is fetched.

## UTM and UTA (`chile-utils/indicators`)

```ts
import { getUta, getUtm } from 'chile-utils/indicators';

getUtm(2026, 12); // { ok: true, value: 72802 }
getUta(2026);     // { ok: true, value: 873624 }: 12 × the UTM of December
getUta(2026, 6);  // { ok: true, value: 858072 }: for a fine applied in June 2026
```

Monthly table from January 2013 to December 2026, as the SII publishes it. The UTA follows the Código Tributario (art. 8 n° 10): 12 times the UTM of the last month of the commercial year, or of the month a fine is applied. Months outside the table return `OUT_OF_RANGE`.

## Regions and communes (`chile-utils/geo`)

```ts
import { communesByRegion, findCommune, getCommune, regionOf } from 'chile-utils/geo';

findCommune('nunoa');       // { ok: true, value: { code: '13120', name: 'Ñuñoa', province: '131', region: '13', aliases: [] } }
findCommune('Stgo');        // Santiago (13101), through an alias
getCommune('16101');        // Chillán
regionOf('16101');          // { ok: true, value: { code: '16', iso: 'CL-NB', roman: 'XVI', name: 'Ñuble', shortName: 'Ñuble' } }
communesByRegion('CL-RM');  // the 52 communes of the Región Metropolitana
```

The 16 regions, 56 provinces and 346 communes with their CUT codes (Código Único Territorial). The first two digits of a commune code are its region and the first three its province. `findCommune` ignores accents, letter case, apostrophes and hyphens, and accepts a few other spellings (`Coihaique`, `Paihuano`, `Llay-Llay`, `Santiago Centro`). Region lookups take the CUT code or the ISO code (`CL-RM`).

## Phone numbers (`chile-utils/phone`)

```ts
import { formatPhone, normalizePhone, parsePhone } from 'chile-utils/phone';

parsePhone('09 1234 5678');     // { ok: true, value: { e164: '+56912345678', national: '912345678', type: 'mobile' } }
parsePhone('(2) 2123 4567');    // landline, areaCode '2'
parsePhone('800 123 456');      // special, service 'toll-free'
parsePhone('8123 4567');        // { ok: false, error: 'LEGACY_FORMAT', … } (old 8-digit format)
normalizePhone('56912345678');  // { ok: true, value: '+56912345678' }
formatPhone('322123456');       // { ok: true, value: '+56 32 212 3456' }
```

Numbers have 9 digits: a leading 9 for mobiles, or an area code (`2` for Santiago, 23 two-digit codes from SUBTEL) for landlines. Special numbers are `600`, `800`, `809`, `700` and `300`. Since 2016 a number can move between fixed and mobile service, so `type` tells the range the number comes from, not the network that serves it today.

## Vehicle plates (`chile-utils/plates`)

```ts
import { formatPlate, parsePlate, plateType } from 'chile-utils/plates';

parsePlate('bb·bb·12');           // { ok: true, value: { plate: 'BBBB12', letters: 'BBBB', digits: '12', type: 'vehicle', format: 'LLLL-NN' } }
plateType('BBB10');               // 'motorcycle'
formatPlate('ab1234');            // { ok: true, value: 'AB-1234' }
formatPlate('bbbb12', { style: 'dot' }); // { ok: true, value: 'BBBB·12' }
parsePlate('ABCD12', { strict: true });  // { ok: false, error: 'INVALID_SERIES', … }
```

Vehicles (cars, trucks, trailers) have 6 characters: `LL-NNNN` (until 2007), `LLLL-NN` (today) and `LLLLL-N` (from 2026, DS 114/2025). Motorcycles have 5: `LL-NNN`, `LLL-NN` and `LLLL-N`. The decree lists no letters, so any A–Z letter is accepted; `strict` checks the current vehicle series against its 18 consonants and the numbers 10 to 99.

## Command line (`chile-utils`)

```sh
npx chile-utils rut 12345678                    # 12.345.678-5
npx chile-utils rut --validate 12.345.678-5     # valid 12.345.678-5
npx chile-utils holidays 2027 --region RM       # 2027-01-01  Año Nuevo …
npx chile-utils business-days add 2026-12-20 10 # 2027-01-05
npx chile-utils business-days is 2026-12-31 --calendar banking   # no
npx chile-utils uf --uf9 39000.12 --ipc 0.004 --month 2027-01    # 2027-01-10  39005.14 …
```

`--json` prints machine-readable output and `--help` lists every command. The exit code is 0 when done, 1 on invalid input (including a RUT that fails `--validate`) and 2 on wrong usage.

## Principles

- No runtime dependencies, no network calls.
- Calendar dates as `"YYYY-MM-DD"`, never `Date`, for calendar logic.
- Validators return typed results instead of throwing on user input.
- Every data table is cited in `docs/SOURCES.md`.

## Development

```bash
npm ci
npm run lint && npm run typecheck
npm test
npm run build && npm run smoke && npm run size
```

See [CONTRIBUTING.md](CONTRIBUTING.md).

## License

[MIT](LICENSE) © 2026 Gonzalo Lavín
