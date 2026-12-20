/* global describe, expect, it */
import { checklistError, toChecklistResults, toItemsBody } from '.';
import { registrationStage } from '../RegistrationsView';

const allItems = (failures = {}) => Array.from({ length: 32 }, (_, index) => {
  const itemNo = index + 1;
  return failures[itemNo]
    ? {
      itemNo, result: 'FAIL', problemType: 'ชำรุด', description: failures[itemNo]
    }
    : {
      itemNo, result: 'PASS', problemType: null, description: null
    };
});

describe('registration checklist helpers', () => {
  it('round-trips API items through the checklist answers', () => {
    const results = toChecklistResults(allItems({ 5: 'ยางสึก' }));
    expect(checklistError(results)).toBeNull();
    const body = toItemsBody(results);
    expect(body).toHaveLength(32);
    expect(body[4]).toEqual({
      itemNo: 5, result: 'FAIL', problemType: 'ชำรุด', description: 'ยางสึก'
    });
    expect(body[0]).toEqual({ itemNo: 1, result: 'PASS' });
  });

  it('reports unanswered items and FAIL items without details', () => {
    const results = toChecklistResults(allItems().slice(0, 30));
    expect(checklistError(results)).toBe('ยังตรวจไม่ครบ เหลือ 2 ข้อ');
    const failed = toChecklistResults(allItems({ 7: ' ' }));
    expect(checklistError(failed)).toBe('ข้อ 7: ระบุประเภทและรายละเอียดปัญหา');
  });

  it('labels the stage: fix, Supervisor, HR, done or rejected', () => {
    expect(registrationStage({ decision: 'pending', result: 'PENDING_CORRECTION' })).toBe('รอแก้ไข');
    expect(registrationStage({ decision: 'pending', result: 'PASSED' })).toBe('รอหัวหน้ายืนยัน');
    expect(registrationStage({ decision: 'accepted', hrReceivedAt: null })).toBe('รอ HR ยืนยัน');
    expect(registrationStage({ decision: 'accepted', hrReceivedAt: '2026-12-16 10:00:00' })).toBe('ยืนยันแล้ว');
    expect(registrationStage({ decision: 'rejected', result: 'PASSED' })).toBe('ไม่รับ');
  });
});
