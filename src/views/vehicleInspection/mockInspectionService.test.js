/* global afterEach, describe, expect, it */
import {
  clearMockInspectionDataForTests,
  listMockInspectionDrafts,
  listMockInspectionSubmissions,
  removeMockInspectionDraft,
  saveMockInspectionDraft,
  submitMockInspection
} from './mockInspectionService';

const createDraft = (overrides = {}) => ({
  round: { id: 'round-synthetic', roundNumber: 1, year: 2569 },
  vehicle: { vehicleId: 'vehicle-synthetic', registrationPlate: 'SYN-001' },
  mileage: '10',
  currentStep: 2,
  results: { 1: { result: 'FAIL', attachments: [] } },
  additions: [],
  inspector: { type: 'other', name: 'Synthetic Inspector' },
  reinspectionDate: '2026-12-10',
  remarks: 'draft note',
  ...overrides
});

describe('in-memory mock inspection persistence', () => {
  afterEach(() => clearMockInspectionDataForTests());

  it('saves an incomplete draft and stamps it as DRAFT without requiring final validation', () => {
    const saved = saveMockInspectionDraft(createDraft());
    expect(saved).toMatchObject({ status: 'DRAFT', currentStep: 2, mileage: '10' });
    expect(saved.lastSavedAt).toEqual(expect.any(String));
    expect(listMockInspectionDrafts('round-synthetic')).toHaveLength(1);
  });

  it('updates the matching round and vehicle draft instead of duplicating it', () => {
    const first = saveMockInspectionDraft(createDraft());
    const updated = saveMockInspectionDraft(createDraft({ mileage: '20' }));
    expect(updated.id).toBe(first.id);
    expect(updated.mileage).toBe('20');
    expect(listMockInspectionDrafts()).toHaveLength(1);
  });

  it('updates a selected draft and preserves in-memory Blob attachments', () => {
    const blob = new Blob(['synthetic image'], { type: 'image/jpeg' });
    const draft = saveMockInspectionDraft(createDraft({
      results: { 1: { attachments: [{ blob }] } }
    }));
    const resumed = listMockInspectionDrafts('round-synthetic')[0];
    expect(resumed.id).toBe(draft.id);
    expect(resumed.results['1'].attachments[0].blob).toBe(blob);
  });

  it('removes a draft only when explicitly requested or after successful mock submit', () => {
    const draft = saveMockInspectionDraft(createDraft());
    expect(removeMockInspectionDraft(draft.id)).toBe(true);
    expect(removeMockInspectionDraft(draft.id)).toBe(false);
  });

  it('stores a submitted mock result and removes its draft only after success', () => {
    const draft = saveMockInspectionDraft(createDraft());
    const result = submitMockInspection({
      round: draft.round,
      vehicle: draft.vehicle,
      status: 'PASSED',
      results: draft.results
    }, draft.id, 'submission-1');
    expect(result.status).toBe('PASSED');
    expect(result.submittedAt).toEqual(expect.any(String));
    expect(listMockInspectionSubmissions('round-synthetic')).toHaveLength(1);
    expect(listMockInspectionDrafts('round-synthetic')).toHaveLength(0);
    expect(() => submitMockInspection(result, null, 'submission-1'))
      .toThrow(expect.objectContaining({ code: 'DUPLICATE_SUBMISSION' }));
  });
});
