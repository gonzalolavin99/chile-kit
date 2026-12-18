import { describe, expect, it } from 'vitest';
import * as root from '../../src/index';
import { findCommune, getRegion } from '../../src/geo/index';
import {
  AREA_CODES,
  formatPhone,
  getAreaCode,
  isValidPhone,
  normalizePhone,
  parsePhone,
  phoneErrorMessagesEs,
  type PhoneError,
} from '../../src/phone/index';
import subtel from '../fixtures/phone/subtel-area-codes-2014.json';

const errorOf = (input: unknown): PhoneError | undefined => {
  const r = parsePhone(input);
  return r.ok ? undefined : r.error;
};

describe('AREA_CODES', () => {
  it('has exactly the codes of the SUBTEL 2014 table', () => {
    const fromTable = [...new Set(subtel.rows.map((r) => r.code))].sort();
    expect(AREA_CODES.map((a) => a.code).sort()).toEqual(fromTable);
    expect(AREA_CODES).toHaveLength(24);
  });

  it('names every zone of the table', () => {
    for (const row of subtel.rows) {
      expect(getAreaCode(row.code)?.zone).toContain(row.zone);
    }
  });

  it('puts each zone in a real region that holds its first city', () => {
    for (const area of AREA_CODES) {
      expect(getRegion(area.region).ok).toBe(true);
      const city = area.zone.split(' y ')[0] as string;
      const commune = findCommune(city);
      expect(commune.ok && commune.value.region).toBe(area.region);
    }
  });

  it('is frozen', () => {
    expect(Object.isFrozen(AREA_CODES)).toBe(true);
    expect(Object.isFrozen(AREA_CODES[0])).toBe(true);
  });
});

describe('parsePhone: formats from docs/PLAN.md §5.7', () => {
  it.each([
    ['+56 9 1234 5678', '+56912345678'],
    ['09 1234 5678', '+56912345678'],
    ['56912345678', '+56912345678'],
    ['912345678', '+56912345678'],
    ['+56-9-1234-5678', '+56912345678'],
    ['0056 9 1234 5678', '+56912345678'],
    ['+56 (9) 1234.5678', '+56912345678'],
    ['９１２３４５６７８', '+56912345678'],
    ['9\u20131234\u20145678', '+56912345678'],
  ])('reads %s as a mobile', (input, e164) => {
    expect(parsePhone(input)).toEqual({
      ok: true,
      value: { e164, national: e164.slice(3), type: 'mobile' },
    });
  });

  it.each([
    ['(2) 2123 4567', '2', '+56221234567'],
    ['+56 2 2123 4567', '2', '+56221234567'],
    ['02 2123 4567', '2', '+56221234567'],
    ['(32) 212 3456', '32', '+56322123456'],
    ['+56 45 291 0009', '45', '+56452910009'],
    ['56 61 220 0000', '61', '+56612200000'],
  ])('reads %s as a landline', (input, areaCode, e164) => {
    expect(parsePhone(input)).toEqual({
      ok: true,
      value: { e164, national: e164.slice(3), type: 'landline', areaCode },
    });
  });

  it.each([
    ['600 123 4567', 'requested-mass'],
    ['800 123 456', 'toll-free'],
    ['809 123 456', 'unsolicited-mass'],
    ['700 1234', 'information'],
    ['300 1234', 'voice-mail'],
    ['+56 600 123 4567', 'requested-mass'],
  ])('reads %s as a special number', (input, service) => {
    const r = parsePhone(input);
    expect(r.ok && r.value.type).toBe('special');
    expect(r.ok && r.value.service).toBe(service);
  });
});

