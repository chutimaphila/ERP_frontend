/* global describe, expect, it */
import { withFullCustomerNames } from './vehicleService';

describe('withFullCustomerNames', () => {
  const masters = [
    { CODE: 'C001', SHORT_NAME: 'ABC', FULL_NAME: 'ABC Logistics Co., Ltd.' },
    { CODE: 'C002', SHORT_NAME: 'Same', FULL_NAME: 'Same' }
  ];

  it('shows the short name and the full name', () => {
    const result = withFullCustomerNames([{ value: 'C001', label: 'ABC' }], masters);
    expect(result[0].label).toBe('ABC · ABC Logistics Co., Ltd.');
  });

  it('does not repeat identical names and keeps the other option fields', () => {
    const result = withFullCustomerNames([{ value: 'C002', label: 'Same', missing: false }], masters);
    expect(result[0]).toEqual({ value: 'C002', label: 'Same', missing: false });
  });

  it('keeps the short name when the master has no row, and survives an empty master', () => {
    expect(withFullCustomerNames([{ value: 'C9', label: 'Old' }], masters)[0].label).toBe('Old');
    expect(withFullCustomerNames([{ value: 'C9', label: null }], undefined)[0].label).toBeNull();
  });
});
