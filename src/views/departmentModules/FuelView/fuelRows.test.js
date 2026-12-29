/* global describe, expect, it */
import {
  changeText, distanceOf, excelRows, expiryNote, filterRecords, isDistanceOdd, isPriceOdd,
  kmPerLiterOf, litersText, maskedNumber, summaryOf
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
  station: null,
  billedBy: null,
  billedAt: null,
  edits: [],
  ...extra
});

describe('fuelRows', () => {
  it('counts the distance only from an earlier, lower odometer', () => {
    expect(distanceOf(row())).toBe(400);
    expect(kmPerLiterOf(row())).toBe(8);
    expect(distanceOf(row({ previousOdometer: null }))).toBeNull();
    expect(distanceOf(row({ previousOdometer: 1400 }))).toBeNull();
  });

  it('flags an odd price per litre', () => {
    expect(isPriceOdd(row())).toBe(false);
    expect(isPriceOdd(row({ amount: 16000 }))).toBe(true);
    expect(isPriceOdd(row({ liters: 0 }))).toBe(false);
  });

  it('flags a jump of the odometer over 3,000 km', () => {
    expect(isDistanceOdd(row({ odometer: 4000 }))).toBe(false);
    expect(isDistanceOdd(row({ odometer: 4001 }))).toBe(true);
    expect(isDistanceOdd(row({ previousOdometer: null }))).toBe(false);
  });

  it('averages km per litre over the fills with a distance only', () => {
    const summary = summaryOf([row(), row({ previousOdometer: null, liters: 100, amount: 3200 })]);
    expect(summary).toEqual({
      count: 2, liters: 150, amount: 4800, distance: 400, kmPerLiter: 8
    });
    expect(summaryOf([]).kmPerLiter).toBeNull();
  });

  it('filters by factory, station and words', () => {
    const rows = [row(), row({
      id: 2, filledAt: '2026-12-20 08:00', company: 'AFT', driverName: 'สมชาย', billNo: 'R77', station: 'PTT Lo.'
    })];
    const ids = (filter) => filterRecords(rows, { company: '', search: '', ...filter })
      .map(({ id }) => id);
    expect(ids({})).toEqual([1, 2]);
    expect(ids({ company: 'AFT' })).toEqual([2]);
    expect(ids({ station: 'PTT Lo.' })).toEqual([2]);
    expect(ids({ station: 'Bangchak' })).toEqual([]);
    expect(ids({ search: 'r77' })).toEqual([2]);
    expect(ids({ search: 'มานพ' })).toEqual([1]);
  });

  it('shows only the last 4 digits and warns 30 days before a card expires', () => {
    expect(maskedNumber('1234 5678-9012 3456')).toBe('•••• 3456');
    expect(expiryNote('2027-06-01', '2026-12-24')).toBeNull();
    expect(expiryNote('2027-01-10', '2026-12-24')).toEqual({ text: 'เหลือ 17 วัน', expired: false });
    expect(expiryNote('2026-12-23', '2026-12-24').expired).toBe(true);
  });

  it('writes each changed value the way the page shows it', () => {
    expect(changeText('filledAt', '2026-12-24 15:29')).toBe('24 ธ.ค. 2569 15:29 น.');
    expect(changeText('odometer', 181724)).toBe('181,724');
    expect(changeText('liters', 45)).toBe('45.00');
    expect(changeText('liters', 154.262)).toBe('154.262');
    expect(changeText('station', '')).toBe('ยังไม่ระบุ');
    expect(litersText(50)).toBe('50.00');
    expect(changeText('billNo', '000965')).toBe('000965');
  });

  it('keeps numbers as numbers in Excel, with the change log', () => {
    const edits = [{ at: '2026-12-24 15:40', changes: [{ field: 'liters', from: 45, to: 50 }, { field: 'card', from: 'VIP01', to: 'VIP03' }] }];
    const [head, first] = excelRows([row({ billNo: 'R1', card: { id: 1, name: 'VIP03' }, edits })]);
    expect(first[head.indexOf('แก้ไข (ครั้ง)')]).toBe(1);
    expect(first[head.indexOf('ประวัติแก้ไข')]).toBe('2026-12-24 15:40 คนขับ: ลิตร 45.00 → 50.00, บัตร VIP01 → VIP03');
    expect(first[head.indexOf('สถานะ')]).toBe('รอยืนยัน');
    expect(first).toHaveLength(head.length);
    expect(first[head.indexOf('ลิตร')]).toBe(50);
    expect(first[head.indexOf('บาท/ลิตร')]).toBe(32);
    expect(first[head.indexOf('บัตร')]).toBe('VIP03');
  });
});
