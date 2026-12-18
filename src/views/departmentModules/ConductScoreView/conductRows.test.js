/* global describe, expect, it */
import {
  caseRangeText, changeText, clamp, filterDrivers, pointsAfter, pointsRange, reasonOf, scoreColor,
  scoreText, summaryOf
} from './conductRows';

const drivers = [
  { employeeCode: 'SUB901', name: 'สมชาย ใจดี', points: 31 },
  { employeeCode: 'SUB902', name: 'วิชัย มั่นคง', points: 45 },
  { employeeCode: 'KPN030', name: 'มานพ ศรีสุข', points: 50 }
];

describe('conductRows', () => {
  it('turns OP points into the driver score: 50 = 10, 1 point = 0.2', () => {
    expect(scoreText(50)).toBe('10');
    expect(scoreText(49)).toBe('9.8');
    expect(scoreText(45)).toBe('9');
    expect(scoreText(31)).toBe('6.2');
    expect(scoreText(0)).toBe('0');
    expect(changeText('deduct', 6)).toBe('−1.2');
    expect(changeText('add', 1)).toBe('+0.2');
  });

  it('keeps the balance between 0 and 50 like KPN DRIVER', () => {
    expect(pointsAfter(45, 'deduct', 6)).toBe(39);
    expect(pointsAfter(3, 'deduct', 13)).toBe(0);
    expect(pointsAfter(45, 'add', 10)).toBe(50);
  });

  it('limits the points to the chosen case, and an add to what was lost', () => {
    const speeding = {
      key: 'speeding', label: 'ขับเร็ว', min: 5, max: 7
    };
    expect(pointsRange('deduct', speeding, 45)).toEqual({ min: 5, max: 7 });
    expect(pointsRange('deduct', null, 45)).toEqual({ min: 1, max: 50 });
    expect(pointsRange('add', null, 45)).toEqual({ min: 1, max: 5 });
    expect(clamp(9, { min: 5, max: 7 })).toBe(7);
    expect(clamp(1, { min: 5, max: 7 })).toBe(5);
    expect(caseRangeText(speeding)).toBe('5–7 แต้ม · −1.0–1.4');
    expect(caseRangeText({ min: 1, max: 1 })).toBe('1 แต้ม · −0.2');
    expect(caseRangeText({ min: 13, max: 17 })).toBe('13–17 แต้ม · −2.6–3.4');
  });

  it('writes the reason the driver reads: the case, then the detail', () => {
    const late = { key: 'late', label: 'มาสาย' };
    expect(reasonOf(late, '  20 นาที   รอบ 07:00 ')).toBe('มาสาย · 20 นาที รอบ 07:00');
    expect(reasonOf(late, '')).toBe('มาสาย');
    expect(reasonOf(null, 'ลูกค้าชม')).toBe('ลูกค้าชม');
  });

  it('counts and filters the drivers', () => {
    expect(summaryOf(drivers)).toEqual({
      total: 3, full: 1, deducted: 2, low: 1
    });
    expect(filterDrivers(drivers, { filter: 'deducted' }).map((d) => d.employeeCode)).toEqual(['SUB901', 'SUB902']);
    expect(filterDrivers(drivers, { filter: 'low' }).map((d) => d.employeeCode)).toEqual(['SUB901']);
    expect(filterDrivers(drivers, { search: 'kpn' }).map((d) => d.employeeCode)).toEqual(['KPN030']);
    expect(filterDrivers(drivers, { search: 'วิชัย' }).map((d) => d.employeeCode)).toEqual(['SUB902']);
    expect(scoreColor(31)).toBe('#DC2626');
    expect(scoreColor(45)).toBe('#D97706');
    expect(scoreColor(50)).toBe('#16A34A');
  });
});
