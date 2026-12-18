/* global describe, expect, it */
import {
  formatThaiInspectionDate,
  formatThaiInspectionDateTime,
  getCurrentBangkokYear,
  getCurrentBangkokMonth,
  getBangkokDateString,
  THAI_MONTH_NAMES
} from './vehicleInspectionDateUtils';

describe('Vehicle Inspection calendar utilities', () => {
  it('uses the Asia/Bangkok date at a Gregorian year boundary', () => {
    const instant = new Date('2026-12-31T17:30:00.000Z');
    expect(getCurrentBangkokYear(instant)).toBe(2027);
    expect(getCurrentBangkokMonth(instant)).toBe(1);
    expect(getBangkokDateString(instant)).toBe('2027-01-01');
  });

  it('formats Thai months and dates with plain Gregorian years', () => {
    expect(THAI_MONTH_NAMES).toHaveLength(12);
    expect(formatThaiInspectionDate('2026-12-03')).toBe('3 ธันวาคม 2026');
    expect(formatThaiInspectionDate(null)).toBe('-');
    expect(formatThaiInspectionDate('invalid')).toBe('-');
  });

  it('does not shift a date-only Gregorian value to a different calendar day', () => {
    expect(formatThaiInspectionDate('2026-01-01')).toBe('1 มกราคม 2026');
  });

  it('formats draft timestamps with Gregorian years in the Bangkok timezone', () => {
    expect(formatThaiInspectionDateTime('2026-12-03T12:00:00.000Z')).toContain('2026');
    expect(formatThaiInspectionDateTime('2026-12-03T12:00:00.000Z')).not.toContain('ค.ศ.');
    expect(formatThaiInspectionDateTime('invalid')).toBe('-');
  });
});