describe('parsePhone: errors', () => {
  it.each([
    [undefined, 'INVALID_CHARS'],
    [912345678, 'INVALID_CHARS'],
    ['', 'EMPTY'],
    ['  - ', 'EMPTY'],
    ['9 1234 567a', 'INVALID_CHARS'],
    ['9+12345678', 'INVALID_CHARS'],
    ['+1 212 555 0100', 'INVALID_COUNTRY_CODE'],
    ['+54 9 1234 5678', 'INVALID_COUNTRY_CODE'],
    ['9 1234 56789', 'INVALID_LENGTH'],
    ['1234567', 'INVALID_LENGTH'],
    ['600 123 456', 'INVALID_LENGTH'],
    ['800 1234', 'INVALID_LENGTH'],
    ['700 12345', 'INVALID_LENGTH'],
    ['812345678', 'UNKNOWN_PREFIX'],
    ['112345678', 'UNKNOWN_PREFIX'],
    ['442123456', 'UNKNOWN_PREFIX'],
    ['8123 4567', 'LEGACY_FORMAT'],
    ['(2) 123 4567', 'LEGACY_FORMAT'],
    ['(32) 21 2345', 'LEGACY_FORMAT'],
    ['+56 9 123 4567', 'LEGACY_FORMAT'],
  ])('%s → %s', (input, code) => {
    expect(errorOf(input)).toBe(code);
  });

  it('explains the legacy format in both languages', () => {
    const r = parsePhone('8123 4567');
    expect(!r.ok && r.message).toMatch(/add a 9 in front/);
    expect(phoneErrorMessagesEs.LEGACY_FORMAT).toMatch(/agrega un 9 adelante/);
  });

  it('has a Spanish message for every error', () => {
    expect(Object.keys(phoneErrorMessagesEs).sort()).toEqual(
      [
        'EMPTY',
        'INVALID_CHARS',
        'INVALID_COUNTRY_CODE',
        'INVALID_LENGTH',
        'LEGACY_FORMAT',
        'UNKNOWN_PREFIX',
      ].sort(),
    );
  });
});

describe('isValidPhone and normalizePhone', () => {
  it('agree with parsePhone', () => {
    expect(isValidPhone('+56 9 1234 5678')).toBe(true);
    expect(isValidPhone('1234 5678')).toBe(false);
    expect(normalizePhone('(2) 2123 4567')).toEqual({ ok: true, value: '+56221234567' });
    expect(normalizePhone('8123 4567')).toMatchObject({ ok: false, error: 'LEGACY_FORMAT' });
  });
});

describe('formatPhone', () => {
  it.each([
    ['912345678', '+56 9 1234 5678', '9 1234 5678'],
    ['221234567', '+56 2 2123 4567', '2 2123 4567'],
    ['322123456', '+56 32 212 3456', '32 212 3456'],
    ['6001234567', '+56 600 123 4567', '600 123 4567'],
    ['800123456', '+56 800 123 456', '800 123 456'],
    ['809123456', '+56 809 123 456', '809 123 456'],
    ['7001234', '+56 700 1234', '700 1234'],
    ['3001234', '+56 300 1234', '300 1234'],
  ])('writes %s', (input, international, national) => {
    expect(formatPhone(input)).toEqual({ ok: true, value: international });
    expect(formatPhone(input, { style: 'national' })).toEqual({ ok: true, value: national });
    expect(formatPhone(input, { style: 'e164' })).toEqual({ ok: true, value: `+56${input}` });
  });

  it('passes errors through', () => {
    expect(formatPhone('8123 4567')).toMatchObject({ ok: false, error: 'LEGACY_FORMAT' });
  });
});

describe('getAreaCode', () => {
  it('looks codes up', () => {
    expect(getAreaCode('45')).toEqual({ code: '45', zone: 'Temuco', region: '09' });
    expect(getAreaCode(' 2 ')?.zone).toBe('Santiago');
    expect(getAreaCode('44')).toBeUndefined();
    expect(getAreaCode(45 as unknown as string)).toBeUndefined();
  });
});

describe('root export', () => {
  it('re-exports the phone module', () => {
    expect(root.parsePhone).toBe(parsePhone);
    expect(root.AREA_CODES).toBe(AREA_CODES);
  });
});
