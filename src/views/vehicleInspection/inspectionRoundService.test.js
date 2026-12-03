/* global afterEach, beforeEach, describe, expect, it */
import {
  createInspectionRound,
  createRoundTitle,
  getBuddhistYear,
  listInspectionRounds,
  resetMockInspectionRoundsForTests
} from './inspectionRoundService';

describe('mock inspection round service', () => {
  beforeEach(() => resetMockInspectionRoundsForTests());
  afterEach(() => resetMockInspectionRoundsForTests());

  it('defaults the year to the Buddhist Era and provides mock rounds for that year', async () => {
    const currentYear = getBuddhistYear();
    const rounds = await listInspectionRounds(currentYear);

    expect(currentYear).toBe(new Date().getFullYear() + 543);
    expect(rounds.map((round) => round.roundNumber)).toEqual([1, 2]);
    expect(rounds.every((round) => round.status === 'open')).toBe(true);
  });

  it('generates the round title and stores optional remarks in memory', async () => {
    const year = getBuddhistYear();
    const round = await createInspectionRound({ year, roundNumber: 3, remarks: '  synthetic note  ' });

    expect(round.title).toBe(createRoundTitle(year, 3));
    expect(round.remarks).toBe('synthetic note');
    expect(round.status).toBe('open');
  });

  it('prevents duplicate year and round combinations', async () => {
    const year = getBuddhistYear();

    await expect(createInspectionRound({ year, roundNumber: 1 })).rejects.toMatchObject({
      code: 'DUPLICATE_ROUND'
    });
  });

  it('allows multiple rounds to remain open concurrently', async () => {
    const year = getBuddhistYear();
    await createInspectionRound({ year, roundNumber: 3 });

    const rounds = await listInspectionRounds(year);
    expect(rounds).toHaveLength(3);
    expect(rounds.map((round) => round.status)).toEqual(['open', 'open', 'open']);
  });

  it('filters rounds by selected year and rejects invalid round input', async () => {
    const year = getBuddhistYear();
    await createInspectionRound({ year: year - 1, roundNumber: 3 });

    await expect(listInspectionRounds(year - 1)).resolves.toHaveLength(1);
    await expect(createInspectionRound({ year, roundNumber: 4 })).rejects.toMatchObject({
      code: 'INVALID_ROUND'
    });
  });
});
