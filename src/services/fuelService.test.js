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

  it('asks for the fills of the days and drops what it cannot read', async () => {
    mockClient.get.mockResolvedValue(ok({
      records: [
        {
          id: 7,
          filledAt: '2026-12-24 15:29',
          driver: { name: 'มานพ', employeeCode: 'KPN030' },
          liters: 40.5,
          amount: 1300,
          odometer: 1000,
          previousOdometer: null,
          billNo: 'R1',
          card: { id: 3, name: 'VIP03' },
          edits: [
            {
              at: '2026-12-24 15:40',
              by: { name: 'มานพ', employeeCode: 'KPN030' },
              changes: [{ field: 'liters', from: 40, to: 40.5 }, { field: 'other', from: 1, to: 2 }]
            },
            { at: null }
          ]
        },
        { id: 'x' }, null
      ]
    }));
    const rows = await fetchFuelRecords({ from: '2026-12-01', to: '2026-12-24' });
    expect(mockClient.get).toHaveBeenCalledWith('/api/fuel/records', {
      withCredentials: true, params: { from: '2026-12-01', to: '2026-12-24' }
    });
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ id: 7, driverName: 'มานพ', liters: 40.5 });
    expect(rows[0].edits).toEqual([{
      at: '2026-12-24 15:40', driverName: 'มานพ', employeeCode: 'KPN030', office: false, changes: [{ field: 'liters', from: 40, to: 40.5 }]
    }]);
  });

  it('refuses an answer that is not a list', async () => {
    mockClient.get.mockResolvedValue(ok({}));
    await expect(fetchFuelCards()).rejects.toThrow();
  });

  it('saves a corrected bill and a card with exactly the fields the API takes', async () => {
    mockClient.post.mockResolvedValue(ok({}));
    await saveFuelBill({
      id: 7, billNo: ' R1 ', cardId: 2, station: 'ปตท.', odometer: 181724, plate: 'x'
    }, CSRF);
    await saveFuelCard({
      name: 'VIP05 ', number: '1234567890', issuedOn: '2026-01-01', expiresOn: '2027-01-01', amount: 5000, note: ' ', usedThisMonth: 9
    }, CSRF);
    const calls = mockClient.post.mock.calls.map(([path, body]) => [path, body]);
    expect(calls).toEqual([
      ['/api/fuel/bill', {
        id: 7, billNo: 'R1', cardId: 2, station: 'ปตท.', odometer: 181724
      }],
      ['/api/fuel/card', {
        id: null, name: 'VIP05', number: '1234567890', issuedOn: '2026-01-01', expiresOn: '2027-01-01', amount: 5000, note: null
      }]
    ]);
    expect(mockClient.post.mock.calls[0][2].headers['X-CSRF-Token']).toBe(CSRF);
  });

  it('sends nothing without a verified session', async () => {
    await expect(saveFuelBill({ id: 7, billNo: 'R1', cardId: 2 }, null)).rejects.toThrow();
    expect(mockClient.post).not.toHaveBeenCalled();
  });

  it('explains the errors in Thai', () => {
    expect(fuelErrorMessage({ response: { data: { data: { code: 'FUEL_CARD_NAME_TAKEN' } } } })).toContain('มีบัตรชื่อนี้แล้ว');
    expect(fuelErrorMessage({ response: { data: { data: { code: 'FUEL_ODOMETER_TOO_LOW', limit: 125430 } } } })).toBe('เลขไมล์ต้องไม่ต่ำกว่าครั้งก่อน (125,430 กม.)');
    expect(fuelErrorMessage(new Error('x'))).toContain('ติดต่อระบบน้ำมันไม่ได้');
  });
});
