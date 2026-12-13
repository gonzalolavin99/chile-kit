import { describe, expect, it } from 'vitest';
import { normalizeText } from '../../src/core/text';

describe('normalizeText', () => {
  it.each([
    [' Ñuñoa ', 'Nunoa'],
    ['Nunoa', 'Nunoa'],
    ['Peñalolén', 'Penalolen'],
    ['Concepción\t\n del   Sur', 'Concepcion del Sur'],
    ['Güemes', 'Guemes'],
    ['ÁÉÍÓÚ áéíóú', 'AEIOU aeiou'],
    ['N\u0303un\u0303oa', 'Nunoa'],
    ['\u00a0Ñuñoa\u00a0', 'Nunoa'],
    ['', ''],
    ['   ', ''],
  ])('normalizes %j', (input, expected) => {
    expect(normalizeText(input)).toBe(expected);
  });

  it('matches accented and plain spellings and keeps letter case', () => {
    expect(normalizeText(' Ñuñoa ')).toBe(normalizeText('Nunoa'));
    expect(normalizeText('ÑUÑOA')).toBe('NUNOA');
  });

  it('throws TypeError for non-strings', () => {
    expect(() => normalizeText(null as unknown as string)).toThrow(TypeError);
  });
});
