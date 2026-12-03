/* global afterEach, beforeEach, describe, expect, it */
import {
  createInspectionRound,
  createRoundTitle,
  filterInspectionRounds,
  getBuddhistYear,
  listInspectionRounds,
  resetMockInspectionRoundsForTests
} from './inspectionRoundService';

describe('mock inspection round service', () => {
  beforeEach(() => resetMockInspectionRoundsForTests());
  afterEach(() => resetMockInspectionRoundsForTests());

  it('defaults the year to Buddhist Era and includes structured month values', async () => {
    const currentYear = getBuddhistYear();
    const rounds = await listInspectionRounds(currentYear);
    expect(rounds.map((round) => round.roundNumber)).toEqual([1, 2]);
    expect(rounds.every((round) => (
      round.year === currentYear && round.month >= 1 && round.month <= 12
    ))).toBe(true);
    expect(rounds.map((round) => round.status)).toEqual(['open', 'closed']);
  });

  it.each([1, 2, 3, 4])('accepts round number %s and creates a structured title', async (roundNumber) => {
    const year = getBuddhistYear() + 1;
    const round = await createInspectionRound({
      year, roundNumber, month: 3, remarks: ' synthetic note '
    });
    expect(round).toMatchObject({
      year, roundNumber, month: 3, remarks: 'synthetic note', status: 'open'
    });
    expect(round.title).toBe(createRoundTitle(year, roundNumber, 3));
  });

  it('rejects invalid round numbers and months', async () => {
    const year = getBuddhistYear() + 1;
    await expect(createInspectionRound({ year, roundNumber: 5, month: 3 }))
      .rejects.toMatchObject({ code: 'INVALID_ROUND' });
    await expect(createInspectionRound({ year, roundNumber: 4, month: 13 }))
      .rejects.toMatchObject({ code: 'INVALID_ROUND' });
  });

  it('prevents duplicate year and round combinations regardless of selected month', async () => {
    const year = getBuddhistYear();
    await expect(createInspectionRound({ year, roundNumber: 1, month: 12 })).rejects.toMatchObject({ code: 'DUPLICATE_ROUND' });
  });

  it('allows the same round number in another year and multiple open rounds', async () => {
    const year = getBuddhistYear();
    await createInspectionRound({ year: year + 1, roundNumber: 1, month: 6 });
    await createInspectionRound({ year, roundNumber: 3, month: 9 });
    await createInspectionRound({ year, roundNumber: 4, month: 12 });
    const rounds = await listInspectionRounds();
    expect(rounds.filter((round) => round.status === 'open')).toHaveLength(4);
  });

  it('filters all years and specific Buddhist Era business years directly', async () => {
    const year = getBuddhistYear();
    await createInspectionRound({ year: year - 1, roundNumber: 3, month: 2 });
    await expect(listInspectionRounds(year - 1)).resolves.toHaveLength(2);
    await expect(listInspectionRounds()).resolves.toHaveLength(4);
  });

  it('combines year and status filtering and leaves all-years unfiltered', async () => {
    const rounds = await listInspectionRounds();
    const currentYear = getBuddhistYear();
    expect(filterInspectionRounds(rounds, { year: currentYear })).toHaveLength(2);
    expect(filterInspectionRounds(rounds, {
      year: currentYear,
      status: 'open'
    })).toHaveLength(1);
    expect(filterInspectionRounds(rounds, {
      roundNumber: 2
    })).toHaveLength(1);
    expect(filterInspectionRounds(rounds, {
      year: currentYear,
      roundNumber: 2,
      status: 'closed'
    })).toHaveLength(1);
    expect(filterInspectionRounds(rounds, {
      year: currentYear + 100,
      status: 'open'
    })).toHaveLength(0);
  });

  it('filters the supported statuses', async () => {
    const rounds = await listInspectionRounds();
    expect(filterInspectionRounds(rounds, { status: 'open' })).toHaveLength(1);
    expect(filterInspectionRounds(rounds, { status: 'closed' })).toHaveLength(1);
    expect(filterInspectionRounds(rounds, { status: 'pending_correction' })).toHaveLength(1);
  });

  it('generates a new title from changed structured month, round and year values', () => {
    expect(createRoundTitle(2569, 1, 3)).toContain('ครั้งที่ 1 เดือนมีนาคม 2569');
    expect(createRoundTitle(2570, 4, 12)).toContain('ครั้งที่ 4 เดือนธันวาคม 2570');
  });
});
