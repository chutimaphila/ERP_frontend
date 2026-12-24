/* eslint-env jest */
import {
  recentlyReceived, registrationAlerts, waitingForApproval, waitingForHr
} from './registrationNotices';

const rows = [
  { id: 1, decision: 'pending', result: 'PASSED' },
  { id: 2, decision: 'pending', result: 'PENDING_CORRECTION' },
  { id: 3, decision: 'accepted', hrReceivedAt: null },
  { id: 4, decision: 'accepted', hrReceivedAt: '2026-12-20 09:00:00' },
  { id: 5, decision: 'accepted', hrReceivedAt: '2026-12-14 09:00:00' },
  { id: 6, decision: 'accepted', hrReceivedAt: '2026-12-13 23:59:00' }
];

describe('registration notices', () => {
  it('splits rows by who has to act', () => {
    expect(waitingForApproval(rows).map((row) => row.id)).toEqual([1]);
    expect(waitingForHr(rows).map((row) => row.id)).toEqual([3]);
    expect(recentlyReceived(rows, '2026-12-20').map((row) => row.id)).toEqual([4, 5]);
  });

  it('counts only what the user acts on', () => {
    expect(registrationAlerts(rows, '2026-12-20', { approves: true, receives: false, inspects: true })).toEqual({
      total: 1, parts: ['รถร่วมใหม่รอหัวหน้ายืนยัน 1 คัน', 'รถร่วมใหม่ยืนยันแล้ว 2 คัน']
    });
    expect(registrationAlerts(rows, '2026-12-20', { approves: false, receives: true, inspects: false })).toEqual({
      total: 1, parts: ['รถเข้าใหม่รอบันทึก 1 คัน']
    });
    expect(registrationAlerts([], '2026-12-20', { approves: true, receives: true, inspects: true })).toEqual({
      total: 0, parts: []
    });
  });
});
