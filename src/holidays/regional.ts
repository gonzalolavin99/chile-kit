import type { PlainDate } from '../core/date';

/**
 * ISO 3166-2:CL codes of the 16 regions. `CL-NB` (Ñuble) exists since the
 * region was created in September 2018 (Ley 21.033).
 */
export const REGION_CODES = [
  'CL-AP',
  'CL-TA',
  'CL-AN',
  'CL-AT',
  'CL-CO',
  'CL-VS',
  'CL-RM',
  'CL-LI',
  'CL-ML',
  'CL-NB',
  'CL-BI',
  'CL-AR',
  'CL-LR',
  'CL-LL',
  'CL-AI',
  'CL-MA',
] as const;

/** ISO 3166-2:CL code of a region, such as `'CL-RM'`. */
export type RegionCode = (typeof REGION_CODES)[number];

/**
 * Region of each two-digit prefix of the current five-digit commune codes
 * (Código Único Territorial). Each prefix was checked against the code of the
 * region's capital (docs/SOURCES.md).
 */
export const REGION_OF_CUT_PREFIX: Readonly<Record<string, RegionCode>> = {
  '01': 'CL-TA',
  '02': 'CL-AN',
  '03': 'CL-AT',
  '04': 'CL-CO',
  '05': 'CL-VS',
  '06': 'CL-LI',
  '07': 'CL-ML',
  '08': 'CL-BI',
  '09': 'CL-AR',
  '10': 'CL-LL',
  '11': 'CL-AI',
  '12': 'CL-MA',
  '13': 'CL-RM',
  '14': 'CL-LR',
  '15': 'CL-AP',
  '16': 'CL-NB',
};

/** A regional holiday: every year on one day, or on one date only. */
export interface RegionalEntry {
  id: string;
  when:
    | { type: 'yearly'; month: number; day: number; validFrom: number; validTo?: number }
    | { type: 'once'; date: PlainDate };
  name: string;
  nameEn: string;
  kind: 'civil' | 'religious';
  /** Regions where it applies. With `communes`, only those communes of these regions. */
  regions: readonly RegionCode[];
  /** Current commune codes (CUT) when the law names communes, not whole regions. */
  communes?: readonly string[];
  source: string;
}

// The name gives the reason only where the law's text states it; otherwise it is generic.
const REGIONAL = 'Feriado regional';
const REGIONAL_EN = 'Regional holiday';
const COMMUNAL = 'Feriado comunal';
const COMMUNAL_EN = 'Commune holiday';
const SAN_LORENZO = 'Fiesta de San Lorenzo';
const SAN_LORENZO_EN = 'Feast of Saint Lawrence';
const PAMPILLA = 'Fiesta de La Pampilla';
const PAMPILLA_EN = 'La Pampilla festival';
const MINERO = 'Día del Minero';
const MINERO_EN = "Miners' Day";
const PAPA = 'Visita del Papa Francisco';
const PAPA_EN = 'Visit of Pope Francis';

/** Castro, Ancud, Chonchi, Curaco de Vélez, Dalcahue, Puqueldón, Queilén, Quellón, Quemchi, Quinchao. */
const CHILOE: readonly string[] = [
  '10201',
  '10202',
  '10203',
  '10204',
  '10205',
  '10206',
  '10207',
  '10208',
  '10209',
  '10210',
];

function once(date: string): { type: 'once'; date: PlainDate } {
  return { type: 'once', date: date as PlainDate };
}

/**
 * Regional and commune holidays declared by law, 2000–2026 (CK-09, second part).
 * A law that names a whole region and part of another (Magallanes and the
 * province of Chiloé) is two entries, so that each scope is exact.
 */
