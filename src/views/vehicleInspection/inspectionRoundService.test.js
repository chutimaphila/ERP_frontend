/* global beforeEach, describe, expect, it, jest */
import {
  closeRound, createRound, listRounds
} from 'src/services/vehicleInspectionRecordService';
import {
  closeInspectionRound,
  createInspectionRound,
  createRoundTitle,
  filterInspectionRounds,
  getInspectionYear,
  listInspectionRounds,
  toDisplayRound
} from './inspectionRoundService';

jest.mock('src/services/vehicleInspectionRecordService', () => ({
  closeRound: jest.fn(),
  createRound: jest.fn(),
  listRounds: jest.fn()
}));

const apiRound = (overrides = {}) => ({
  id: 1,
  year: 2026,
  roundNumber: 4,
  month: 12,
  remarks: null,
  status: 'open',
  inspectedVehicles: 3,
  pendingCorrectionVehicles: 0,
  ...overrides
});

describe('inspection round service', () => {
  beforeEach(() => jest.clearAllMocks());

  it('uses Gregorian years in the Bangkok timezone', () => {
    expect(getInspectionYear(new Date('2026-12-31T17:30:00.000Z'))).toBe(2027);
    expect(createRoundTitle(2026, 4, 12)).toBe('รอบการตรวจรถครั้งที่ 4 เดือนธันวาคม 2026');
  });

  it('derives the display status from the round and its pending corrections', () => {
    expect(toDisplayRound(apiRound()).status).toBe('open');
    expect(toDisplayRound(apiRound({ status: 'open', pendingCorrectionVehicles: 2 })).status).toBe('open');
    expect(toDisplayRound(apiRound({ status: 'closed', pendingCorrectionVehicles: 2 })).status)
      .toBe('pending_correction');
    expect(toDisplayRound(apiRound({ status: 'closed' }))).toMatchObject({
      status: 'closed', roundStatus: 'closed', remarks: '', title: 'รอบการตรวจรถครั้งที่ 4 เดือนธันวาคม 2026'
    });
  });

  it('lists rounds from the backend in year and round order', async () => {
    listRounds.mockResolvedValue([
      apiRound({ id: 2, roundNumber: 2 }), apiRound({ id: 1, roundNumber: 1 })
    ]);
    expect((await listInspectionRounds()).map((round) => round.id)).toEqual([1, 2]);
  });

  it('filters by year, status and round number', () => {
    const rounds = [toDisplayRound(apiRound()), toDisplayRound(apiRound({ id: 2, year: 2025, status: 'closed' }))];
    expect(filterInspectionRounds(rounds, { year: 2025 }).map((round) => round.id)).toEqual([2]);
    expect(filterInspectionRounds(rounds, { status: 'open' }).map((round) => round.id)).toEqual([1]);
    expect(filterInspectionRounds(rounds, { roundNumber: 1 })).toEqual([]);
  });

  it('creates a round with trimmed remarks and maps a 409 to DUPLICATE_ROUND', async () => {
    createRound.mockResolvedValueOnce({ id: 9 });
    await createInspectionRound({
      year: 2026, roundNumber: 1, month: 3, remarks: ' note '
    }, 'csrf');
    expect(createRound).toHaveBeenCalledWith({
      year: 2026, roundNumber: 1, month: 3, remarks: 'note'
    }, 'csrf');

    const conflict = new Error('exists');
    conflict.code = 'CONFLICT';
    createRound.mockRejectedValueOnce(conflict);
    await expect(createInspectionRound({ year: 2026, roundNumber: 1, month: 3 }, 'csrf'))
      .rejects.toMatchObject({ code: 'DUPLICATE_ROUND' });
  });

  it('closes a round through the backend', async () => {
    closeRound.mockResolvedValue(null);
    await closeInspectionRound(5, 'csrf');
    expect(closeRound).toHaveBeenCalledWith(5, 'csrf');
  });
});
