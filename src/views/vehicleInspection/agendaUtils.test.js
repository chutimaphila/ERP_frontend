/* eslint-env jest */
import {
  addDays, buildAgendaDays, countAlerts, describeAlerts, markersByDate, weekDates
} from './agendaUtils';

const agenda = {
  corrections: [
    { id: 1, date: '2026-12-18' },
    { id: 2, date: '2026-12-21' },
    { id: 3, date: '2026-12-22' }
  ],
  appointments: [
    { id: 10, date: '2026-12-19', pending: true },
    { id: 11, date: '2026-12-21', pending: false },
    { id: 12, date: '2026-12-24', pending: true }
  ]
};

describe('agendaUtils', () => {
  it('does calendar math across month and year ends', () => {
    expect(addDays('2026-12-31', 1)).toBe('2027-01-01');
    expect(addDays('2027-03-01', -1)).toBe('2027-02-28');
  });

  it('returns the Monday-first week holding a date', () => {
    expect(weekDates('2026-12-21')[0]).toBe('2026-12-21'); // a Monday
    expect(weekDates('2026-12-27')).toEqual([
      '2026-12-21', '2026-12-22', '2026-12-23', '2026-12-24', '2026-12-25', '2026-12-26', '2026-12-27'
    ]);
  });

  it('puts past corrections in overdue and drops past plan days', () => {
    const { overdue, days } = buildAgendaDays(agenda, '2026-12-21');
    expect(overdue.map((item) => item.id)).toEqual([1]);
    expect(days.map((day) => day.date)).toEqual(['2026-12-21', '2026-12-22', '2026-12-24']);
    expect(days[0].corrections.map((item) => item.id)).toEqual([2]);
    expect(days[0].appointments.map((item) => item.id)).toEqual([11]);
  });

  it('marks dates with each kind of event', () => {
    expect(markersByDate(agenda)['2026-12-21']).toEqual({ correction: true, plan: true });
    expect(markersByDate(agenda)['2026-12-19']).toEqual({ plan: true });
  });

  it('counts today, tomorrow, overdue and unacknowledged plans', () => {
    const counts = countAlerts(agenda, '2026-12-21', { acknowledges: true });
    expect(counts).toEqual({
      todayCorrections: 1,
      todayPlans: 1,
      tomorrowCorrections: 1,
      overdue: 1,
      unacknowledged: 2,
      total: 6
    });
    expect(countAlerts(agenda, '2026-12-21').unacknowledged).toBe(0);
    expect(describeAlerts(counts)[0]).toBe('นัดแก้ไขเลยกำหนด 1 คัน');
    expect(describeAlerts(countAlerts({}, '2026-12-21'))).toEqual([]);
  });
});
