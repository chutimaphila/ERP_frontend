/* global afterEach, beforeEach, describe, expect, it, jest */
import {
  createVehicle,
  deleteVehicle,
  exportVehicles,
  fetchVehicleFilters,
  fetchVehicleTypes,
  fetchVehicleDetail,
  fetchVehicles,
  updateVehicle,
  normalizeVehicle,
  VEHICLE_EXPORT_COLUMNS
} from './vehicleService';

jest.mock('src/utils/safetyApiClient', () => ({
  __esModule: true,
  default: () => ({
    get: (...args) => global.vehicleMockGet(...args),
    post: (...args) => global.vehicleMockPost(...args),
    put: (...args) => global.vehicleMockPut(...args),
    delete: (...args) => global.vehicleMockDelete(...args)
  })
}));

describe('Vehicle Information API client', () => {
  beforeEach(() => {
    global.vehicleMockGet = jest.fn();
    global.vehicleMockPost = jest.fn();
    global.vehicleMockPut = jest.fn();
    global.vehicleMockDelete = jest.fn();
  });

  afterEach(() => {
    delete global.vehicleMockGet;
    delete global.vehicleMockPost;
    delete global.vehicleMockPut;
    delete global.vehicleMockDelete;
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

  it('derives vehicle type options from every page of actual vehicle records', async () => {
    global.vehicleMockGet
      .mockResolvedValueOnce({
        data: {
          status: 'success', data: [{ ID: 1, VH_TYPE: 'BUS' }],
          pagination: { total: 2, page: 1, limit: 1000, totalPages: 2 }
        }
      })
      .mockResolvedValueOnce({
        data: {
          status: 'success', data: [{ ID: 2, VH_TYPE: 'TRUCK' }],
          pagination: { total: 2, page: 2, limit: 1000, totalPages: 2 }
        }
      });
    await expect(fetchVehicleTypes()).resolves.toEqual(['BUS', 'TRUCK']);
    expect(global.vehicleMockGet).toHaveBeenCalledTimes(2);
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
          TAX_EXP_DATE: '2027-01-01',
          ACT_EXP_DATE: '2027-03-26',
          INRC_EXP_DATE: '2027-09-25',
          VH_GPS: null,
          CUSTOMER_SHORT_NAME: null,
          M_CUSTOMER: 'must-not-be-displayed',
          DOCUMENTS: { registration: true }
        }],
        pagination: {
          total: 1, page: 2, limit: 25, totalPages: 1
        }
      }
    });

    const result = await fetchVehicles({
      keyword: 'VH-17', customer: 'C001', gps: '__MISSING__', taxStatus: 'EXPIRED', page: 2, limit: 25
    });

    expect(global.vehicleMockGet).toHaveBeenCalledWith('/api/vehicle/read', {
      params: {
        keyword: 'VH-17', customer: 'C001', gps: '__MISSING__', tax_status: 'EXPIRED', page: 2, limit: 25
      }
    });
    expect(result.vehicles[0]).toEqual({
      ID: 17,
      VH_CODE: 'VH-17',
      VH_TYPE: null,
      VH_REGIS_PLATE: 'AB 123',
      VH_REGIS_PROVINCE: 'Province',
      ACT_EXP_DATE: '2027-03-26',
      INRC_EXP_DATE: '2027-09-25',
      VH_GPS: null,
      CUSTOMER_SHORT_NAME: null,
      OWNER_NAME: null,
      DRIVER_NAME: null,
      UDATE: null,
      TAX_EXP_DATE: '2027-01-01',
      DOCUMENTS: {
        registration: true, insurance: false, act: false, tax: false
      }
    });
  });

  it('rejects invalid vehicle identifiers and malformed API envelopes', async () => {
    expect(() => normalizeVehicle({ ID: 0 })).toThrow('invalid record');
    global.vehicleMockGet.mockResolvedValue({ data: { status: 'error', success: false } });
    await expect(fetchVehicles()).rejects.toThrow();
  });

  it('loads a validated detail record by ID', async () => {
    global.vehicleMockGet.mockResolvedValue({
      data: {
        status: 'success',
        message: 'Vehicle retrieved successfully.',
        data: {
          ID: 17,
          VH_CODE: 'VH-17',
          DRIVER_CODE: null,
          OWNER_TEL: 'synthetic-phone',
          OWNER_ADDRESS: '123/45 Moo 6',
          OWNER_DISTRICTS: 'Nong Kham',
          OWNER_AMPHURES: 'Si Racha',
          OWNER_PROVINCES: 'Chonburi',
          OWNER_ZIPCODE: '20230',
          DOCUMENTS: {
            registration: true, insurance: false, act: true, tax: true
          }
        }
      }
    });
    await expect(fetchVehicleDetail(17)).resolves.toEqual({
      ID: 17,
      VH_CODE: 'VH-17',
      VH_TYPE: null,
      VH_REGIS_PLATE: null,
      VH_REGIS_PROVINCE: null,
      VH_REGIS_DATE: null,
      VH_GPS: null,
      VH_CHECKUP_DATE: null,
      VH_MIDYEAR_CHECKUP_DATE: null,
      INRC_NAME: null,
      INRC_POLICY_NO: null,
      INRC_EXP_DATE: null,
      ACT_NAME: null,
      ACT_POLICY_NO: null,
      ACT_EXP_DATE: null,
      TAX_NUMBER: null,
      TAX_PAY_DATE: null,
      TAX_EXP_DATE: null,
      TAX_REF_NO: null,
      DRIVER_CODE: null,
      DRIVER_CODE_OLD: null,
      DRIVER_NAME: null,
      OWNER_NAME: null,
      OWNER_ADDRESS: '123/45 Moo 6',
      OWNER_DISTRICTS: 'Nong Kham',
      OWNER_AMPHURES: 'Si Racha',
      OWNER_PROVINCES: 'Chonburi',
      OWNER_ZIPCODE: '20230',
      OWNER_TEL: 'synthetic-phone',
      CUSTOMER_SHORT_NAME: null,
      CUSTOMER_FULL_NAME: null,
      M_CUSTOMER: null,
      UDATE: null,
      DOCUMENTS: {
        registration: true,
        checkup: false,
        insurance: false,
        act: true,
        tax: true
      }
    });
    expect(global.vehicleMockGet).toHaveBeenCalledWith('/api/vehicle/get', { params: { id: 17 } });
  });

  it('updates only allowlisted fields with a verified CSRF token and session credentials', async () => {
    global.vehicleMockPut.mockResolvedValue({
      data: { status: 'success', success: true, data: { id: 17 } }
    });
    await updateVehicle({ id: 17, fields: { ACT_EXP_DATE: '2027-03-26' }, csrfToken: 'a'.repeat(64) });
    expect(global.vehicleMockPut).toHaveBeenCalledWith('/api/vehicle/update', {
      id: 17, fields: { ACT_EXP_DATE: '2027-03-26' }
    }, expect.objectContaining({
      withCredentials: true,
      headers: expect.objectContaining({ 'X-CSRF-Token': 'a'.repeat(64) })
    }));
    await expect(updateVehicle({ id: 17, fields: { ID: 2 }, csrfToken: 'a'.repeat(64) })).rejects.toThrow('invalid');
    await expect(updateVehicle({ id: 17, fields: { ACT_EXP_DATE: '2027-03-26' }, csrfToken: 'invalid' })).rejects.toThrow('verified account session');
  });

  it('deletes one vehicle by id with JSON body, CSRF token and session credentials', async () => {
    global.vehicleMockDelete.mockResolvedValue({
      data: { status: 'success', success: true, data: { id: 17 } }
    });
    await expect(deleteVehicle({ id: '17', csrfToken: 'a'.repeat(64) })).resolves.toBe(17);
    expect(global.vehicleMockDelete).toHaveBeenCalledWith('/api/vehicle/delete', expect.objectContaining({
      data: { id: 17 },
      withCredentials: true,
      headers: expect.objectContaining({ 'Content-Type': 'application/json', 'X-CSRF-Token': 'a'.repeat(64) })
    }));
    await expect(deleteVehicle({ id: 0, csrfToken: 'a'.repeat(64) })).rejects.toThrow('Invalid vehicle');
    await expect(deleteVehicle({ id: 17, csrfToken: 'invalid' })).rejects.toThrow('verified account session');
    global.vehicleMockDelete.mockResolvedValue({ data: { status: 'success', data: { id: 99 } } });
    await expect(deleteVehicle({ id: 17, csrfToken: 'a'.repeat(64) })).rejects.toThrow('invalid response');
  });

  it('sends document bytes and an ordered manifest with the vehicle create request', async () => {
    const fields = { VH_CODE: 'V2', VH_TYPE: 'Bus', VH_REGIS_PLATE: 'T1', VH_REGIS_PROVINCE: 'Test' };
    const file = new File(['%PDF-1.4'], 'test.pdf', { type: 'application/pdf' });
    global.vehicleMockPost.mockResolvedValue({ data: { status: 'success', data: { id: 41 } } });
    await createVehicle({ fields, files: { tax: file }, csrfToken: 'a'.repeat(64) });
    const [url, body, config] = global.vehicleMockPost.mock.calls[0];
    expect(url).toBe('/api/vehicle/create');
    expect(JSON.parse(body.get('fields'))).toEqual(fields);
    expect(JSON.parse(body.get('documents'))).toEqual(['tax']);
    expect(body.get('tax')).toBe(file);
    expect(config.withCredentials).toBe(true);
  });

  it('creates a vehicle with required fields and the verified session token', async () => {
    global.vehicleMockPost.mockResolvedValue({
      data: { status: 'success', success: true, data: { id: 41 } }
    });
    const fields = {
      VH_CODE: 'SYN-41', VH_TYPE: 'BUS', VH_REGIS_PLATE: 'AB-41',
      VH_REGIS_PROVINCE: 'Chonburi'
    };
    await expect(createVehicle({ fields, csrfToken: 'a'.repeat(64) })).resolves.toBe(41);
    expect(global.vehicleMockPost).toHaveBeenCalledWith(
      '/api/vehicle/create', { fields }, expect.objectContaining({
        withCredentials: true,
        headers: expect.objectContaining({ 'X-CSRF-Token': 'a'.repeat(64) })
      })
    );
    await expect(createVehicle({ fields: { ...fields, ID: 1 }, csrfToken: 'a'.repeat(64) }))
      .rejects.toThrow('invalid');
  });

  it('posts the approved twelve-column export contract with CSRF and session credentials', async () => {
    global.vehicleMockPost.mockResolvedValue({ data: new Blob(['csv']) });
    const filters = {
      keyword: 'VAN', customer: 'C001', gps: 'GPS-X', taxStatus: 'EXPIRED'
    };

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
        keyword: 'VAN', customer: 'C001', gps: 'GPS-X', tax_status: 'EXPIRED', owner: 'ALL'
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
    expect(VEHICLE_EXPORT_COLUMNS).toHaveLength(12);
    expect(global.vehicleMockPost).not.toHaveBeenCalled();
  });
});
