/* global describe, expect, it */
import {
  buddhistToGregorianYear,
  formatThaiInspectionDate,
  formatThaiInspectionDateTime,
  formatThaiInspectionMonthYear,
  getCurrentBuddhistYear,
  getCurrentBangkokMonth,
  getBangkokDateString,
  gregorianToBuddhistYear,
  THAI_MONTH_NAMES
} from './vehicleInspectionDateUtils';

describe('Vehicle Inspection calendar utilities', () => {
  it('converts Gregorian and Buddhist Era years without changing business-year values', () => {
    expect(gregorianToBuddhistYear(2026)).toBe(2569);
    expect(buddhistToGregorianYear(2569)).toBe(2026);
    expect(gregorianToBuddhistYear(null)).toBeNull();
    expect(buddhistToGregorianYear(undefined)).toBeNull();
  });

  it('uses the Asia/Bangkok date at a Gregorian year boundary', () => {
    const instant = new Date('2026-12-31T17:30:00.000Z');
    expect(getCurrentBuddhistYear(instant)).toBe(2570);
    expect(getCurrentBangkokMonth(instant)).toBe(1);
    expect(getBangkokDateString(instant)).toBe('2027-01-01');
  });

  it('formats Thai months and dates in Buddhist Era', () => {
    expect(THAI_MONTH_NAMES).toHaveLength(12);
    expect(formatThaiInspectionMonthYear(2569, 9)).toContain('กันยายน 2569');
    expect(formatThaiInspectionDate('2026-12-03')).toBe('3 ธันวาคม 2569');
    expect(formatThaiInspectionDate(null)).toBe('-');
    expect(formatThaiInspectionDate('invalid')).toBe('-');
  });

  it('does not shift a date-only Gregorian value to a different calendar day', () => {
    expect(formatThaiInspectionDate('2026-01-01')).toBe('1 มกราคม 2569');
  });

  it('formats draft timestamps with the Buddhist Era in the Bangkok timezone', () => {
    expect(formatThaiInspectionDateTime('2026-12-03T12:00:00.000Z')).toContain('2569');
    expect(formatThaiInspectionDateTime('invalid')).toBe('-');
  });
});
