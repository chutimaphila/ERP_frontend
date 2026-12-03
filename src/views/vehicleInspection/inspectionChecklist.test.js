/* global describe, expect, it */
import {
  createEmptyChecklistResults,
  INSPECTION_CHECKLIST_GROUPS,
  INSPECTION_CHECKLIST_ITEMS
} from './inspectionChecklist';

describe('fixed vehicle inspection checklist', () => {
  it('contains exactly 32 stable, unique IDs in the original sequence', () => {
    expect(INSPECTION_CHECKLIST_ITEMS).toHaveLength(32);
    expect(INSPECTION_CHECKLIST_ITEMS.map((item) => item.id)).toEqual(
      Array.from({ length: 32 }, (_, index) => index + 1)
    );
    expect(new Set(INSPECTION_CHECKLIST_ITEMS.map((item) => item.id)).size).toBe(32);
  });

  it('organizes the fixed sequence into the five required group sizes', () => {
    expect(INSPECTION_CHECKLIST_GROUPS.map((group) => group.items.length))
      .toEqual([10, 5, 8, 6, 3]);
  });

  it('retains the fixed Bus and Van criteria for every inspection form type', () => {
    const criteria = INSPECTION_CHECKLIST_ITEMS.filter((item) => item.criteria);
    expect(criteria.map(({ id, criteria: text }) => [id, text])).toEqual([
      [14, 'อายุการใช้งานไม่เกิน 2 ปี'],
      [15, 'Bus 120–130 PSI / Van 40–50 PSI'],
      [18, 'อายุการใช้งานไม่เกิน 2 ปี'],
      [25, 'Bus 6 / Van 2'],
      [26, 'Bus 8 จุด'],
      [29, 'Bus 2 (10 lbs) / Van 2 (5 lbs)'],
      [32, 'Van 10 ปี / Bus 20 ปี']
    ]);
    expect(INSPECTION_CHECKLIST_ITEMS[23].label).toBe('กรวย 2 (Bus) / สามเหลี่ยม 2 (Van)');
  });

  it('starts every item unanswered with empty defect data', () => {
    const results = createEmptyChecklistResults();
    expect(Object.keys(results)).toHaveLength(32);
    expect(results['1']).toEqual({
      result: null, problemType: '', description: '', attachments: []
    });
  });
});
