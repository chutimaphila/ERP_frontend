/* global describe, expect, it */
import {
  buildCustomerOptions, filterCustomerOptions, isCompleteDriverDataset, matchesDriverKeyword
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
      'Shared (C001)', 'Shared (C002)'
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
});
