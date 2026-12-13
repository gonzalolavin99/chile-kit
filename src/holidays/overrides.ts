import type { PlainDate } from '../core/date';

/**
 * A national holiday declared for one day only, by a law that names the day
 * or, for the census, by the law that makes the census day a holiday plus
 * the INE resolution that sets the day. Every entry is cited in docs/SOURCES.md.
 */
export interface Override {
  id: string;
  date: PlainDate;
  name: string;
  nameEn: string;
  kind: 'civil' | 'religious';
  source: string;
}

const CENSUS = 'Día del Censo';
const EXTRA_SEPTEMBER = 'Fiestas Patrias (feriado adicional)';

/**
 * One-off national holidays, 2000–2026 (docs/PLAN.md §5.2.2, CK-09).
 * Election and plebiscite days are not here yet (see the CK-09 decisions in docs/PLAN.md).
 */
export const OVERRIDES: readonly Override[] = [
  {
    id: 'census-2002',
    date: '2002-04-24' as PlainDate,
    name: CENSUS,
    nameEn: 'Census Day',
    kind: 'civil',
    source: 'Ley 19.790 (2002); INE, Resolución Exenta 1.086 (2001)',
  },
  {
    id: 'september-2004',
    date: '2004-09-17' as PlainDate,
    name: EXTRA_SEPTEMBER,
    nameEn: 'Extra Independence holiday',
    kind: 'civil',
    source: 'Ley 19.973 (2004), art. 1',
  },
  {
    id: 'september-2010-17',
    date: '2010-09-17' as PlainDate,
    name: EXTRA_SEPTEMBER,
    nameEn: 'Extra Independence holiday',
    kind: 'civil',
    source: 'Ley 20.450 (2010)',
  },
  {
    id: 'september-2010-20',
    date: '2010-09-20' as PlainDate,
    name: EXTRA_SEPTEMBER,
    nameEn: 'Extra Independence holiday',
    kind: 'civil',
    source: 'Ley 20.450 (2010)',
  },
  {
    id: 'census-2017',
    date: '2017-04-19' as PlainDate,
    name: CENSUS,
    nameEn: 'Census Day',
    kind: 'civil',
    source: 'Ley 19.790 (2002); INE, Resolución Exenta 4.119 (2016)',
  },
  {
    id: 'september-2022',
    date: '2022-09-16' as PlainDate,
    name: EXTRA_SEPTEMBER,
    nameEn: 'Extra Independence holiday',
    kind: 'civil',
    source: 'Ley 21.482 (2022)',
  },
];
