/* global beforeEach, describe, expect, it, jest */
import createSafetyApiClient from 'src/utils/safetyApiClient';
import {
  dailyCheckErrorCode, fetchDailyCheck, fetchDailyCheckCompanies, fetchDailyChecks
} from './dailyCheckService';

jest.mock('src/utils/safetyApiClient', () => {
  const client = { get: jest.fn() };
  return () => client;
});

const mockClient = createSafetyApiClient();
const ok = (data) => ({ data: { status: 'success', message: 'ok', data } });
const row = {
  id: 1234,
  busNo: 'S01',
  plate: '1AB5157',
  submittedAtThai: '06:40',
  driver: { name: 'Driver A', employeeCode: 'KPN006' },
  passed: false,
  failedItems: [{ no: 3, name: 'Brake', note: 'Noisy' }, null],
  addition: null
};

describe('dailyCheckService', () => {
  beforeEach(() => mockClient.get.mockReset());

  it('lists the day of one factory', async () => {
    mockClient.get.mockResolvedValue(ok({ inspections: [row] }));
    const rows = await fetchDailyChecks({ company: 'SOLSTICE', date: '2026-12-22' });
    expect(mockClient.get).toHaveBeenCalledWith('/api/vehicle-inspection/daily-checks', {
      params: { company: 'SOLSTICE', date: '2026-12-22' }
    });
    expect(rows[0]).toMatchObject({
      id: 1234, busNo: 'S01', passed: false, addition: null
    });
    expect(rows[0].failedItems).toEqual([{ no: 3, name: 'Brake', note: 'Noisy' }]);
    expect(rows[0].items).toBeUndefined();
  });

  it('refuses a bad factory or date without calling the Backend', async () => {
    await expect(fetchDailyChecks({ company: '', date: '2026-12-22' })).rejects.toThrow();
    await expect(fetchDailyChecks({ company: 'SOLSTICE', date: '22/12/2026' })).rejects.toThrow();
    expect(mockClient.get).not.toHaveBeenCalled();
  });

  it('loads one check with every item', async () => {
    mockClient.get.mockResolvedValue(ok({ inspection: { ...row, items: [{ no: 1, name: 'Fluids', passed: true }] } }));
    const check = await fetchDailyCheck(1234);
    expect(mockClient.get).toHaveBeenCalledWith('/api/vehicle-inspection/daily-check', { params: { id: 1234 } });
    expect(check.items).toEqual([{
      no: 1, name: 'Fluids', note: null, passed: true
    }]);
  });

  it('keeps only valid factory names and reads error codes', async () => {
    mockClient.get.mockResolvedValue(ok({ companies: ['SOLSTICE', 5, '<x>'] }));
    expect(await fetchDailyCheckCompanies()).toEqual(['SOLSTICE']);
    expect(dailyCheckErrorCode({ response: { data: { data: { code: 'NOT_FOUND' } } } })).toBe('NOT_FOUND');
    expect(dailyCheckErrorCode(new Error('network'))).toBeNull();
  });
});
