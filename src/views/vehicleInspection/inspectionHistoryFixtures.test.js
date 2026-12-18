/* global describe, expect, it */
import {
  createInspectionHistoryFixtures,
  findInspectionHistoryFactoryFixture,
  findInspectionHistoryFixture,
  getInspectionHistoryFixtures
} from './inspectionHistoryFixtures';

describe('inspection history development fixtures', () => {
  it('provides connected synthetic rounds, factory records, and full checklists', () => {
    const fixtures = createInspectionHistoryFixtures(2569, 12);

    expect(fixtures).toHaveLength(6);
    expect(fixtures.every((record) => record.isSynthetic)).toBe(true);
    expect(fixtures.every((record) => record.checklistResults)).toBe(true);
    expect(fixtures[0].checklistResults).toHaveLength(32);
    expect(fixtures[1].result).toBe('FAILED');
    expect(fixtures[1].additions).toHaveLength(1);
    expect(fixtures.find((record) => record.roundNumber === 3).cycleId).toBe('preview-2569-3');
    expect(getInspectionHistoryFixtures()).toEqual([]);
    const originalEnvironment = process.env.NODE_ENV;
    process.env.NODE_ENV = 'development';
    try {
      expect(findInspectionHistoryFixture('sample-inspection-001').isSynthetic).toBe(true);
      expect(findInspectionHistoryFactoryFixture(
        `preview-${findInspectionHistoryFixture('sample-inspection-001').year}-1`,
        'sample-factory-east'
      )).toHaveLength(2);
    } finally {
      process.env.NODE_ENV = originalEnvironment;
    }
  });
});
