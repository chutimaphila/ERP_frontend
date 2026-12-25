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
          key: 'speeding', label: 'ขับเร็ว', kind: 'deduct', min: 10, max: 14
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
      key: 'speeding', label: 'ขับเร็ว', kind: 'deduct', min: 10, max: 14
    }]);
  });

  it('reads a factory\'s drivers', async () => {
    mockClient.get.mockResolvedValue(ok({
      drivers: [
        {
          employeeCode: 'SUB902', name: 'วิชัย', score: 91, deducted: 2, added: 1, lastDate: '2026-12-16', phone: '0800000000'
        },
        { employeeCode: 'KPN030', name: 'มานพ', score: 100 },
        { employeeCode: 'bad code' }
      ]
    }));
    const list = await fetchConductDrivers('SOLSTICE');
    expect(mockClient.get).toHaveBeenCalledWith('/api/conduct/drivers', { withCredentials: true, params: { company: 'SOLSTICE' } });
    expect(list).toEqual([
      {
        employeeCode: 'SUB902', name: 'วิชัย', score: 91, deducted: 2, added: 1, lastDate: '2026-12-16'
      },
      {
        employeeCode: 'KPN030', name: 'มานพ', score: 100, deducted: 0, added: 0, lastDate: null
      }
    ]);
    await expect(fetchConductDrivers('')).rejects.toThrow('Please choose a factory.');
  });

  it('never shows a missing or wrong score as a full one', async () => {
    // e.g. the Backend from before 2026-12-25 answers points (full 50), not a score
    mockClient.get.mockResolvedValue(ok({ drivers: [{ employeeCode: 'KPN030', name: 'มานพ', points: 45 }] }));
    await expect(fetchConductDrivers('SOLSTICE')).rejects.toThrow('invalid score');
    mockClient.get.mockResolvedValue(ok({ drivers: [{ employeeCode: 'KPN030', name: 'มานพ', score: 101 }] }));
    await expect(fetchConductDrivers('SOLSTICE')).rejects.toThrow('invalid score');
  });

  it('reads one driver\'s history', async () => {
    mockClient.get.mockResolvedValue(ok({
      employeeCode: 'SUB902',
      name: 'วิชัย',
      score: 91,
      entries: [{
        ref: 'erp-1', kind: 'deduct', score: 9, reason: 'ขับเร็ว', date: '2026-12-10', givenBy: 'OP A', createdAt: '2026-12-10T02:12:00Z'
      }, { ref: 'erp-2' }]
    }));
    const history = await fetchConductHistory('SUB902');
    expect(history.score).toBe(91);
    expect(history.entries).toHaveLength(1);
    expect(history.entries[0]).toMatchObject({
      ref: 'erp-1', givenBy: 'OP A', kind: 'deduct', score: 9
    });
  });

  it('records with the CSRF header and the request id, never who recorded it', async () => {
    mockClient.post.mockResolvedValue(ok({ duplicate: false, score: 79, entry: { ref: 'erp-x', score: 12 } }));
    const requestId = 'f'.repeat(32);
    const result = await recordConduct({
      employeeCode: 'SUB902', kind: 'deduct', score: 12, reason: '  ขับเร็ว · GPS 108  ', date: '2026-12-18', requestId
    }, CSRF);
    expect(mockClient.post).toHaveBeenCalledWith('/api/conduct/record', {
      employeeCode: 'SUB902', kind: 'deduct', score: 12, reason: 'ขับเร็ว · GPS 108', date: '2026-12-18', requestId
    }, { withCredentials: true, headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': CSRF } });
    expect(result.score).toBe(79);

    await expect(recordConduct({ employeeCode: 'SUB902', score: 12, reason: 'x' }, 'bad')).rejects.toThrow('verified account session');
    await expect(recordConduct({ employeeCode: 'SUB902', score: 12, reason: ' ' }, CSRF)).rejects.toThrow('Reason is required.');
    await expect(recordConduct({ employeeCode: 'SUB902', score: 101, reason: 'x' }, CSRF)).rejects.toThrow('Score must be 1-100.');
    expect(mockClient.post).toHaveBeenCalledTimes(1);
  });

  it('cancels an entry by ref', async () => {
    mockClient.post.mockResolvedValue(ok({ score: 100 }));
    expect(await cancelConduct({ employeeCode: 'SUB902', ref: 'erp-1' }, CSRF)).toEqual({ score: 100 });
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
