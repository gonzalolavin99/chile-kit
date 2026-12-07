/**
 * Prepares text for accent-insensitive comparisons: removes accents, collapses
 * any run of whitespace into one space and trims the ends. Letter case is kept;
 * call `.toLowerCase()` yourself for case-insensitive matching.
 *
 * @throws {TypeError} if `s` is not a string (programmer error).
 * @example
 * normalizeText(' Ñuñoa ') === 'Nunoa'; // true
 */
export function normalizeText(s: string): string {
  if (typeof s !== 'string') {
    throw new TypeError('normalizeText: expected a string');
  }
  return s
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .normalize('NFC')
    .replace(/\s+/g, ' ')
    .trim();
}
