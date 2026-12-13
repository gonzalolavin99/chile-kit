import type { Rule } from './rules';

/** One national holiday, with the years in which its rule applies. Every entry is cited in docs/SOURCES.md. */
export interface CatalogEntry {
  id: string;
  name: string;
  nameEn: string;
  kind: 'civil' | 'religious';
  rule: Rule;
  /** First year in which the rule applies. */
  validFrom: number;
  /** Last year in which the rule applies; open-ended when absent. */
  validTo?: number;
  source: string;
}

const LEY_2977 = 'Ley 2.977 (1915), art. 1';

/**
 * National holidays defined by permanent rules, 2000 onwards (docs/PLAN.md §5.2).
 * One-off holidays (elections, census, single-year laws) and regional
 * holidays are separate (CK-09). Order is the tie-break for two holidays on
 * the same day.
 */
export const CATALOG: readonly CatalogEntry[] = [
  {
    id: 'new-year',
    name: 'Año Nuevo',
    nameEn: "New Year's Day",
    kind: 'civil',
    rule: { type: 'fixed', month: 1, day: 1 },
    validFrom: 2000,
    source: LEY_2977,
  },
  {
    id: 'new-year-monday',
    name: 'Feriado adicional de Año Nuevo',
    nameEn: "Extra New Year's holiday",
    kind: 'civil',
    rule: { type: 'conditional', month: 1, day: 2, ifMonth: 1, ifDay: 1, weekdays: [7] },
    validFrom: 2017,
    source: 'Ley 20.983 (2016), artículo único',
  },
  {
    id: 'good-friday',
    name: 'Viernes Santo',
    nameEn: 'Good Friday',
    kind: 'religious',
    rule: { type: 'easterOffset', days: -2 },
    validFrom: 2000,
    source: LEY_2977,
  },
  {
    id: 'holy-saturday',
    name: 'Sábado Santo',
    nameEn: 'Holy Saturday',
    kind: 'religious',
    rule: { type: 'easterOffset', days: -1 },
    validFrom: 2000,
    source: LEY_2977,
  },
  {
    id: 'labour-day',
    name: 'Día Nacional del Trabajo',
    nameEn: 'Labour Day',
    kind: 'civil',
    rule: { type: 'fixed', month: 5, day: 1 },
    validFrom: 2000,
    source: 'Código del Trabajo; Ley 19.973 (2004), art. 2',
  },
  {
    id: 'navy-day',
    name: 'Día de las Glorias Navales',
    nameEn: 'Navy Day',
    kind: 'civil',
    rule: { type: 'fixed', month: 5, day: 21 },
    validFrom: 2000,
    source: LEY_2977,
  },
  {
    id: 'indigenous-peoples-day',
    name: 'Día Nacional de los Pueblos Indígenas',
    nameEn: "National Indigenous Peoples' Day",
    kind: 'civil',
    rule: { type: 'solstice' },
    validFrom: 2021,
    source: 'Ley 21.357 (2021), artículo único y artículo transitorio',
  },
  {
    id: 'saint-peter-and-saint-paul',
    name: 'San Pedro y San Pablo',
    nameEn: 'Saint Peter and Saint Paul',
    kind: 'religious',
    rule: { type: 'movedToMonday', of: { type: 'fixed', month: 6, day: 29 } },
    validFrom: 2000,
    source: 'Ley 18.432 (1985); Ley 19.668 (2000)',
  },
  {
    id: 'corpus-christi',
    name: 'Corpus Christi',
    nameEn: 'Corpus Christi',
    kind: 'religious',
    rule: { type: 'movedToMonday', of: { type: 'easterOffset', days: 60 } },
    validFrom: 2000,
    validTo: 2006,
    source: 'Ley 18.607 (1987); Ley 19.668 (2000); replaced by Ley 20.148 (2007)',
  },
  {
    id: 'our-lady-of-mount-carmel',
    name: 'Virgen del Carmen',
    nameEn: 'Our Lady of Mount Carmel',
    kind: 'religious',
    rule: { type: 'fixed', month: 7, day: 16 },
    validFrom: 2007,
    source: 'Ley 20.148 (2007), art. 1',
  },
  {
    id: 'assumption',
    name: 'Asunción de la Virgen',
    nameEn: 'Assumption of Mary',
    kind: 'religious',
    rule: { type: 'fixed', month: 8, day: 15 },
    validFrom: 2000,
    source: LEY_2977,
  },
  {
    id: 'national-unity-day',
    name: 'Día de la Unidad Nacional',
    nameEn: 'National Unity Day',
    kind: 'civil',
    rule: { type: 'nthWeekday', month: 9, weekday: 1, n: 1 },
    validFrom: 2000,
    validTo: 2001,
    source: 'Ley 19.588 (1998); repealed by Ley 19.793 (2002)',
  },
  {
    id: 'independence-eve-monday',
    name: 'Fiestas Patrias (feriado adicional)',
    nameEn: 'National holidays (extra day)',
    kind: 'civil',
    rule: { type: 'conditional', month: 9, day: 17, ifMonth: 9, ifDay: 18, weekdays: [2] },
    validFrom: 2007,
    source: 'Código del Trabajo, art. 35 ter (Ley 20.215, 2007)',
  },
  {
    id: 'independence-eve-friday',
    name: 'Fiestas Patrias (feriado adicional)',
    nameEn: 'National holidays (extra day)',
    kind: 'civil',
    rule: { type: 'conditional', month: 9, day: 17, ifMonth: 9, ifDay: 18, weekdays: [6] },
    validFrom: 2017,
    source: 'Ley 20.983 (2016), artículo único',
  },
  {
    id: 'independence-day',
    name: 'Independencia Nacional',
    nameEn: 'Independence Day',
    kind: 'civil',
    rule: { type: 'fixed', month: 9, day: 18 },
    validFrom: 2000,
    source: LEY_2977,
  },
  {
    id: 'army-day',
    name: 'Día de las Glorias del Ejército',
    nameEn: 'Army Day',
    kind: 'civil',
    rule: { type: 'fixed', month: 9, day: 19 },
    validFrom: 2000,
    source: LEY_2977,
  },
  {
    id: 'army-day-friday',
    name: 'Fiestas Patrias (feriado adicional)',
    nameEn: 'National holidays (extra day)',
    kind: 'civil',
    rule: { type: 'conditional', month: 9, day: 20, ifMonth: 9, ifDay: 18, weekdays: [3] },
    validFrom: 2007,
    source: 'Código del Trabajo, art. 35 ter (Ley 20.215, 2007)',
  },
  {
    id: 'two-worlds-day',
    name: 'Encuentro de Dos Mundos',
    nameEn: 'Meeting of Two Worlds',
    kind: 'civil',
    rule: { type: 'movedToMonday', of: { type: 'fixed', month: 10, day: 12 } },
    validFrom: 2000,
    source: 'Ley 3.810 (1921); Ley 19.668 (2000)',
  },
  {
    id: 'evangelical-churches-day',
    name: 'Día Nacional de las Iglesias Evangélicas y Protestantes',
    nameEn: 'Reformation Day',
    kind: 'religious',
    rule: { type: 'evangelical' },
    validFrom: 2008,
    source: 'Ley 20.299 (2008), arts. 1 y 2',
  },
  {
    id: 'all-saints',
    name: 'Día de Todos los Santos',
    nameEn: "All Saints' Day",
    kind: 'religious',
    rule: { type: 'fixed', month: 11, day: 1 },
    validFrom: 2000,
    source: LEY_2977,
  },
  {
    id: 'immaculate-conception',
    name: 'Inmaculada Concepción',
    nameEn: 'Immaculate Conception',
    kind: 'religious',
    rule: { type: 'fixed', month: 12, day: 8 },
    validFrom: 2000,
    source: LEY_2977,
  },
  {
    id: 'christmas',
    name: 'Navidad',
    nameEn: 'Christmas Day',
    kind: 'religious',
    rule: { type: 'fixed', month: 12, day: 25 },
    validFrom: 2000,
    source: LEY_2977,
  },
];
