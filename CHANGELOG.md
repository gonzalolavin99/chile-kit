# Changelog

All notable changes to `chile-utils` are listed here, newest first. Versions follow [Semantic Versioning](https://semver.org/); until 1.0.0 a minor version may change the API.

## 0.1.0 (not published yet)

First release, published as `chile-utils` (the npm name `chile-kit` belongs to someone else). Everything in [`docs/PLAN.md`](docs/PLAN.md) §5:

- Core: `"YYYY-MM-DD"` date helpers without `Date`, `Result` type, `normalizeText`, `chileToday` with the Chilean time zones.
- `chile-utils/rut`: validate, clean, format, mask as you type, compute the check digit, fictitious RUTs for tests.
- `chile-utils/money`: `formatCLP`, `parseCLP`, IVA, *boletas de honorarios* 2020–2028.
- `chile-utils/holidays`: national holidays 2000–2035 built from the laws, one-off and regional holidays, *irrenunciables*, Easter.
- `chile-utils/business-days`: `standard`, `administrative`, `banking` and `civil` calendars.
- `chile-utils/indicators`: UF from the UF of the 9th and the IPC, UTM 2013–2026 and UTA.
- `chile-utils/geo`: 16 regions, 56 provinces and 346 communes with CUT codes, checked against the SUBDERE list.
- `chile-utils/phone`: parse, normalize to E.164 and format Chilean numbers.
- `chile-utils/plates`: vehicle and motorcycle plates, old and current layouts.
- `chile-utils` command: `rut`, `holidays`, `business-days` and `uf`.
- ESM and CommonJS builds with types, checked from a packed tarball in CI, with size budgets per entry.
- Property suites for RUT, business days and money. The money suite found and fixed rounding errors above 10^15 pesos in `formatCLP`, `iva` and `ivaFromGross`; `iva` now throws when the gross would be above the largest safe integer.
- Security: `SECURITY.md`, publishing only from `main` through the `npm` environment with provenance, installs without install scripts and registry signature checks (npm 11) in CI.
