/* global beforeEach, describe, expect, it, jest */
import createSafetyApiClient from 'src/utils/safetyApiClient';
import {
  ROUNDS_PER_REQUEST, confirmTripsForDriver, fetchTripBilling
} from './tripBillingService';

jest.mock('src/utils/safetyApiClient', () => {
  const client = { get: jest.fn(), post: jest.fn() };
  return () => client;
});
jest.mock('src/config', () => ({ AUTH_CSRF_HEADER: 'X-CSRF-Token' }));

const mockClient = createSafetyApiClient();
const CSRF = 'a'.repeat(64);
const ok = (data) => ({ data: { status: 'success', message: 'ok', data } });
const cycle = {
  start: '2026-11-26', end: '2026-12-25', until: '2026-12-28', state: 'open', editable: true
};
const trip = {
  date: '2026-12-01', shiftDate: '2026-12-01', busNo: 'UV01', roundTime: '08:00', direction: 'in', route: 'ระยอง', status: 'missed', by: null
};
const answer = {
  company: 'UNIVANCE',
  source: 'factory',
  available: true,
  cycles: [cycle, { start: 'x' }],
  cycle,
  drivers: [{
    name: 'Driver A',
    employeeCode: 'KPN001',
    busNos: ['UV01'],
    received: 1,
    counted: 0,
    unconfirmed: 1,
    state: 'waiting',
    confirmed: null,
    appCount: null,
    confirmsAt: null,
    phone: '0800000000',
    trips: [trip, { ...trip, status: 'strange' }]
  }, null],
  extra: { received: 2, counted: 1 }
};

const signature = { image: 'data:image/png;base64,AAAA', name: 'OP A' };

describe('tripBillingService', () => {
  beforeEach(() => {
    mockClient.get.mockReset();
    mockClient.post.mockReset();
  });

  it('reads a cycle and keeps only the fields the page shows', async () => {
    mockClient.get.mockResolvedValue(ok(answer));
    const page = await fetchTripBilling({ company: 'UNIVANCE' });
    expect(mockClient.get).toHaveBeenCalledWith('/api/trip/billing', { withCredentials: true, params: { company: 'UNIVANCE' } });
    expect(page.cycles).toEqual([cycle]);
    expect(page.drivers.length).toBe(1);
    expect(page.drivers[0].phone).toBeUndefined();
    expect(page.drivers[0].trips).toEqual([trip]);
    expect(page.extra).toEqual({ received: 2, counted: 1 });

    // the driver's finger signature on the cycle (2026-12-30): only a KPN DRIVER https link
    const url = 'https://staging.khungpattana.com/kpndriver/api/extra-file?t=x';
    const signed = (value) => ({ ...answer.drivers[0], state: 'confirmed', confirmed: { count: 1, at: 'x', signature: value } });
    mockClient.get.mockResolvedValueOnce(ok({ ...answer, drivers: [signed({ name: 'A', url }), signed({ url: 'http://staging.khungpattana.com/x' })] }));
    const signedPage = await fetchTripBilling({ company: 'UNIVANCE' });
    expect(signedPage.drivers[0].confirmed).toEqual({ count: 1, at: 'x', signature: { name: 'A', at: null, url } });
    expect(signedPage.drivers[1].confirmed.signature).toBeNull();
    mockClient.get.mockResolvedValue(ok(answer));

    await fetchTripBilling({ company: 'UNIVANCE', start: '2026-11-26' });
    expect(mockClient.get.mock.calls[2][1].params).toEqual({ company: 'UNIVANCE', start: '2026-11-26' });
  });

  it('refuses a bad factory and an invalid answer', async () => {
    await expect(fetchTripBilling({ company: '' })).rejects.toThrow('factory');
    mockClient.get.mockResolvedValue(ok({ ...answer, cycle: null }));
    await expect(fetchTripBilling({ company: 'UNIVANCE' })).rejects.toThrow('invalid');
  });

  it('confirms in parts, one after the other, and adds up the answers', async () => {
    const rounds = Array.from({ length: ROUNDS_PER_REQUEST + 1 }, () => trip);
    mockClient.post
      .mockResolvedValueOnce(ok({ confirmed: ROUNDS_PER_REQUEST, failed: [] }))
      .mockResolvedValueOnce(ok({ confirmed: 0, failed: [{ busNo: 'UV01', code: 'TRIP_CUT' }] }));
    const result = await confirmTripsForDriver({
      company: 'UNIVANCE', reason: ' x ', rounds, signature
    }, CSRF);
    expect(result).toEqual({ confirmed: ROUNDS_PER_REQUEST, failed: [{ busNo: 'UV01', code: 'TRIP_CUT' }] });
    expect(mockClient.post).toHaveBeenCalledTimes(2);
    const [path, body, options] = mockClient.post.mock.calls[1];
    expect(path).toBe('/api/trip/confirm-many');
    expect(body).toEqual({
      company: 'UNIVANCE',
      reason: 'x',
      signature: signature.image,
      signatureName: 'OP A',
      rounds: [{
        date: '2026-12-01', busNo: 'UV01', roundTime: '08:00', direction: 'in'
      }]
    });
    expect(options.headers['X-CSRF-Token']).toBe(CSRF);
  });

  it('says how many were confirmed before a failure', async () => {
    const rounds = Array.from({ length: ROUNDS_PER_REQUEST + 1 }, () => trip);
    mockClient.post
      .mockResolvedValueOnce(ok({ confirmed: 49, failed: [] }))
      .mockRejectedValueOnce(new Error('down'));
    await expect(confirmTripsForDriver({
      company: 'UNIVANCE', reason: 'x', rounds, signature
    }, CSRF))
      .rejects.toMatchObject({ confirmed: 49 });
  });

  it('needs a session, a reason and a round', async () => {
    const request = {
      company: 'UNIVANCE', reason: 'x', rounds: [trip], signature
    };
    await expect(confirmTripsForDriver(request, null)).rejects.toThrow('session');
    await expect(confirmTripsForDriver({ ...request, reason: '  ' }, CSRF)).rejects.toThrow('Reason');
    await expect(confirmTripsForDriver({ ...request, rounds: [] }, CSRF)).rejects.toThrow('round');
    await expect(confirmTripsForDriver({ ...request, signature: null }, CSRF)).rejects.toThrow('signature');
    expect(mockClient.post).not.toHaveBeenCalled();
  });
});
