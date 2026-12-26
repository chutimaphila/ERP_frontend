/* global describe, expect, it */
import { createEmptyChecklistResults } from './inspectionChecklist';
import {
  calculateInspectionStatus,
  describeChecklistGaps,
  getChecklistGroupProgress,
  getChecklistProgress,
  isValidDateOnly,
  requiresReinspection,
  validateChecklistProgress,
  validateFinalSubmission,
  validateReinspectionDate
} from './inspectionValidation';

const createCompleteData = (overrides = {}) => ({
  round: { id: 1, year: 2026, roundNumber: 1 },
  vehicle: { vehicleId: 'vehicle-synthetic', registrationPlate: 'SYN-001' },
  mileage: '0',
  inspectionFormType: 'BUS',
  startDate: '2026-12-03',
  results: Object.keys(createEmptyChecklistResults()).reduce((result, id) => ({
    ...result,
    [id]: { ...result[id], result: 'PASS' }
  }), createEmptyChecklistResults()),
  additions: [],
  reinspectionDate: '',
  processingCount: 0,
  ...overrides
});

describe('inspection workflow validation', () => {
  it('calculates unanswered, passed and failed counts only across the fixed 32 items', () => {
    const results = createEmptyChecklistResults();
    results['1'].result = 'PASS';
    results['2'].result = 'FAIL';
    expect(getChecklistProgress(results)).toEqual({
      total: 32, answered: 2, passed: 1, failed: 1, unanswered: 30
    });
    expect(getChecklistGroupProgress({ items: [{ id: 1 }, { id: 2 }] }, results))
      .toEqual({
        total: 2, answered: 2, failed: 1, complete: false
      });
  });

  it('requires all checklist answers and complete defect details for failures', () => {
    const results = createEmptyChecklistResults();
    expect(validateChecklistProgress({ results }).incompleteItemIds).toHaveLength(32);
    results['1'] = {
      ...results['1'], result: 'FAIL', problemType: ' ชำรุด ', description: ' แก้ไข '
    };
    expect(validateChecklistProgress({ results }).valid).toBe(false);
    expect(validateChecklistProgress({ results }).incompleteItemIds).toContain(2);
    results['2'] = {
      ...results['2'], result: 'FAIL', problemType: 'ชำรุด', description: 'พบรอยรั่ว'
    };
    expect(validateChecklistProgress({ results }).incompleteItemIds).toHaveLength(30);
  });

  it('checks group completion using answers and defect details', () => {
    const group = { items: [{ id: 1 }, { id: 2 }] };
    const results = {
      1: { result: 'PASS' },
      2: { result: 'FAIL', problemType: 'เสีย', description: 'ชำรุด' }
    };
    expect(getChecklistGroupProgress(group, results)).toEqual({
      total: 2, answered: 2, failed: 1, complete: true
    });
    results[2].description = ' ';
    expect(getChecklistGroupProgress(group, results).complete).toBe(false);
  });

  it('rejects incomplete Addition entries but leaves an empty Addition list valid', () => {
    const results = createEmptyChecklistResults();
    Object.keys(results).forEach((id) => { results[id].result = 'PASS'; });
    expect(validateChecklistProgress({ results, additions: [] }).valid).toBe(true);
    expect(validateChecklistProgress({
      results, additions: [{ id: 'addition-1', name: 'ISO', description: ' ' }]
    }).incompleteAdditionIds).toEqual(['addition-1']);
  });

  it('blocks progression while image processing is pending', () => {
    const results = createEmptyChecklistResults();
    Object.keys(results).forEach((id) => { results[id].result = 'PASS'; });
    expect(validateChecklistProgress({ results, processingCount: 1 })
      .imageProcessingPending).toBe(true);
    expect(validateChecklistProgress({ results, processingCount: 1 }).valid).toBe(false);
  });

  it('accepts valid Gregorian date-only values and rejects impossible dates', () => {
    expect(isValidDateOnly('2026-12-03')).toBe(true);
    expect(isValidDateOnly('2026-02-29')).toBe(false);
    expect(isValidDateOnly('2569-01-01')).toBe(true);
    expect(isValidDateOnly('2026-2-03')).toBe(false);
  });

  it('requires reinspection on or after the inspection date for corrections', () => {
    expect(validateReinspectionDate('2026-12-02', '2026-12-03'))
      .toBe('วันที่ตรวจซ้ำต้องไม่ก่อนวันที่เริ่มตรวจ');
    expect(validateReinspectionDate('2026-12-03', '2026-12-03')).toBe('');
    expect(validateReinspectionDate('2026-02-31', '2026-12-03')).not.toBe('');
  });

  it('requires a reinspection date for failures and valid Addition defects only', () => {
    const results = createEmptyChecklistResults();
    results['1'].result = 'FAIL';
    expect(requiresReinspection(results, [])).toBe(true);
    expect(requiresReinspection(createEmptyChecklistResults(), [
      { name: 'sticker', description: 'torn' }
    ]))
      .toBe(true);
    expect(requiresReinspection(createEmptyChecklistResults(), [{ name: 'sticker', description: ' ' }]))
      .toBe(false);
  });

  it('does not ask for an inspector: the backend records the logged-in user', () => {
    expect(validateFinalSubmission({ ...createCompleteData(), inspector: null }).valid).toBe(true);
  });

  it('validates final fixed results and displays separate Addition status rules', () => {
    const passing = createCompleteData();
    expect(validateFinalSubmission(passing).valid).toBe(true);
    expect(calculateInspectionStatus(passing)).toBe('PASSED');
    const failed = createCompleteData({
      results: {
        ...createCompleteData().results,
        1: {
          result: 'FAIL', problemType: 'ชำรุด', description: 'พบรอยรั่ว', attachments: []
        }
      },
      reinspectionDate: '2026-12-04'
    });
    expect(calculateInspectionStatus(failed)).toBe('PENDING_CORRECTION');
    const additionOnly = createCompleteData({
      additions: [{ id: 'addition-1', name: 'สติกเกอร์ ISO', description: 'หลุดลอก' }],
      reinspectionDate: '2026-12-04'
    });
    expect(calculateInspectionStatus(additionOnly)).toBe('PENDING_CORRECTION');
    expect(calculateInspectionStatus({ ...passing, isDraft: true })).toBe('DRAFT');
  });
});

describe('describeChecklistGaps', () => {
  it('lists unanswered items, failed items missing detail, bad additions and pending images', () => {
    const results = createEmptyChecklistResults();
    Object.keys(results).forEach((id) => { results[id] = { ...results[id], result: 'PASS' }; });
    results[3] = { ...results[3], result: null };
    results[5] = {
      ...results[5], result: 'FAIL', problemType: '', description: ''
    };
    const validation = validateChecklistProgress({
      results, additions: [{ id: 'a1', name: '', description: '' }], processingCount: 1
    });
    expect(describeChecklistGaps(validation, results)).toEqual([
      'ยังไม่ได้เลือกผลตรวจ 1 ข้อ: ข้อ 3',
      'ข้อที่ไม่ผ่านยังไม่ได้กรอกหมายเหตุ: ข้อ 5',
      'Addition ยังกรอกชื่อหรือรายละเอียดไม่ครบ 1 รายการ',
      'รูปภาพยังประมวลผลไม่เสร็จ กรุณารอสักครู่'
    ]);
  });
});
