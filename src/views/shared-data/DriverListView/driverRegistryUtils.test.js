/* global describe, expect, it */
import {
  buildCustomerOptions,
  filterCustomerOptions,
  getExpiringDriverDocuments,
  getDriverVehicleSortKey,
  isCompleteDriverDataset,
  matchesDriverKeyword,
  sortDriversByEmployeeCode,
  sortDriversByVehicleNumber
} from './driverRegistryUtils';

describe('Driver Registry customer and search helpers', () => {
  it('uses customer code identity when short names are duplicated', () => {
    const options = buildCustomerOptions([
      {
        M_CUSTOMER: 'C001',
        CUSTOMER_SHORT_NAME: 'Shared',
        CUSTOMER_FULL_NAME: 'Shared Industries'
      },
      { M_CUSTOMER: 'C002', CUSTOMER_SHORT_NAME: 'Shared' },
      { M_CUSTOMER: 'C001', CUSTOMER_FULL_NAME: 'Duplicate record' },
      { M_CUSTOMER: null, CUSTOMER_SHORT_NAME: 'No code' }
    ]);

    expect(options).toHaveLength(2);
    expect(options.map((customer) => customer.code)).toEqual(['C001', 'C002']);
    expect(options.map((customer) => customer.displayLabel)).toEqual([
      'Shared · Shared Industries', 'Shared'
    ]);
    expect(filterCustomerOptions(options, 'C002').map((customer) => customer.code)).toEqual(['C002']);
    expect(filterCustomerOptions(options, 'Industries').map((customer) => customer.code)).toEqual([
      'C001'
    ]);
    expect(filterCustomerOptions(options, 'Shared').map((customer) => customer.code)).toEqual([
      'C001', 'C002'
    ]);
  });

  it('sorts customers alphabetically and keeps CL033 last', () => {
    const options = buildCustomerOptions([
      { M_CUSTOMER: 'CL033', CUSTOMER_SHORT_NAME: 'Alpha' },
      { M_CUSTOMER: 'C002', CUSTOMER_SHORT_NAME: 'zeta' },
      { M_CUSTOMER: 'C001', CUSTOMER_SHORT_NAME: 'Beta' }
    ]);

    expect(options.map((customer) => customer.code)).toEqual(['C001', 'C002', 'CL033']);
  });

  it.each([
    'Example Customer Limited',
    'EXAMPLE',
    'C001',
    'VH001',
    '70-1234',
    'Chonburi'
  ])('matches keyword against customer or vehicle data: %s', (query) => {
    const driver = {
      EMPLOYEE_CODE: '000123',
      FULL_NAME: 'Example Driver',
      DRIVER_LC_NO: '000987',
      CUSTOMER_FULL_NAME: 'Example Customer Limited',
      CUSTOMER_SHORT_NAME: 'EXAMPLE',
      M_CUSTOMER: 'C001',
      vehicles: [{
        VH_CODE: 'VH001',
        VH_REGIS_PLATE: '70-1234',
        VH_REGIS_PROVINCE: 'Chonburi'
      }]
    };
    expect(matchesDriverKeyword(driver, query)).toBe(true);
  });

  it('does not match unloaded records and treats dataset completeness conservatively', () => {
    const rows = [{ EMPLOYEE_CODE: '000123' }];
    expect(matchesDriverKeyword(rows[0], 'not-loaded')).toBe(false);
    expect(isCompleteDriverDataset({ pagination: { total: 1 } }, rows)).toBe(true);
    expect(isCompleteDriverDataset({ pagination: { total: 2 } }, rows)).toBe(false);
    expect(isCompleteDriverDataset({ pagination: {} }, rows)).toBe(false);
  });

  it('sorts all loaded Driver rows by the actual vehicles[].VH_CODE mapping', () => {
    const drivers = [
      { EMPLOYEE_CODE: 'D3', vehicles: [{ VH_CODE: 'VH20' }] },
      { EMPLOYEE_CODE: 'D2', vehicles: [{ VH_CODE: 'VH3' }, { VH_CODE: 'VH2' }] },
      { EMPLOYEE_CODE: 'D1', vehicles: [] }
    ];
    expect(getDriverVehicleSortKey(drivers[1])).toBe('VH2');
    expect(sortDriversByVehicleNumber(drivers, 'asc').map(({ EMPLOYEE_CODE }) => EMPLOYEE_CODE))
      .toEqual(['D2', 'D3', 'D1']);
    expect(sortDriversByVehicleNumber(drivers, 'desc').map(({ EMPLOYEE_CODE }) => EMPLOYEE_CODE))
      .toEqual(['D3', 'D2', 'D1']);
    expect(sortDriversByVehicleNumber(drivers, null)).toEqual(drivers);
  });

  it('sorts by employee code in natural order', () => {
    const drivers = [{ EMPLOYEE_CODE: 'KPN010' }, { EMPLOYEE_CODE: 'KPN002' }, { EMPLOYEE_CODE: '' }];
    expect(sortDriversByEmployeeCode(drivers, 'asc').map(({ EMPLOYEE_CODE }) => EMPLOYEE_CODE))
      .toEqual(['', 'KPN002', 'KPN010']);
    expect(sortDriversByEmployeeCode(drivers, 'desc').map(({ EMPLOYEE_CODE }) => EMPLOYEE_CODE))
      .toEqual(['KPN010', 'KPN002', '']);
  });
});

describe('getExpiringDriverDocuments', () => {
  const inDays = (days) => {
    const date = new Date();
    date.setDate(date.getDate() + days);
    const pad = (value) => String(value).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
  };

  it('lists expired and soon-expiring licence and ID card, in that order', () => {
    const result = getExpiringDriverDocuments({ DRIVER_LC_EXP: inDays(10), IDCARD_EXP: '2000-01-01' });
    expect(result.map((item) => [item.label, item.status.alertLevel]))
      .toEqual([['ใบขับขี่', '30_DAYS'], ['บัตรประชาชน', 'EXPIRED']]);
  });

  it('returns nothing for valid or missing dates', () => {
    expect(getExpiringDriverDocuments({ DRIVER_LC_EXP: '2099-12-31' })).toEqual([]);
  });
});
