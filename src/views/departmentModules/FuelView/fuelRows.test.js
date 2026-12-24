/* global describe, expect, it */
import {
  distanceOf, excelRows, expiryNote, filterRecords, isOdometerLower, isPriceOdd, kmPerLiterOf,
  maskedNumber, summaryOf
} from './fuelRows';

const row = (extra) => ({
  id: 1,
  filledAt: '2026-12-24 15:29',
  savedAt: '2026-12-24 15:31',
  company: 'DAIKYO',
  busNo: 'D01',
  plate: '30-1111',
  driverName: 'มานพ ศรีสุข',
  employeeCode: 'KPN030',
  odometer: 1400,
  previousOdometer: 1000,
  liters: 50,
  amount: 1600,
  billNo: null,
  card: null,
  billedBy: null,
  ...extra
});

describe('fuelRows', () => {
  it('counts the distance only from an earlier, lower odometer', () => {
    expect(distanceOf(row())).toBe(400);
    expect(kmPerLiterOf(row())).toBe(8);
    expect(distanceOf(row({ previousOdometer: null }))).toBeNull();
    expect(distanceOf(row({ previousOdometer: 1500 }))).toBeNull();
    expect(isOdometerLower(row({ previousOdometer: 1500 }))).toBe(true);
    expect(isOdometerLower(row({ previousOdometer: null }))).toBe(false);
  });

  it('flags an odd price per litre', () => {
    expect(isPriceOdd(row())).toBe(false);
    expect(isPriceOdd(row({ amount: 16000 }))).toBe(true);
    expect(isPriceOdd(row({ liters: 0 }))).toBe(false);
  });

  it('averages km per litre over the fills with a distance only', () => {
    const summary = summaryOf([row(), row({ previousOdometer: null, liters: 100, amount: 3200 })]);
    expect(summary).toEqual({
      count: 2, liters: 150, amount: 4800, distance: 400, kmPerLiter: 8
    });
    expect(summaryOf([]).kmPerLiter).toBeNull();
  });

  it('filters by day, factory and words', () => {
    const rows = [row(), row({
      id: 2, filledAt: '2026-12-20 08:00', company: 'AFT', driverName: 'สมชาย', billNo: 'R77'
    })];
    const ids = (filter) => filterRecords(rows, {
      from: '', to: '', company: '', search: '', ...filter
    }).map(({ id }) => id);
    expect(ids({})).toEqual([1, 2]);
    expect(ids({ from: '2026-12-24' })).toEqual([1]);
    expect(ids({ to: '2026-12-20' })).toEqual([2]);
    expect(ids({ company: 'AFT' })).toEqual([2]);
    expect(ids({ search: 'r77' })).toEqual([2]);
    expect(ids({ search: 'มานพ' })).toEqual([1]);
  });

  it('shows only the last 4 digits and warns 30 days before a card expires', () => {
    expect(maskedNumber('1234 5678-9012 3456')).toBe('•••• 3456');
    expect(expiryNote('2027-06-01', '2026-12-24')).toBeNull();
    expect(expiryNote('2027-01-10', '2026-12-24')).toEqual({ text: 'เหลือ 17 วัน', expired: false });
    expect(expiryNote('2026-12-23', '2026-12-24').expired).toBe(true);
  });

  it('keeps numbers as numbers in Excel', () => {
    const [head, first] = excelRows([row({ billNo: 'R1', card: { id: 1, name: 'VIP03' } })]);
    expect(first).toHaveLength(head.length);
    expect(first[head.indexOf('ลิตร')]).toBe(50);
    expect(first[head.indexOf('บาท/ลิตร')]).toBe(32);
    expect(first[head.indexOf('บัตร')]).toBe('VIP03');
  });
});
