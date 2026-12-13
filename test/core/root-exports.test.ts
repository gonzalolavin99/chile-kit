import { describe, expect, it } from 'vitest';
import * as root from '../../src/index';

describe('root exports of core', () => {
  it.each([
    'addDays',
    'dayOfWeek',
    'compare',
    'daysBetween',
    'toCalendarDate',
    'isValidDate',
    'toPlainDate',
    'isLeapYear',
    'daysInMonth',
    'normalizeText',
    'ok',
    'err',
  ])('exports %s as a function', (name) => {
    expect(typeof (root as Record<string, unknown>)[name]).toBe('function');
  });

  it('exports the Spanish messages map', () => {
    expect(typeof root.dateErrorMessagesEs).toBe('object');
  });

  it('keeps epoch-day internals private', () => {
    expect('toEpochDay' in root).toBe(false);
    expect('fromEpochDay' in root).toBe(false);
  });
});
