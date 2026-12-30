/* global beforeEach, describe, expect, it, jest */
import createSafetyApiClient from 'src/utils/safetyApiClient';
import {
  confirmTripForDriver, cutTrip, fetchTripCompanies, fetchTrips, normalizeTrip, tripErrorCode,
  unlockTrip
} from './tripService';

jest.mock('src/utils/safetyApiClient', () => {
  const client = { get: jest.fn(), post: jest.fn() };
  return () => client;
});
jest.mock('src/config', () => ({ AUTH_CSRF_HEADER: 'X-CSRF-Token' }));

const mockClient = createSafetyApiClient();

const CSRF = 'a'.repeat(64);
const ok = (data) => ({ data: { status: 'success', message: 'ok', data } });

const row = {
  date: '2026-12-10',
  busNo: 'S05',
  roundTime: '17:00',
  direction: 'out',
  route: 'Route 1',
  passengerCount: 12,
  out: '17:00',
  arrive: '18:10',
  from: 'Factory',
  to: 'Stop 9',
  removedFromPlan: false,
  driver: { name: 'Driver A', employeeCode: 'SUB001', phone: '0800000000' },
  status: 'missed',
  scanUntil: '2026-12-10T12:10:00Z',
  confirmedAt: null,
  confirmedAtThai: null,
  confirmedBy: null,
  location: {
    status: 'away',
    distanceM: 1500,
    nearMeters: 300,
    phone: { lat: 1, lng: 2, accuracyM: 12 },
    vehicle: {
      lat: 1.01, lng: 2.01, at: '2026-12-10T11:58:00Z', speed: 3
    }
  },
  unlock: null,
  canUnlock: true,
  lineUserId: 'Uxxxx'
};

