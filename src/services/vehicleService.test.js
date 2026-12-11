/* global afterEach, beforeEach, describe, expect, it, jest */
import {
  exportVehicles,
  fetchVehicleFilters,
  fetchVehicles,
  normalizeVehicle,
  VEHICLE_EXPORT_COLUMNS
} from './vehicleService';

jest.mock('src/utils/safetyApiClient', () => ({
  __esModule: true,
  default: () => ({
    get: (...args) => global.vehicleMockGet(...args),
    post: (...args) => global.vehicleMockPost(...args)
  })
}));

describe('Vehicle Information API client', () => {
  beforeEach(() => {
    global.vehicleMockGet = jest.fn();
    global.vehicleMockPost = jest.fn();
  });

  afterEach(() => {
    delete global.vehicleMockGet;
    delete global.vehicleMockPost;
  });

  it('loads API-owned customer and GPS filter values without inventing options', async () => {
    global.vehicleMockGet.mockResolvedValue({
      data: {
        status: 'success',
        success: true,
        data: {
          customer: { options: [{ value: 'C001', label: 'Customer Short' }] },
          gps: { options: [{ value: '__MISSING__', label: null, missing: true }] },
          tax_status: { options: [{ value: 'EXPIRED', label: 'Expired' }] }
        }
      }
    });

    await expect(fetchVehicleFilters()).resolves.toEqual({
      customer: [{ value: 'C001', label: 'Customer Short', missing: false }],
      gps: [{ value: '__MISSING__', label: null, missing: true }],
      taxStatus: [{ value: 'EXPIRED', label: 'Expired', missing: false }]
    });
    expect(global.vehicleMockGet).toHaveBeenCalledWith('/api/vehicle/filters');
  });

  it('sends only supported read filters and server pagination', async () => {
    global.vehicleMockGet.mockResolvedValue({
      data: {
        status: 'success',
        success: true,
        data: [{
          ID: 17,
          VH_CODE: 'VH-17',
          VH_REGIS_PLATE: 'AB 123',
          VH_REGIS_PROVINCE: 'Province',
          VH_GPS: null,
          CUSTOMER_SHORT_NAME: null,
          ACT_EXP_DATE: 'must-not-be-invented',
          M_CUSTOMER: 'must-not-be-displayed',
          DOCUMENTS: { registration: true }
        }],
        pagination: {
          total: 1, page: 2, limit: 25, totalPages: 1
        }
      }
    });

    const result = await fetchVehicles({
      keyword: 'VH-17', customer: 'C001', gps: '__MISSING__', page: 2, limit: 25
    });

    expect(global.vehicleMockGet).toHaveBeenCalledWith('/api/vehicle/read', {
      params: {
        keyword: 'VH-17', customer: 'C001', gps: '__MISSING__', page: 2, limit: 25
      }
    });
    expect(result.vehicles[0]).toEqual({
      ID: 17,
      VH_CODE: 'VH-17',
      VH_TYPE: null,
      VH_REGIS_PLATE: 'AB 123',
      VH_REGIS_PROVINCE: 'Province',
      VH_GPS: null,
      CUSTOMER_SHORT_NAME: null,
      OWNER_NAME: null,
      DRIVER_NAME: null,
      UDATE: null,
      TAX_EXP_DATE: null
    });
  });

  it('rejects invalid vehicle identifiers and malformed API envelopes', async () => {
    expect(() => normalizeVehicle({ ID: 0 })).toThrow('invalid record');
    global.vehicleMockGet.mockResolvedValue({ data: { status: 'error', success: false } });
    await expect(fetchVehicles()).rejects.toThrow();
  });

  it('posts the approved eight-column export contract with CSRF and session credentials', async () => {
    global.vehicleMockPost.mockResolvedValue({ data: new Blob(['csv']) });
    const filters = { keyword: 'VAN', customer: 'C001', gps: 'GPS-X' };

    await exportVehicles({
      scope: 'FILTERED',
      columns: VEHICLE_EXPORT_COLUMNS,
      filters,
      csrfToken: 'a'.repeat(64)
    });

    expect(global.vehicleMockPost).toHaveBeenCalledWith('/api/vehicle/export', {
      scope: 'FILTERED',
      columns: VEHICLE_EXPORT_COLUMNS,
      filters: {
        keyword: 'VAN', customer: 'C001', gps: 'GPS-X', tax_status: 'ALL', owner: 'ALL'
      }
    }, expect.objectContaining({
      withCredentials: true,
      responseType: 'blob',
      headers: expect.objectContaining({ 'X-CSRF-Token': 'a'.repeat(64) })
    }));
  });

  it('rejects export IDs that are not selected, loaded positive integers', async () => {
    await expect(exportVehicles({
      scope: 'SELECTED',
      ids: [0],
      columns: VEHICLE_EXPORT_COLUMNS,
      filters: {},
      csrfToken: 'a'.repeat(64)
    })).rejects.toThrow('loaded vehicle');
    expect(global.vehicleMockPost).not.toHaveBeenCalled();
  });

  it('rejects missing CSRF and any non-approved export columns', async () => {
    await expect(exportVehicles({
      scope: 'ALL', columns: ['DOCUMENTS'], filters: {}, csrfToken: 'bad'
    })).rejects.toThrow('verified account session');
    await expect(exportVehicles({
      scope: 'ALL', columns: ['DOCUMENTS'], filters: {}, csrfToken: 'a'.repeat(64)
    })).rejects.toThrow('approved vehicle export column');
    expect(VEHICLE_EXPORT_COLUMNS).toHaveLength(8);
    expect(global.vehicleMockPost).not.toHaveBeenCalled();
  });
});