export const REGIONAL_HOLIDAYS: readonly RegionalEntry[] = [
  {
    id: 'arica-y-parinacota-7-june',
    when: { type: 'yearly', month: 6, day: 7, validFrom: 2013 },
    name: REGIONAL,
    nameEn: REGIONAL_EN,
    kind: 'civil',
    regions: ['CL-AP'],
    source: 'Ley 20.663 (2013)',
  },
  {
    // Chillán and Chillán Viejo were in Biobío until Ñuble was created in September 2018.
    id: 'chillan-20-august-biobio',
    when: { type: 'yearly', month: 8, day: 20, validFrom: 2014, validTo: 2018 },
    name: COMMUNAL,
    nameEn: COMMUNAL_EN,
    kind: 'civil',
    regions: ['CL-BI'],
    communes: ['16101', '16103'],
    source: 'Ley 20.768 (2014)',
  },
  {
    id: 'chillan-20-august-nuble',
    when: { type: 'yearly', month: 8, day: 20, validFrom: 2019 },
    name: COMMUNAL,
    nameEn: COMMUNAL_EN,
    kind: 'civil',
    regions: ['CL-NB'],
    communes: ['16101', '16103'],
    source: 'Ley 20.768 (2014); Ley 21.033 (2017)',
  },
  {
    id: 'natales-2011',
    when: once('2011-05-31'),
    name: COMMUNAL,
    nameEn: COMMUNAL_EN,
    kind: 'civil',
    regions: ['CL-MA'],
    communes: ['12401'],
    source: 'Ley 20.517 (2011)',
  },
  {
    id: 'rancagua-2014',
    when: once('2014-10-02'),
    name: 'Bicentenario de la Batalla de Rancagua',
    nameEn: 'Bicentenary of the Battle of Rancagua',
    kind: 'civil',
    regions: ['CL-LI'],
    communes: ['06101'],
    source: 'Ley 20.783 (2014)',
  },
  {
    id: 'tarapaca-2015',
    when: once('2015-08-10'),
    name: SAN_LORENZO,
    nameEn: SAN_LORENZO_EN,
    kind: 'religious',
    regions: ['CL-TA'],
    source: 'Ley 20.859 (2015)',
  },
  {
    id: 'tarapaca-2016',
    when: once('2016-08-10'),
    name: SAN_LORENZO,
    nameEn: SAN_LORENZO_EN,
    kind: 'religious',
    regions: ['CL-TA'],
    source: 'Ley 20.941 (2016)',
  },
  {
    id: 'antofagasta-2016',
    when: once('2016-09-08'),
    name: 'Fiesta de Nuestra Señora de Guadalupe de Ayquina',
    nameEn: 'Feast of Our Lady of Guadalupe of Ayquina',
    kind: 'religious',
    regions: ['CL-AN'],
    source: 'Ley 20.942 (2016)',
  },
  {
    id: 'coquimbo-2016',
    when: once('2016-09-20'),
    name: PAMPILLA,
    nameEn: PAMPILLA_EN,
    kind: 'civil',
    regions: ['CL-CO'],
    source: 'Ley 20.953 (2016)',
  },
  {
    id: 'atacama-2017',
    when: once('2017-08-10'),
    name: MINERO,
    nameEn: MINERO_EN,
    kind: 'civil',
    regions: ['CL-AT'],
    source: 'Ley 21.029 (2017)',
  },
  {
    id: 'magallanes-2017',
    when: once('2017-09-21'),
    name: REGIONAL,
    nameEn: REGIONAL_EN,
    kind: 'civil',
    regions: ['CL-MA'],
    source: 'Ley 21.034 (2017)',
  },
  {
    id: 'chiloe-2017',
    when: once('2017-09-21'),
    name: REGIONAL,
    nameEn: REGIONAL_EN,
    kind: 'civil',
    regions: ['CL-LL'],
    communes: CHILOE,
    source: 'Ley 21.034 (2017)',
  },
  {
    id: 'coquimbo-2017',
    when: once('2017-09-20'),
    name: PAMPILLA,
    nameEn: PAMPILLA_EN,
    kind: 'civil',
    regions: ['CL-CO'],
    source: 'Ley 21.036 (2017)',
  },
  {
    id: 'los-rios-2017',
    when: once('2017-10-02'),
    name: REGIONAL,
    nameEn: REGIONAL_EN,
    kind: 'civil',
    regions: ['CL-LR'],
    source: 'Ley 21.037 (2017)',
  },
  {
    id: 'metropolitana-2018',
    when: once('2018-01-16'),
    name: PAPA,
    nameEn: PAPA_EN,
    kind: 'religious',
    regions: ['CL-RM'],
    source: 'Ley 21.065 (2018)',
  },
  {
    id: 'araucania-2018',
    when: once('2018-01-17'),
    name: PAPA,
    nameEn: PAPA_EN,
    kind: 'religious',
    regions: ['CL-AR'],
    source: 'Ley 21.051 (2017)',
  },
  {
    id: 'tarapaca-2018',
    when: once('2018-01-18'),
    name: PAPA,
    nameEn: PAPA_EN,
    kind: 'religious',
    regions: ['CL-TA'],
    source: 'Ley 21.051 (2017)',
  },
  {
    id: 'tarapaca-2023',
    when: once('2023-08-10'),
    name: SAN_LORENZO,
    nameEn: SAN_LORENZO_EN,
    kind: 'religious',
    regions: ['CL-TA'],
    source: 'Ley 21.598 (2023), art. 1',
  },
  {
    id: 'atacama-2023',
    when: once('2023-08-10'),
    name: MINERO,
    nameEn: MINERO_EN,
    kind: 'civil',
    regions: ['CL-AT'],
    source: 'Ley 21.598 (2023), art. 2',
  },
  {
    id: 'antofagasta-2023',
    when: once('2023-09-08'),
    name: REGIONAL,
    nameEn: REGIONAL_EN,
    kind: 'civil',
    regions: ['CL-AN'],
    source: 'Ley 21.609 (2023)',
  },
  {
    id: 'coquimbo-2023',
    when: once('2023-09-20'),
    name: REGIONAL,
    nameEn: REGIONAL_EN,
    kind: 'civil',
    regions: ['CL-CO'],
    source: 'Ley 21.609 (2023)',
  },
  {
    id: 'magallanes-2024',
    when: once('2024-09-21'),
    name: REGIONAL,
    nameEn: REGIONAL_EN,
    kind: 'civil',
    regions: ['CL-MA'],
    source: 'Ley 21.704 (2024)',
  },
  {
    id: 'chiloe-2024',
    when: once('2024-09-21'),
    name: REGIONAL,
    nameEn: REGIONAL_EN,
    kind: 'civil',
    regions: ['CL-LL'],
    communes: CHILOE,
    source: 'Ley 21.704 (2024)',
  },
];