describe('tripService', () => {
  beforeEach(() => {
    mockClient.get.mockReset();
    mockClient.post.mockReset();
  });

  it('keeps only the fields the page shows', () => {
    const trip = normalizeTrip(row);
    expect(trip.lineUserId).toBeUndefined();
    expect(trip.driver).toEqual({ name: 'Driver A', employeeCode: 'SUB001' });
    // the two points of the scan for the map (2026-12-16); unknown fields dropped
    expect(trip.location).toEqual({
      status: 'away',
      distanceM: 1500,
      nearMeters: 300,
      phone: { lat: 1, lng: 2, accuracyM: 12 },
      vehicle: { lat: 1.01, lng: 2.01, at: '2026-12-10T11:58:00Z' }
    });
    expect(normalizeTrip({ ...row, location: { phone: { lat: 'x', lng: 2 }, vehicle: { lat: 95, lng: 2 } } }).location)
      .toMatchObject({ phone: null, vehicle: null });
    expect(trip.canUnlock).toBe(true);
    expect(normalizeTrip({ status: 'hacked', canUnlock: 'yes' })).toMatchObject({
      status: 'pending', canUnlock: false, direction: 'in', driver: null
    });
  });

  it('keeps OP confirmations and cuts (2026-12-14)', () => {
    const by = {
      at: '2026-12-10T11:00:00Z', by: 'OP', reason: 'มือถือพัง', extra: 'x'
    };
    const trip = normalizeTrip({
      ...row, status: 'cut', cut: by, opConfirm: by, canConfirm: true, canCut: 'yes'
    });
    expect(trip.status).toBe('cut');
    expect(trip.cut).toEqual({ at: '2026-12-10T11:00:00Z', by: 'OP', reason: 'มือถือพัง' });
    // OP's signature comes only with a confirmation (2026-12-30)
    expect(trip.opConfirm).toEqual({ ...trip.cut, signature: null });
    expect(trip.canConfirm).toBe(true);
    expect(trip.canCut).toBe(false);
    expect(normalizeTrip(row)).toMatchObject({
      cut: null, opConfirm: null, canConfirm: false, canCut: false
    });
  });

  it('keeps only the known scan warnings (2026-12-15)', () => {
    expect(normalizeTrip({ ...row, flags: ['shared_code', 'made_up', 1, 'away'] }).flags)
      .toEqual(['away', 'shared_code']);
    expect(normalizeTrip({ ...row, flags: 'away' }).flags).toEqual([]);
    expect(normalizeTrip(row).flags).toEqual([]);
  });

  it('confirms for the driver and cuts with the CSRF header, never sending who did it', async () => {
    const round = {
      company: 'SOLSTICE', date: '2026-12-10', busNo: 'S05', roundTime: '17:00', direction: 'out', reason: '  มือถือพัง  '
    };
    const signature = { image: 'data:image/png;base64,AAAA', name: ' OP A ' };
    const signatureUrl = 'https://staging.khungpattana.com/kpndriver/api/extra-file?t=x';
    mockClient.post.mockResolvedValueOnce(ok({
      opConfirm: {
        at: '2026-12-10T11:00:00Z', by: 'OP', reason: 'มือถือพัง', signature: { name: 'OP A', url: signatureUrl }
      },
      driver: null
    }));
    await expect(confirmTripForDriver({ ...round, signature }, CSRF)).resolves.toEqual({
      opConfirm: {
        at: '2026-12-10T11:00:00Z', by: 'OP', reason: 'มือถือพัง', signature: { name: 'OP A', at: null, url: signatureUrl }
      },
      driver: null
    });
    mockClient.post.mockResolvedValueOnce(ok({ cut: { at: '2026-12-10T11:00:00Z', by: 'OP', reason: 'มือถือพัง' } }));
    await expect(cutTrip(round, CSRF)).resolves.toEqual({ cut: { at: '2026-12-10T11:00:00Z', by: 'OP', reason: 'มือถือพัง' } });

    expect(mockClient.post.mock.calls.map((call) => call[0])).toEqual(['/api/trip/confirm', '/api/trip/cut']);
    const [[, confirmBody], [, cutBody]] = mockClient.post.mock.calls;
    // OP signs a confirmation with their own signature (2026-12-30), never a cut
    expect(confirmBody).toEqual({
      ...round, reason: 'มือถือพัง', signature: signature.image, signatureName: 'OP A'
    });
    expect(cutBody).toEqual({ ...round, reason: 'มือถือพัง' });
    mockClient.post.mock.calls.forEach(([, body, config]) => {
      expect(body.by).toBeUndefined();
      expect(config.headers['X-CSRF-Token']).toBe(CSRF);
    });
  });

  it('refuses to confirm for the driver without a signature (2026-12-30)', async () => {
    const round = {
      company: 'SOLSTICE', date: '2026-12-10', busNo: 'S05', roundTime: '17:00', direction: 'out', reason: 'x'
    };
    await expect(confirmTripForDriver(round, CSRF)).rejects.toThrow('signature');
    await expect(confirmTripForDriver({ ...round, signature: { image: 'data:x', name: ' ' } }, CSRF))
      .rejects.toThrow('signature');
    expect(mockClient.post).not.toHaveBeenCalled();
  });

  it('refuses to confirm or cut without a reason or a valid CSRF token', async () => {
    await expect(confirmTripForDriver({ reason: '   ' }, CSRF)).rejects.toThrow('required');
    await expect(cutTrip({ reason: '' }, CSRF)).rejects.toThrow('required');
    await expect(cutTrip({ reason: 'ก'.repeat(256) }, CSRF)).rejects.toThrow('too long');
    await expect(cutTrip({ reason: 'x' }, 'short')).rejects.toThrow();
    expect(mockClient.post).not.toHaveBeenCalled();
  });

  it('reads the factory list and drops invalid names', async () => {
    mockClient.get.mockResolvedValue(ok({ companies: ['OTHER', 'SOLSTICE', '<script>', 5] }));
    await expect(fetchTripCompanies()).resolves.toEqual(['OTHER', 'SOLSTICE']);
    expect(mockClient.get).toHaveBeenCalledWith('/api/trip/companies', { withCredentials: true });
  });

  it('reads one factory day', async () => {
    mockClient.get.mockResolvedValue(ok({
      company: 'SOLSTICE', date: '2026-12-10', today: '2026-12-11', trips: [row]
    }));
    const result = await fetchTrips({ company: 'SOLSTICE', date: '2026-12-10' });
    expect(mockClient.get).toHaveBeenCalledWith('/api/trip/read', {
      withCredentials: true, params: { company: 'SOLSTICE', date: '2026-12-10', by: 'shift' }
    });
    expect(result.today).toBe('2026-12-11');
    expect(result.by).toBe('shift');
    expect(result.trips).toHaveLength(1);
  });

  it('asks for calendar days or shift days and keeps each round\'s shift day (2026-12-18)', async () => {
    mockClient.get.mockResolvedValue(ok({
      company: 'SOLSTICE',
      date: '2026-12-10',
      by: 'date',
      trips: [{ ...row, shiftDate: '2026-12-09' }, { ...row, shiftDate: 'x' }]
    }));
    const result = await fetchTrips({ company: 'SOLSTICE', date: '2026-12-10', by: 'date' });
    expect(mockClient.get.mock.calls[0][1].params.by).toBe('date');
    expect(result.by).toBe('date');
    expect(result.trips.map((trip) => trip.shiftDate)).toEqual(['2026-12-09', null]);
    await fetchTrips({ company: 'SOLSTICE', date: '2026-12-10', by: 'nonsense' });
    expect(mockClient.get.mock.calls[1][1].params.by).toBe('shift');
  });

  it('refuses a bad factory or date before calling the API', async () => {
    await expect(fetchTrips({ company: '', date: '2026-12-10' })).rejects.toThrow();
    await expect(fetchTrips({ company: 'SOLSTICE', date: '10/12/2026' })).rejects.toThrow();
    expect(mockClient.get).not.toHaveBeenCalled();
  });

  it('rejects an invalid envelope', async () => {
    mockClient.get.mockResolvedValue({ data: { status: 'error' } });
    await expect(fetchTripCompanies()).rejects.toThrow('invalid');
  });

  it('unlocks with the CSRF header and never sends who unlocked', async () => {
    mockClient.post.mockResolvedValue(ok({
      duplicate: false, until: '2026-12-12T02:00:00Z', driver: { name: 'Driver A', employeeCode: 'SUB001' }
    }));
    const result = await unlockTrip({
      company: 'SOLSTICE', date: '2026-12-10', busNo: 'S05', roundTime: '17:00', direction: 'out', reason: '  ลืมสแกน  '
    }, CSRF);
    const [url, body, config] = mockClient.post.mock.calls[0];
    expect(url).toBe('/api/trip/unlock');
    expect(body).toEqual({
      company: 'SOLSTICE', date: '2026-12-10', busNo: 'S05', roundTime: '17:00', direction: 'out', reason: 'ลืมสแกน'
    });
    expect(body.by).toBeUndefined();
    expect(config.headers['X-CSRF-Token']).toBe(CSRF);
    expect(result).toEqual({
      duplicate: false, until: '2026-12-12T02:00:00Z', driver: { name: 'Driver A', employeeCode: 'SUB001' }
    });
  });

  it('sends an empty reason as null', async () => {
    mockClient.post.mockResolvedValue(ok({ duplicate: true }));
    await unlockTrip({
      company: 'SOLSTICE', date: '2026-12-10', busNo: 'S05', roundTime: '17:00', direction: 'out', reason: '   '
    }, CSRF);
    expect(mockClient.post.mock.calls[0][1].reason).toBeNull();
  });

  it('refuses to unlock without a valid CSRF token or with a long reason', async () => {
    await expect(unlockTrip({ reason: '' }, null)).rejects.toThrow();
    await expect(unlockTrip({ reason: '' }, 'short')).rejects.toThrow();
    await expect(unlockTrip({ reason: 'ก'.repeat(256) }, CSRF)).rejects.toThrow('too long');
    expect(mockClient.post).not.toHaveBeenCalled();
  });

  it('reads the Backend error code', () => {
    expect(tripErrorCode({ response: { data: { data: { code: 'TRIP_TOO_OLD' } } } })).toBe('TRIP_TOO_OLD');
    expect(tripErrorCode(new Error('network'))).toBeNull();
    expect(tripErrorCode(null)).toBeNull();
  });
});
