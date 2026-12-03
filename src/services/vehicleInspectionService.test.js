/* global beforeEach, describe, expect, it, jest */
import axios from 'axios';
import createSafetyApiClient from 'src/utils/safetyApiClient';
import { getVehicleByPlate, searchVehicles } from './vehicleInspectionService';

jest.mock('axios', () => {
  const client = {
    get: jest.fn(),
    interceptors: {
      request: { use: jest.fn() },
      response: { use: jest.fn() }
    }
  };
  return { create: jest.fn(() => client), mockClient: client };
});

const completeResponse = {
  status: 200,
  data: {
    status: 'success',
    message: 'Vehicle retrieved successfully.',
    data: {
      vehicleId: 'synthetic-vehicle-123',
      registrationPlate: 'Plate-ก123',
      vehicleType: 'BUS',
      driverName: 'Synthetic Driver',
      customerFactory: 'Synthetic Factory',
      customerShortName: 'Synthetic Co.',
      drivingLicenseType: 'Synthetic License'
    }
  }
};

describe('Vehicle Inspection API service', () => {
  beforeEach(() => jest.clearAllMocks());

  it('creates the shared Axios client with cookie credentials enabled', () => {
    createSafetyApiClient();

    expect(axios.create).toHaveBeenCalledWith(expect.objectContaining({
      withCredentials: true
    }));
  });

  it('uses the shared credentialed client and sends a trimmed case-preserving plate parameter', async () => {
    axios.mockClient.get.mockResolvedValue(completeResponse);

    await expect(getVehicleByPlate('  Plate-ก123  ')).resolves.toEqual(
      completeResponse.data.data
    );

    expect(axios.mockClient.get).toHaveBeenCalledWith(
      '/api/vehicle-inspection/vehicle',
      { params: { plate: 'Plate-ก123' } }
    );
  });

  it('preserves nullable relationship fields and the string vehicleId', async () => {
    const response = {
      ...completeResponse,
      data: {
        ...completeResponse.data,
        data: {
          ...completeResponse.data.data,
          vehicleId: '000123',
          driverName: null,
          customerFactory: null,
          drivingLicenseType: null
        }
      }
    };
    axios.mockClient.get.mockResolvedValue(response);

    await expect(getVehicleByPlate('Plate-ก123')).resolves.toEqual(response.data.data);
  });

  it('treats a missing customerShortName from an older backend as null', async () => {
    const legacyData = { ...completeResponse.data.data };
    delete legacyData.customerShortName;
    axios.mockClient.get.mockResolvedValue({
      ...completeResponse,
      data: { ...completeResponse.data, data: legacyData }
    });

    await expect(getVehicleByPlate('SYNTHETIC-123')).resolves.toMatchObject({
      customerFactory: 'Synthetic Factory',
      customerShortName: null
    });
  });

  it('rejects a non-null customerShortName that is not text', async () => {
    axios.mockClient.get.mockResolvedValue({
      ...completeResponse,
      data: {
        ...completeResponse.data,
        data: { ...completeResponse.data.data, customerShortName: 123 }
      }
    });

    await expect(getVehicleByPlate('SYNTHETIC-123')).rejects.toMatchObject({
      status: 200,
      code: 'INVALID_RESPONSE'
    });
  });

  it('returns null when the API reports vehicle not found', async () => {
    axios.mockClient.get.mockRejectedValue({ response: { status: 404 } });

    await expect(getVehicleByPlate('Unknown-Plate')).resolves.toBeNull();
  });

  it.each([
    [400, 'INVALID_REGISTRATION'],
    [401, 'AUTHENTICATION_REQUIRED'],
    [403, 'ACCESS_FORBIDDEN'],
    [500, 'SERVER_ERROR']
  ])('maps HTTP %s to a safe application error', async (status, code) => {
    axios.mockClient.get.mockRejectedValue({
      response: { status, data: { message: 'synthetic private backend detail' } }
    });

    await expect(getVehicleByPlate('Plate-ก123')).rejects.toMatchObject({
      status,
      code
    });
  });

  it('rejects an invalid success envelope without returning partial data', async () => {
    axios.mockClient.get.mockResolvedValue({
      status: 200,
      data: { status: 'success', data: { vehicleId: 'synthetic-id' } }
    });

    await expect(getVehicleByPlate('Plate-ก123')).rejects.toMatchObject({
      status: 200,
      code: 'INVALID_RESPONSE'
    });
  });

  it('rejects empty, overlength and control-character plates before making a request', async () => {
    await expect(getVehicleByPlate('  ')).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_REGISTRATION'
    });
    await expect(getVehicleByPlate('ก'.repeat(51))).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_REGISTRATION'
    });
    await expect(getVehicleByPlate('Plate\n123')).rejects.toMatchObject({
      status: 400,
      code: 'INVALID_REGISTRATION'
    });

    expect(axios.mockClient.get).not.toHaveBeenCalled();
  });

  it('maps network and API configuration failures without exposing transport messages', async () => {
    axios.mockClient.get.mockRejectedValueOnce(new Error('socket private details'));
    await expect(getVehicleByPlate('Plate-ก123')).rejects.toMatchObject({
      status: null,
      code: 'NETWORK_ERROR'
    });

    axios.mockClient.get.mockRejectedValueOnce({ code: 'API_CONFIGURATION_ERROR' });
    await expect(getVehicleByPlate('Plate-ก123')).rejects.toMatchObject({
      status: null,
      code: 'API_CONFIGURATION_ERROR'
    });
  });

  it('searches through the real paginated endpoint and normalizes the response', async () => {
    const response = {
      status: 200,
      data: {
        status: 'success',
        data: [{
          vehicleId: 'synthetic-vehicle-123',
          registrationPlate: 'Plate-ABC',
          vehicleType: 'MINIBUS',
          customerShortName: 'SYN'
        }],
        pagination: {
          total: 21, page: 1, limit: 20, totalPages: 2
        }
      }
    };
    axios.mockClient.get.mockResolvedValue(response);

    await expect(searchVehicles(' Plate- ', { page: 1, limit: 20 })).resolves.toEqual({
      data: response.data.data,
      pagination: response.data.pagination
    });
    expect(axios.mockClient.get).toHaveBeenCalledWith(
      '/api/vehicle-inspection/search',
      { params: { keyword: 'Plate-', page: 1, limit: 20 } }
    );
  });

  it('uses page size 20 and handles an empty search result', async () => {
    axios.mockClient.get.mockResolvedValue({
      status: 200,
      data: {
        status: 'success',
        data: [],
        pagination: {
          total: 0, page: 1, limit: 20, totalPages: 0
        }
      }
    });

    await expect(searchVehicles('ABC')).resolves.toMatchObject({
      data: [],
      pagination: {
        total: 0, page: 1, limit: 20, totalPages: 0
      }
    });
    expect(axios.mockClient.get).toHaveBeenCalledWith(
      '/api/vehicle-inspection/search',
      { params: { keyword: 'ABC', page: 1, limit: 20 } }
    );
  });

  it('rejects malformed search responses and page sizes above the backend limit', async () => {
    axios.mockClient.get.mockResolvedValue({
      status: 200,
      data: {
        status: 'success',
        data: [],
        pagination: {
          total: -1, page: 1, limit: 20, totalPages: 0
        }
      }
    });
    await expect(searchVehicles('ABC')).rejects.toMatchObject({ code: 'INVALID_RESPONSE' });
    await expect(searchVehicles('ABC', { limit: 1001 })).rejects.toMatchObject({
      code: 'INVALID_SEARCH_PAGINATION'
    });
  });
});
