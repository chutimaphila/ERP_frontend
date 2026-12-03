/* global describe, expect, it */
import { createEmptyChecklistResults } from './inspectionChecklist';
import {
  calculateInspectionStatus,
  getChecklistGroupProgress,
  getChecklistProgress,
  isValidDateOnly,
  MANUAL_INSPECTORS,
  requiresReinspection,
  validateChecklistProgress,
  validateFinalSubmission,
  validateReinspectionDate
} from './inspectionValidation';

const createCompleteData = (overrides = {}) => ({
  round: { id: 'round-synthetic', year: 2569, roundNumber: 1 },
  vehicle: { vehicleId: 'vehicle-synthetic', registrationPlate: 'SYN-001' },
  mileage: '0',
  inspectionFormType: 'BUS',
  startDate: '2026-12-03',
  results: Object.keys(createEmptyChecklistResults()).reduce((result, id) => ({
    ...result,
    [id]: { ...result[id], result: 'PASS' }
  }), createEmptyChecklistResults()),
  additions: [],
  inspector: { type: 'named', name: MANUAL_INSPECTORS[0] },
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
      .toEqual({ total: 2, answered: 2, complete: false });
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
      total: 2, answered: 2, complete: true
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

  it('requires an inspector and custom name without trusting account identity', () => {
    const base = createCompleteData();
    expect(validateFinalSubmission({ ...base, inspector: null }).errors).toContain('กรุณาเลือกผู้ตรวจ');
    expect(validateFinalSubmission({ ...base, inspector: { type: 'other', name: '  ' } }).errors)
      .toContain('กรุณาระบุชื่อ-นามสกุลผู้ตรวจ');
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
