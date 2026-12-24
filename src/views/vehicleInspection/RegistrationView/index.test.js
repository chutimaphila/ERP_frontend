/* global describe, expect, it */
import {
  DRIVING_LICENSE_TYPES, checklistError, toChecklistResults, toCustomerOption, toItemsBody
} from '.';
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
    expect(body[4]).toEqual({ itemNo: 5, result: 'FAIL', description: 'ยางสึก' });
    expect(body[0]).toEqual({ itemNo: 1, result: 'PASS' });
  });

  it('keeps a pass remark and needs only a note on FAIL (no problem type)', () => {
    const results = toChecklistResults(allItems({ 5: 'ยางสึก' }));
    results[14] = { ...results[14], description: ' ดอกยางเหลือน้อย ' };
    results[5] = { ...results[5], problemType: '' };
    expect(checklistError(results)).toBeNull();
    expect(toItemsBody(results)[13]).toEqual({ itemNo: 14, result: 'PASS', description: 'ดอกยางเหลือน้อย' });
  });

  it('offers the seven licence types and stores their short form', () => {
    expect(DRIVING_LICENSE_TYPES.map((type) => type.value)).toEqual([
      'รถยนต์ส่วนบุคคล', 'รถยนต์ส่วนบุคคลตลอดชีพ', 'ท.1', 'ท.2', 'ท.3', 'ท.4', 'ท.5'
    ]);
    expect(DRIVING_LICENSE_TYPES[3].label).toBe('ใบอนุญาตเป็นผู้ขับรถทุกประเภทชนิดที่ 2');
  });

  it('labels factories "short · full" without repeating a same name', () => {
    expect(toCustomerOption({ CODE: 'C1', SHORT_NAME: 'ABC', FULL_NAME: 'ABC Co., Ltd.' }))
      .toEqual({ code: 'C1', name: 'ABC · ABC Co., Ltd.' });
    expect(toCustomerOption({ CODE: 'C2', SHORT_NAME: 'Same', FULL_NAME: 'Same' }).name).toBe('Same');
    expect(toCustomerOption({ CODE: 'C3', SHORT_NAME: null, FULL_NAME: null }).name).toBe('C3');
  });

  it('reports unanswered items and FAIL items without details', () => {
    const results = toChecklistResults(allItems().slice(0, 30));
    expect(checklistError(results)).toBe('ยังตรวจไม่ครบ เหลือ 2 ข้อ');
    const failed = toChecklistResults(allItems({ 7: ' ' }));
    expect(checklistError(failed)).toBe('ข้อ 7: ระบุหมายเหตุของข้อที่ไม่ผ่าน');
  });

  it('labels the stage: fix, Supervisor, HR, done or rejected', () => {
    expect(registrationStage({ decision: 'pending', result: 'PENDING_CORRECTION' })).toBe('รอแก้ไข');
    expect(registrationStage({ decision: 'pending', result: 'PASSED' })).toBe('รอหัวหน้ายืนยัน');
    expect(registrationStage({ decision: 'accepted', hrReceivedAt: null })).toBe('รอ HR ยืนยัน');
    expect(registrationStage({ decision: 'accepted', hrReceivedAt: '2026-12-16 10:00:00' })).toBe('ยืนยันแล้ว');
    expect(registrationStage({ decision: 'rejected', result: 'PASSED' })).toBe('ไม่รับ');
  });
});
