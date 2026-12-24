/* eslint-env jest */
import {
  entryOutcome, factoryCards, factoryFilter, roundCards, summarize
} from './historyUtils';

const entry = (id, fields) => ({
  id, parentId: null, roundId: 1, customerCode: 'A01', status: 'PASSED', latestCorrection: null, ...fields
});

const passed = entry(1, {});
const pending = entry(2, { status: 'PENDING_CORRECTION' });
const fixed = entry(3, { status: 'PENDING_CORRECTION', latestCorrection: { status: 'PASSED' } });
const correction = entry(4, { parentId: 2, status: 'PENDING_CORRECTION' });

describe('history helpers', () => {
  it('derives the outcome and counts them', () => {
    expect([passed, pending, fixed].map(entryOutcome)).toEqual(['passed', 'pending', 'fixed']);
    expect(summarize([passed, pending, fixed])).toEqual({
      total: 3, passed: 1, pending: 1, fixed: 1
    });
  });

  it('lists customers plus factories seen in the round, ignoring corrections', () => {
    const cards = factoryCards(
      [{ CODE: 'B02', SHORT_NAME: 'ZETA', FULL_NAME: 'Zeta Co.' }, { CODE: 'A01', SHORT_NAME: 'ALPHA' }],
      [passed, pending, correction, entry(5, { customerCode: 'C03', customerShortName: 'GAMMA' })]
    );
    expect(cards.map((card) => [card.code, card.shortName, card.summary.total])).toEqual([
      ['A01', 'ALPHA', 2], ['C03', 'GAMMA', 1], ['B02', 'ZETA', 0], ['-', 'อื่นๆ', 0]
    ]);
  });

  it('puts entries without a factory in the last "อื่นๆ" card', () => {
    const cards = factoryCards([], [entry(7, { customerCode: null })]);
    expect(cards.map((card) => [card.code, card.summary.total])).toEqual([['-', 1]]);
    expect(factoryFilter('-')).toEqual({ noCustomer: true });
    expect(factoryFilter('A01')).toEqual({ customerCode: 'A01' });
  });

  it('keeps only rounds with inspections, newest first', () => {
    const rounds = [{ id: 1, title: 'r1' }, { id: 2, title: 'r2' }, { id: 3, title: 'r3' }];
    const cards = roundCards(rounds, [passed, entry(6, { roundId: 3 }), correction]);
    expect(cards.map((card) => [card.round.id, card.summary.total])).toEqual([[3, 1], [1, 1]]);
  });
});
