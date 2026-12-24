/* global beforeEach, describe, expect, it, jest */
import createSafetyApiClient from 'src/utils/safetyApiClient';
import {
  fetchFuelCards, fetchFuelRecords, fuelErrorMessage, saveFuelBill, saveFuelCard
} from './fuelService';

jest.mock('src/utils/safetyApiClient', () => {
  const client = { get: jest.fn(), post: jest.fn() };
  return () => client;
});
jest.mock('src/config', () => ({ AUTH_CSRF_HEADER: 'X-CSRF-Token' }));

const mockClient = createSafetyApiClient();
const CSRF = 'a'.repeat(64);
const ok = (data) => ({ data: { status: 'success', message: 'ok', data } });

describe('fuelService', () => {
  beforeEach(() => {
    mockClient.get.mockReset();
    mockClient.post.mockReset();
  });

  it('asks for the waiting fills without dates and drops rows it cannot read', async () => {
    mockClient.get.mockResolvedValue(ok({
      state: 'waiting',
      records: [
        {
          id: 7, filledAt: '2026-12-24 15:29', driver: { name: 'มานพ', employeeCode: 'KPN030' }, liters: 40.5, amount: 1300, odometer: 1000, previousOdometer: null, billNo: null, card: null
        },
        { id: 'x' }, null
      ]
    }));
    const rows = await fetchFuelRecords({ state: 'waiting', from: '2026-12-01', to: '' });
    expect(mockClient.get).toHaveBeenCalledWith('/api/fuel/records', { withCredentials: true, params: { state: 'waiting' } });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({
      id: 7, driverName: 'มานพ', liters: 40.5, card: null
    });
  });

  it('sends both dates for the finished fills', async () => {
    mockClient.get.mockResolvedValue(ok({ records: [] }));
    await fetchFuelRecords({ state: 'done', from: '2026-12-01', to: '2026-12-24' });
    expect(mockClient.get.mock.calls[0][1].params)
      .toEqual({ state: 'done', from: '2026-12-01', to: '2026-12-24' });
  });

  it('refuses an answer that is not a list', async () => {
    mockClient.get.mockResolvedValue(ok({}));
    await expect(fetchFuelCards()).rejects.toThrow();
  });

  it('saves a bill, a changed bill and a card with exactly the fields the API takes', async () => {
    mockClient.post.mockResolvedValue(ok({}));
    await saveFuelBill({
      id: 7, billNo: ' R1 ', cardId: 2, replace: false
    }, CSRF);
    await saveFuelBill({
      id: 7, billNo: 'R2', cardId: 2, replace: true
    }, CSRF);
    await saveFuelCard({
      name: 'VIP05 ', number: '1234567890', issuedOn: '2026-01-01', expiresOn: '2027-01-01', amount: 5000, note: ' ', usedThisMonth: 9
    }, CSRF);
    const calls = mockClient.post.mock.calls.map(([path, body]) => [path, body]);
    expect(calls).toEqual([
      ['/api/fuel/bill', { id: 7, billNo: 'R1', cardId: 2 }],
      ['/api/fuel/rebill', { id: 7, billNo: 'R2', cardId: 2 }],
      ['/api/fuel/card', {
        id: null, name: 'VIP05', number: '1234567890', issuedOn: '2026-01-01', expiresOn: '2027-01-01', amount: 5000, note: null
      }]
    ]);
    expect(mockClient.post.mock.calls[0][2].headers['X-CSRF-Token']).toBe(CSRF);
  });

  it('sends nothing without a verified session', async () => {
    await expect(saveFuelBill({
      id: 7, billNo: 'R1', cardId: 2, replace: false
    }, null)).rejects.toThrow();
    expect(mockClient.post).not.toHaveBeenCalled();
  });

  it('explains the errors in Thai', () => {
    expect(fuelErrorMessage({ response: { data: { data: { code: 'FUEL_CARD_NAME_TAKEN' } } } })).toContain('มีบัตรชื่อนี้แล้ว');
    expect(fuelErrorMessage(new Error('x'))).toContain('ติดต่อระบบน้ำมันไม่ได้');
  });
});
