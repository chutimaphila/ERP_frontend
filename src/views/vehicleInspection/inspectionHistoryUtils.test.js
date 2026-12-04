/* global describe, expect, it */
import { getHistoryFilterOptions, groupInspectionHistory } from './inspectionHistoryUtils';

const records = [
  {
    inspectionId: 'inspection-a',
    cycleId: 'cycle-1',
    year: 2569,
    roundNumber: 1,
    factoryId: 'factory-a',
    factoryName: 'โรงงาน A',
    vehicleCode: 'VH-01'
  },
  {
    inspectionId: 'inspection-b',
    cycleId: 'cycle-1',
    year: 2569,
    roundNumber: 1,
    factoryId: 'factory-a',
    factoryName: 'โรงงาน A',
    vehicleCode: 'VH-02',
    factorySummary: {
      complete: true, vehicleCount: 2, passedCount: 1, failedCount: 1
    }
  },
  {
    inspectionId: 'inspection-c',
    cycleId: 'cycle-2',
    year: 2568,
    roundNumber: 2,
    factoryId: 'factory-b',
    factoryName: 'โรงงาน B',
    vehicleCode: 'VH-03'
  }
];

describe('inspection history data grouping', () => {
  it('groups supplied records by year, cycle, and factory without inventing summaries', () => {
    const result = groupInspectionHistory(records);

    expect(result.map((group) => group.year)).toEqual([2569, 2568]);
    expect(result[0].cycles[0].factories[0].records).toHaveLength(2);
    expect(result[0].cycles[0].factories[0].summary).toEqual({
      vehicleCount: 2, passedCount: 1, failedCount: 1
    });
    expect(result[1].cycles[0].factories[0].summary).toBeNull();
  });

  it('ignores incomplete records and builds filters from supplied data only', () => {
    const result = groupInspectionHistory([...records, { inspectionId: 'incomplete' }]);
    const filters = getHistoryFilterOptions(records);

    expect(result[0].cycles).toHaveLength(1);
    expect(filters.years).toEqual([2569, 2568]);
    expect(filters.rounds).toEqual(['cycle-1:1', 'cycle-2:2']);
    expect(filters.factories.map((factory) => factory.name)).toEqual(['โรงงาน A', 'โรงงาน B']);
  });
});
