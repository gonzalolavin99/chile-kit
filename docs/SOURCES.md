# Sources

Every legal rule and data table in `chile-kit` must be backed by an entry here (see CONTRIBUTING.md). Never code a rule from memory.

Each entry: what it backs (module and file), the official source (law/decree number and article, or the publishing institution and document title), the URL title, the retrieval date (YYYY-MM-DD), and the fixture that checks it.

| Backs | Source | Retrieved | Fixture |
| --- | --- | --- | --- |
| `src/core/today.ts` (`chileToday`, expected days in its tests) | IANA time zone database as shipped with the runtime (Node 22: ICU 78.3, tzdata 2026e): `America/Santiago` UTC−3 in summer and UTC−4 in winter, changing at 24:00 of the first Saturday of April and of September; `America/Punta_Arenas` UTC−3 all year since 2017; `Pacific/Easter` two hours behind the mainland. The code does not hard-code these rules; only the test expectations do. | 2026-12-13 | `test/core/today.test.ts` |
| `src/rut/rut.ts` (`computeDv`, check digit of the RUT) | Módulo 11 check digit: weights 2–7 cycling from the rightmost body digit, `11 − (sum mod 11)`, 11 → `0`, 10 → `K` (docs/PLAN.md §5.1). This is the algorithm used by the Servicio de Registro Civil e Identificación and the SII; no official publication of the algorithm was found online when this was written, so it is backed by hand-computed examples and an independent second implementation instead. | 2026-12-13 | `test/rut/rut.test.ts` (hand-computed bodies), `test/property/rut.property.test.ts` (independent implementation for bodies 0–20 000 and 2 000 generated RUTs) |
| `src/money/iva.ts` (`IVA_RATE` = 0.19) | Decreto Ley N° 825 de 1974, Ley sobre Impuesto a las Ventas y Servicios, art. 14 (general VAT rate). SII, "Impuestos indirectos" (sii.cl/aprenda_sobre_impuestos/impuestos/impuestos_indirectos.htm): "A partir del 1 de Octubre de 2003 dicho tributo se aplica con una tasa del 19%." | 2026-12-13 | `test/money/money.test.ts` (`uses 19 % by default`) |

