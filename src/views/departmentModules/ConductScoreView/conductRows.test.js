/* global describe, expect, it */
import {
  amountOf, amountRange, changeText, clamp, filterDrivers, rangeText, reasonOf, scoreAfter,
  scoreColor, summaryOf
} from './conductRows';

const drivers = [
  { employeeCode: 'SUB901', name: 'สมชาย ใจดี', score: 62 },
  { employeeCode: 'SUB902', name: 'วิชัย มั่นคง', score: 91 },
  { employeeCode: 'KPN030', name: 'มานพ ศรีสุข', score: 100 }
];

describe('conductRows', () => {
  it('writes a change with its sign', () => {
    expect(changeText('deduct', 12)).toBe('−12');
    expect(changeText('add', 1)).toBe('+1');
  });

  it('keeps the balance between 0 and 100 like KPN DRIVER', () => {
    expect(scoreAfter(91, 'deduct', 12)).toBe(79);
    expect(scoreAfter(3, 'deduct', 26)).toBe(0);
    expect(scoreAfter(91, 'add', 10)).toBe(100);
  });

  it('limits a deduction to 1–100, and an add to what was lost', () => {
    expect(amountRange('deduct', 91)).toEqual({ min: 1, max: 100 });
    expect(amountRange('add', 91)).toEqual({ min: 1, max: 9 });
    expect(clamp(15, { min: 10, max: 14 })).toBe(14);
    expect(clamp(1, { min: 10, max: 14 })).toBe(10);
    expect(rangeText({ min: 1, max: 100 })).toBe('1–100');
    expect(rangeText({ min: 1, max: 1 })).toBe('1');
  });

  it('takes a typed amount only when it is allowed, never a changed one', () => {
    const range = { min: 10, max: 14 };
    expect(amountOf('12', range)).toBe(12);
    ['', '9', '15', '1.5', '-12', 'x', '0012'].forEach((typed) => {
      expect(amountOf(typed, range)).toBeNull();
    });
  });

  it('cleans the reason the driver reads', () => {
    expect(reasonOf('  มาสาย 20 นาที \n  รอบ 07:00 ')).toBe('มาสาย 20 นาที รอบ 07:00');
    expect(reasonOf('  ')).toBe('');
  });

  it('counts and filters the drivers', () => {
    expect(summaryOf(drivers)).toEqual({
      total: 3, full: 1, deducted: 2, low: 1
    });
    expect(filterDrivers(drivers, { filter: 'deducted' }).map((d) => d.employeeCode)).toEqual(['SUB901', 'SUB902']);
    expect(filterDrivers(drivers, { filter: 'low' }).map((d) => d.employeeCode)).toEqual(['SUB901']);
    expect(filterDrivers(drivers, { search: 'kpn' }).map((d) => d.employeeCode)).toEqual(['KPN030']);
    expect(filterDrivers(drivers, { search: 'วิชัย' }).map((d) => d.employeeCode)).toEqual(['SUB902']);
    expect(scoreColor(69)).toBe('#DC2626');
    expect(scoreColor(70)).toBe('#D97706');
    expect(scoreColor(100)).toBe('#16A34A');
  });
});
