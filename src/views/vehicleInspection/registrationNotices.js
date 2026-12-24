import { addDays } from './agendaUtils';

/** Passed all 32 items and waiting for a Supervisor-level inspector. */
export const waitingForApproval = (rows) => rows.filter((row) => (
  row.decision === 'pending' && row.result === 'PASSED'
));

/** Accepted by the inspection team, not yet entered by AdminHR. */
export const waitingForHr = (rows) => rows.filter((row) => (
  row.decision === 'accepted' && !row.hrReceivedAt
));

/** Entered by AdminHR within the last 7 days (today included), newest first. */
export const recentlyReceived = (rows, today) => {
  const since = addDays(today, -6);
  return rows
    .filter((row) => row.hrReceivedAt && row.hrReceivedAt.slice(0, 10) >= since)
    .sort((a, b) => b.hrReceivedAt.localeCompare(a.hrReceivedAt));
};

/**
 * Registration lines for the bell and the login popup. Approvers and AdminHR get a count to
 * act on; inspectors only hear which vehicles AdminHR confirmed (not counted on the bell).
 */
export function registrationAlerts(rows, today, { approves, receives, inspects }) {
  const parts = [];
  let total = 0;
  if (approves) {
    const count = waitingForApproval(rows).length;
    total += count;
    if (count) parts.push(`รถร่วมใหม่รอหัวหน้ายืนยัน ${count} คัน`);
  }
  if (receives) {
    const count = waitingForHr(rows).length;
    total += count;
    if (count) parts.push(`รถเข้าใหม่รอบันทึก ${count} คัน`);
  }
  if (inspects) {
    const count = recentlyReceived(rows, today).length;
    if (count) parts.push(`รถร่วมใหม่ยืนยันแล้ว ${count} คัน`);
  }
  return { total, parts };
}
