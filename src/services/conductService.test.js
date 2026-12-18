/* global beforeEach, describe, expect, it, jest */
import createSafetyApiClient from 'src/utils/safetyApiClient';
import {
  cancelConduct, conductErrorCode, conductErrorMessage, fetchConductDrivers, fetchConductFactories,
  fetchConductHistory, newRequestId, recordConduct
} from './conductService';

jest.mock('src/utils/safetyApiClient', () => {
  const client = { get: jest.fn(), post: jest.fn() };
  return () => client;
});
jest.mock('src/config', () => ({ AUTH_CSRF_HEADER: 'X-CSRF-Token' }));

const mockClient = createSafetyApiClient();
const CSRF = 'a'.repeat(64);
const ok = (data) => ({ data: { status: 'success', message: 'ok', data } });

describe('conductService', () => {
  beforeEach(() => {
    mockClient.get.mockReset();
    mockClient.post.mockReset();
  });

  it('reads the factories and the suggested cases, dropping bad rows', async () => {
    mockClient.get.mockResolvedValue(ok({
      today: '2026-12-18',
      factories: [{ company: 'SOLSTICE', drivers: 14 }, { company: '<x>', drivers: 1 }, null],
      cases: [
        {
          key: 'speeding', label: 'ขับเร็ว', kind: 'deduct', min: 5, max: 7
        },
        {
          key: 'bad', label: 'x', min: 9, max: 2
        }
      ]
    }));
    const result = await fetchConductFactories();
    expect(mockClient.get).toHaveBeenCalledWith('/api/conduct/factories', { withCredentials: true });
    expect(result.today).toBe('2026-12-18');
    expect(result.factories).toEqual([{ company: 'SOLSTICE', drivers: 14 }]);
    expect(result.cases).toEqual([{
      key: 'speeding', label: 'ขับเร็ว', kind: 'deduct', min: 5, max: 7
    }]);
  });

  it('reads a factory\'s drivers with full points when the answer has none', async () => {
    mockClient.get.mockResolvedValue(ok({
      drivers: [
        {
          employeeCode: 'SUB902', name: 'วิชัย', points: 45, deducted: 2, added: 1, lastDate: '2026-12-16', phone: '0800000000'
        },
        { employeeCode: 'KPN030', name: 'มานพ', points: 'x' },
        { employeeCode: 'bad code' }
      ]
    }));
    const list = await fetchConductDrivers('SOLSTICE');
    expect(mockClient.get).toHaveBeenCalledWith('/api/conduct/drivers', { withCredentials: true, params: { company: 'SOLSTICE' } });
    expect(list).toEqual([
      {
        employeeCode: 'SUB902', name: 'วิชัย', points: 45, deducted: 2, added: 1, lastDate: '2026-12-16'
      },
      {
        employeeCode: 'KPN030', name: 'มานพ', points: 50, deducted: 0, added: 0, lastDate: null
      }
    ]);
    await expect(fetchConductDrivers('')).rejects.toThrow('Please choose a factory.');
  });

  it('reads one driver\'s history', async () => {
    mockClient.get.mockResolvedValue(ok({
      employeeCode: 'SUB902',
      name: 'วิชัย',
      points: 45,
      entries: [{
        ref: 'erp-1', kind: 'deduct', points: 5, reason: 'ขับเร็ว', date: '2026-12-10', givenBy: 'OP A', createdAt: '2026-12-10T02:12:00Z'
      }, { ref: 'erp-2' }]
    }));
    const history = await fetchConductHistory('SUB902');
    expect(history.points).toBe(45);
    expect(history.entries).toHaveLength(1);
    expect(history.entries[0]).toMatchObject({ ref: 'erp-1', givenBy: 'OP A', kind: 'deduct' });
  });

  it('records with the CSRF header and the request id, never who recorded it', async () => {
    mockClient.post.mockResolvedValue(ok({ duplicate: false, points: 39, entry: { ref: 'erp-x', points: 6 } }));
    const requestId = 'f'.repeat(32);
    const result = await recordConduct({
      employeeCode: 'SUB902', kind: 'deduct', points: 6, reason: '  ขับเร็ว · GPS 108  ', date: '2026-12-18', requestId
    }, CSRF);
    expect(mockClient.post).toHaveBeenCalledWith('/api/conduct/record', {
      employeeCode: 'SUB902', kind: 'deduct', points: 6, reason: 'ขับเร็ว · GPS 108', date: '2026-12-18', requestId
    }, { withCredentials: true, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF } });
    expect(result.points).toBe(39);

    await expect(recordConduct({ employeeCode: 'SUB902', points: 6, reason: 'x' }, 'bad')).rejects.toThrow('verified account session');
    await expect(recordConduct({ employeeCode: 'SUB902', points: 6, reason: ' ' }, CSRF)).rejects.toThrow('Reason is required.');
    await expect(recordConduct({ employeeCode: 'SUB902', points: 51, reason: 'x' }, CSRF)).rejects.toThrow('Points must be 1-50.');
    expect(mockClient.post).toHaveBeenCalledTimes(1);
  });

  it('cancels an entry by ref', async () => {
    mockClient.post.mockResolvedValue(ok({ points: 50 }));
    expect(await cancelConduct({ employeeCode: 'SUB902', ref: 'erp-1' }, CSRF)).toEqual({ points: 50 });
    expect(mockClient.post).toHaveBeenCalledWith('/api/conduct/cancel', { employeeCode: 'SUB902', ref: 'erp-1' }, expect.anything());
    await expect(cancelConduct({ employeeCode: 'SUB902', ref: 'a/b' }, CSRF)).rejects.toThrow('Invalid entry.');
  });

  it('makes 32-hex request ids and maps error codes', () => {
    expect(newRequestId()).toMatch(/^[a-f0-9]{32}$/);
    expect(newRequestId()).not.toBe(newRequestId());
    const error = { response: { data: { data: { code: 'CONDUCT_ENTRY_NOT_FOUND' } } } };
    expect(conductErrorCode(error)).toBe('CONDUCT_ENTRY_NOT_FOUND');
    expect(conductErrorMessage('CONDUCT_ENTRY_NOT_FOUND')).toContain('ไม่พบรายการนี้');
    expect(conductErrorMessage(null)).toBe('เกิดข้อผิดพลาด ลองใหม่อีกครั้ง');
  });
});
