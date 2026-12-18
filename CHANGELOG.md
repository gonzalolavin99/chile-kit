# Changelog

All notable changes to `chile-kit` are listed here, newest first. Versions follow [Semantic Versioning](https://semver.org/); until 1.0.0 a minor version may change the API.

## 0.1.0 (not published yet)

First release. Everything in [`docs/PLAN.md`](docs/PLAN.md) §5:

- Core: `"YYYY-MM-DD"` date helpers without `Date`, `Result` type, `normalizeText`, `chileToday` with the Chilean time zones.
- `chile-kit/rut`: validate, clean, format, mask as you type, compute the check digit, fictitious RUTs for tests.
- `chile-kit/money`: `formatCLP`, `parseCLP`, IVA, *boletas de honorarios* 2020–2028.
- `chile-kit/holidays`: national holidays 2000–2035 built from the laws, one-off and regional holidays, *irrenunciables*, Easter.
- `chile-kit/business-days`: `standard`, `administrative`, `banking` and `civil` calendars.
- `chile-kit/indicators`: UF from the UF of the 9th and the IPC, UTM 2013–2026 and UTA.
- `chile-kit/geo`: 16 regions, 56 provinces and 346 communes with CUT codes, checked against the SUBDERE list.
- `chile-kit/phone`: parse, normalize to E.164 and format Chilean numbers.
- `chile-kit/plates`: vehicle and motorcycle plates, old and current layouts.
- `chile-kit` command: `rut`, `holidays`, `business-days` and `uf`.
- ESM and CommonJS builds with types, checked from a packed tarball in CI, with size budgets per entry.
