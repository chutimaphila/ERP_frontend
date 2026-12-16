/* global describe, expect, it */
import {
  bangkokToday, directionLabel, errorMessage, filterTrips, flagLabel,
  sortTrips, summarize, thaiDate, thaiDateTime, tripKey
} from './tripRows';

const trip = (over) => ({
  date: '2026-12-10',
  busNo: 'S01',
  roundTime: '08:00',
  direction: 'in',
  removedFromPlan: false,
  status: 'confirmed',
  ...over
});

describe('tripRows', () => {
  it('names directions and errors', () => {
    expect(directionLabel('in')).toBe('ขาเข้า');
    expect(directionLabel('out')).toBe('ขาออก');
    expect(errorMessage('TRIP_TOO_OLD')).toBe('ปลดล็อกได้ย้อนหลังไม่เกิน 7 วัน');
    expect(errorMessage('TRIP_OUTSIDE_BILLING_CYCLE')).toBe('วันนี้อยู่ในรอบบิลที่ปิดไปแล้ว แก้ไขไม่ได้');
    expect(errorMessage('UNKNOWN', 'fallback')).toBe('fallback');
    expect(errorMessage(null)).toBe('เกิดข้อผิดพลาด ลองใหม่อีกครั้ง');
  });

  it('formats Bangkok dates and times', () => {
    expect(thaiDateTime('2026-12-10T02:05:00Z')).toMatch(/10 ธ\.ค\. 09:05$/);
    expect(thaiDateTime('nonsense')).toBe('-');
    expect(thaiDateTime(null)).toBe('-');
    expect(thaiDate('2026-12-10')).toMatch(/^10 ธ\.ค\. 2569$/);
    expect(thaiDate('bad')).toBe('-');
    expect(bangkokToday(new Date('2026-12-10T18:00:00Z'))).toBe('2026-12-11');
    expect(bangkokToday(new Date('2026-12-10T16:59:00Z'))).toBe('2026-12-10');
  });

  it('counts rounds per status, leaving rounds removed from the plan out', () => {
    expect(summarize([
      trip({ status: 'confirmed' }),
      trip({ status: 'missed' }),
      trip({ status: 'missed' }),
      trip({ status: 'unlocked' }),
      trip({ status: 'pending' }),
      trip({ status: 'cut' }),
      trip({ status: 'missed', removedFromPlan: true })
    ])).toEqual({
      total: 6, confirmed: 1, missed: 2, pending: 1, unlocked: 1, cut: 1
    });
    expect(summarize(null).total).toBe(0);
  });

  it('sorts by round time, direction, then bus number, removed rounds last', () => {
    const sorted = sortTrips([
      trip({ busNo: 'S10', roundTime: '17:00', direction: 'out' }),
      trip({ busNo: 'S2', roundTime: '08:00' }),
      trip({ busNo: 'S1', roundTime: '06:30', removedFromPlan: true }),
      trip({ busNo: 'S9', roundTime: '17:00', direction: 'in' }),
      trip({ busNo: 'S10', roundTime: '08:00' })
    ]);
    expect(sorted.map((t) => `${t.roundTime}${t.direction}${t.busNo}`)).toEqual([
      '08:00inS2', '08:00inS10', '17:00inS9', '17:00outS10', '06:30inS1'
    ]);
  });

  it('filters by status and keys each round', () => {
    const list = [trip({ status: 'missed' }), trip({ status: 'confirmed' }), trip({ status: 'missed', removedFromPlan: true })];
    expect(filterTrips(list, 'ALL')).toHaveLength(3);
    expect(filterTrips(list, 'missed')).toHaveLength(1);
    expect(tripKey(trip({}))).toBe('2026-12-10|S01|08:00|in');
    expect(tripKey(trip({ direction: 'out' }))).not.toBe(tripKey(trip({})));
  });

  it('words each scan warning', () => {
    expect(flagLabel('away', trip({ location: { distanceM: 1500 } }))).toBe('สแกนห่างจากรถ 1,500 ม.');
    expect(flagLabel('away', trip({ location: null }))).toBe('สแกนห่างจากรถเกิน 300 ม.');
    expect(flagLabel('no_phone_location', trip({}))).toBe('ไม่มีตำแหน่งมือถือตอนสแกน');
    expect(flagLabel('shared_code', trip({}))).toBe('รหัสนี้ใช้บน LINE หลายเครื่องใน 7 วัน');
    expect(flagLabel('other', trip({}))).toBe('');
  });
});
