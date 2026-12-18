// Numbering data for `chile-utils/phone` (docs/PLAN.md §5.7, sources in docs/SOURCES.md).

/**
 * Landline area codes: [code, zone, two-digit CUT code of the zone's region today].
 * Codes and zones from the SUBTEL table "Area Code in Chile" sent to the ITU on
 * 2 July 2014. The region is where the named city is today (Chillán is in Ñuble).
 */
export const AREA_CODE_DATA: readonly (readonly [string, string, string])[] = [
  ['2', 'Santiago', '13'],
  ['32', 'Valparaíso y Viña del Mar', '05'],
  ['33', 'Quillota', '05'],
  ['34', 'Los Andes', '05'],
  ['35', 'San Antonio', '05'],
  ['41', 'Concepción y Talcahuano', '08'],
  ['42', 'Chillán', '16'],
  ['43', 'Los Ángeles', '08'],
  ['45', 'Temuco', '09'],
  ['51', 'La Serena', '04'],
  ['52', 'Copiapó', '03'],
  ['53', 'Ovalle', '04'],
  ['55', 'Antofagasta', '02'],
  ['57', 'Iquique', '01'],
  ['58', 'Arica', '15'],
  ['61', 'Punta Arenas', '12'],
  ['63', 'Valdivia', '14'],
  ['64', 'Osorno', '10'],
  ['65', 'Puerto Montt', '10'],
  ['67', 'Coyhaique', '11'],
  ['71', 'Talca', '07'],
  ['72', 'Rancagua', '06'],
  ['73', 'Linares', '07'],
  ['75', 'Curicó', '07'],
];

/** Special service blocks of SUBTEL Resolución Exenta N° 1.319 of 2004: [prefix, service, length]. */
export const SPECIAL_DATA: readonly (readonly [string, SpecialService, number])[] = [
  ['600', 'requested-mass', 10],
  ['800', 'toll-free', 9],
  ['809', 'unsolicited-mass', 9],
  ['700', 'information', 7],
  ['300', 'voice-mail', 7],
];

/**
 * Kind of special number, by the block SUBTEL gives it:
 * `600` requested mass calls, `800` automatic reverse charge (toll-free),
 * `809` unsolicited mass calls, `700` information and entertainment,
 * `300` voice messaging.
 */
export type SpecialService =
  'requested-mass' | 'toll-free' | 'unsolicited-mass' | 'information' | 'voice-mail';
