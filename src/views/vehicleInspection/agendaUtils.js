// Pure helpers for the notification calendar ("YYYY-MM-DD" strings, calendar math in UTC).

export function addDays(date, days) {
  const value = new Date(`${date}T00:00:00Z`);
  value.setUTCDate(value.getUTCDate() + days);
  return value.toISOString().slice(0, 10);
}

/** The 7 dates (Monday first) of the week holding `date`. */
export function weekDates(date) {
  const weekday = new Date(`${date}T00:00:00Z`).getUTCDay(); // 0 = Sunday
  const monday = addDays(date, -((weekday + 6) % 7));
  return Array.from({ length: 7 }, (_, index) => addDays(monday, index));
}

/**
 * Splits the agenda into overdue corrections (date before today) and upcoming days (today on),
 * each day holding its corrections and plan appointments. Past plan days are dropped.
 */
export function buildAgendaDays({ corrections = [], appointments = [] }, today) {
  const overdue = corrections.filter((item) => item.date < today);
  const days = {};
  const day = (date) => {
    if (!days[date]) days[date] = { date, corrections: [], appointments: [] };
    return days[date];
  };
  corrections.filter((item) => item.date >= today)
    .forEach((item) => day(item.date).corrections.push(item));
  appointments.filter((item) => item.date >= today)
    .forEach((item) => day(item.date).appointments.push(item));
  return {
    overdue,
    days: Object.values(days).sort((a, b) => a.date.localeCompare(b.date))
  };
}

/** Which kinds of event fall on each date, for the dots under the week strip. */
export function markersByDate({ corrections = [], appointments = [] }) {
  const markers = {};
  const mark = (date, kind) => {
    markers[date] = { ...(markers[date] || {}), [kind]: true };
  };
  corrections.forEach((item) => mark(item.date, 'correction'));
  appointments.forEach((item) => mark(item.date, 'plan'));
  return markers;
}

/**
 * Bell and login-popup numbers: plans and corrections today, corrections tomorrow, overdue
 * corrections, and plans the user still has to acknowledge (Operation only).
 */
export function countAlerts(
  { corrections = [], appointments = [] }, today, { acknowledges = false } = {}
) {
  const tomorrow = addDays(today, 1);
  const counts = {
    todayCorrections: corrections.filter((item) => item.date === today).length,
    todayPlans: appointments.filter((item) => item.date === today).length,
    tomorrowCorrections: corrections.filter((item) => item.date === tomorrow).length,
    overdue: corrections.filter((item) => item.date < today).length,
    unacknowledged: acknowledges ? appointments.filter((item) => item.pending).length : 0
  };
  counts.total = counts.todayCorrections + counts.todayPlans + counts.tomorrowCorrections
    + counts.overdue + counts.unacknowledged;
  return counts;
}

/** One-line summary for the login popup; empty when there is nothing to tell. */
export function describeAlerts(counts) {
  const parts = [];
  if (counts.overdue) parts.push(`นัดแก้ไขเลยกำหนด ${counts.overdue} คัน`);
  if (counts.todayPlans) parts.push(`วันนี้มีแผนตรวจ ${counts.todayPlans} นัด`);
  if (counts.todayCorrections) parts.push(`วันนี้มีนัดแก้ไข ${counts.todayCorrections} คัน`);
  if (counts.tomorrowCorrections) parts.push(`พรุ่งนี้มีนัดแก้ไข ${counts.tomorrowCorrections} คัน`);
  if (counts.unacknowledged) parts.push(`แผนตรวจรอรับทราบ ${counts.unacknowledged} นัด`);
  return parts;
}
