/* eslint-env jest */
import { pickPlanDay, previousDate } from './PlanDayPanel';

describe('pickPlanDay', () => {
  const appointments = [
    { id: 1, date: '2026-12-17' },
    { id: 2, date: '2026-12-18' },
    { id: 3, date: '2026-12-18' }
  ];

  it('takes every appointment of today first', () => {
    expect(pickPlanDay(appointments, '2026-12-18')).toEqual({
      label: 'วันนี้', appointments: [appointments[1], appointments[2]]
    });
  });

  it('falls back to yesterday, across a month boundary too', () => {
    expect(pickPlanDay(appointments, '2026-12-19').appointments).toEqual([appointments[1], appointments[2]]);
    expect(previousDate('2027-01-01')).toBe('2026-12-31');
  });

  it('shows nothing when neither day has an appointment', () => {
    expect(pickPlanDay(appointments, '2026-12-25')).toBeNull();
  });
});
