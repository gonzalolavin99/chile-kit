import { compare, type PlainDate } from '../core/date';

/**
 * A rule that makes a holiday *irrenunciable* (obligatory and non-waivable)
 * for retail workers. `id` is the id of a catalog, override or regional entry.
 * The rule covers that entry's days from `from` to `to`, both included; a
 * one-off law has `from` equal to `to`. Every rule is cited in docs/SOURCES.md.
 */
interface IrrenunciableRule {
  id: string;
  from: PlainDate;
  to?: PlainDate;
  source: string;
}

/** Day Ley 19.973 was published in the Diario Oficial: its art. 2 applies from then. */
const LEY_19973_FROM = '2004-09-10' as PlainDate;
const LEY_19973 = 'Ley 19.973 (2004), art. 2';

/**
 * Holidays that are *irrenunciables* for retail workers (docs/PLAN.md §5.2.3, CK-11).
 * 17 and 20 September, 2 January and the other one-off holidays are not, unless a
 * law says so for that one day (Ley 20.465 for 20 September 2010).
 */
const RULES: readonly IrrenunciableRule[] = [
  { id: 'new-year', from: LEY_19973_FROM, source: LEY_19973 },
  { id: 'labour-day', from: LEY_19973_FROM, source: LEY_19973 },
  { id: 'independence-day', from: LEY_19973_FROM, source: LEY_19973 },
  { id: 'christmas', from: LEY_19973_FROM, source: LEY_19973 },
  {
    id: 'army-day',
    from: '2012-09-14' as PlainDate,
    source: 'Ley 19.973 (2004), art. 2, as amended by Ley 20.629 (2012)',
  },
  {
    id: 'army-day',
    from: '2010-09-19' as PlainDate,
    to: '2010-09-19' as PlainDate,
    source: 'Ley 20.465 (2010)',
  },
  {
    id: 'september-2010-20',
    from: '2010-09-20' as PlainDate,
    to: '2010-09-20' as PlainDate,
    source: 'Ley 20.465 (2010)',
  },
  {
    id: 'army-day',
    from: '2011-09-19' as PlainDate,
    to: '2011-09-19' as PlainDate,
    source: 'Ley 20.538 (2011)',
  },
  {
    id: 'rancagua-2014',
    from: '2014-10-02' as PlainDate,
    to: '2014-10-02' as PlainDate,
    source: 'Ley 20.783 (2014), inciso 2',
  },
  {
    id: 'census-2017',
    from: '2017-04-19' as PlainDate,
    to: '2017-04-19' as PlainDate,
    source: 'Ley 17.374, art. 44, as replaced by Ley 20.992 (2017)',
  },
];

/** Whether the holiday of entry `id` on `date` is *irrenunciable* for retail workers. */
export function isIrrenunciableDay(id: string, date: PlainDate): boolean {
  return RULES.some(
    (r) =>
      r.id === id && compare(date, r.from) >= 0 && (r.to === undefined || compare(date, r.to) <= 0),
  );
}
