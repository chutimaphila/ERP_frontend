/* global afterEach, beforeEach, describe, expect, it, jest */
import { fetchDrivers, getDriverByCode } from './driverService';

jest.mock('src/utils/safetyApiClient', () => ({
  __esModule: true,
  default: () => ({
    get: (...args) => global.driverRouteMockGet(...args)
  })
}));

describe('canonical Driver API routes', () => {
  beforeEach(() => {
    global.driverRouteMockGet = jest.fn();
  });

  afterEach(() => {
    delete global.driverRouteMockGet;
  });

  it('keeps search query values on the canonical extensionless route', async () => {
    global.driverRouteMockGet.mockResolvedValue({ data: [] });

    await expect(fetchDrivers({ keyword: 'KPN 0007', page: 2, limit: 25 }))
      .resolves.toEqual({ drivers: [], pagination: null });
    expect(global.driverRouteMockGet).toHaveBeenCalledWith('/api/driver/search', {
      params: { keyword: 'KPN 0007', page: 2, limit: 25 }
    });
  });

  it('keeps driver CODE on the canonical extensionless detail route', async () => {
    const driver = {
      CODE: 'Driver_01-A',
      EMPLOYEE_CODE: '000007',
      TITLE_NAME: 'Mr',
      FNAME: 'Synthetic',
      LNAME: 'Driver'
    };
    global.driverRouteMockGet.mockResolvedValue({ data: { data: driver } });

    await expect(getDriverByCode(driver.CODE)).resolves.toMatchObject({
      CODE: driver.CODE,
      EMPLOYEE_CODE: driver.EMPLOYEE_CODE
    });
    expect(global.driverRouteMockGet).toHaveBeenCalledWith('/api/driver/get', {
      params: { code: driver.CODE }
    });
  });
});
