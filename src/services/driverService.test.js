/* global describe, expect, it */
import { normalizeDriver } from './driverService';

const approvedFields = [
  'CODE', 'EMPLOYEE_CODE', 'TITLE_NAME', 'FNAME', 'LNAME', 'EMPLOYEE_TYPE',
  'POSIT', 'DRIVER_LC_NO', 'DRIVER_LC_TYPE', 'DRIVER_LC_EXP',
  'HEALTHCHECKUP_DATE', 'M_CUSTOMER', 'UDATE', 'CUSTOMER_FULL_NAME',
  'CUSTOMER_SHORT_NAME', 'REGISTOR', 'documents', 'vehicles'
];

const fixture = {
  CODE: '0123456789abcdef0123456789abcdef',
  EMPLOYEE_CODE: '000123',
  TITLE_NAME: 'นาย',
  FNAME: 'สมชาย',
  LNAME: 'ตัวอย่าง',
  EMPLOYEE_TYPE: 'M',
  POSIT: 'Driver',
  DRIVER_LC_NO: '0000123456',
  DRIVER_LC_TYPE: 'ท.2',
  DRIVER_LC_EXP: '2027-12-31',
  HEALTHCHECKUP_DATE: '2026-06-15',
  M_CUSTOMER: 'TEST1',
  UDATE: '2026-11-28T09:00:00'
};

describe('normalizeDriver approved contract', () => {
  it('maps only approved fields and derived FULL_NAME', () => {
    const result = normalizeDriver({ ...fixture, ID: 'secret', UNKNOWN: true });
    expect(
      approvedFields.every((field) => Object.prototype.hasOwnProperty.call(result, field))
    ).toBe(true);
    expect(result.ID).toBeUndefined();
    expect(result.UNKNOWN).toBeUndefined();
    expect(result.FULL_NAME).toBe('นาย สมชาย ตัวอย่าง');
  });

  it('preserves identifiers, leading zeros and UDATE without mutation', () => {
    const input = { ...fixture, EXTRA: true };
    const original = { ...input };
    const result = normalizeDriver(input);
    expect(result.CODE).toBe(fixture.CODE);
    expect(result.EMPLOYEE_CODE).toBe('000123');
    expect(result.DRIVER_LC_NO).toBe('0000123456');
    expect(result.UDATE).toBe(fixture.UDATE);
    expect(input).toEqual(original);
  });

  it('preserves null and missing optional values as null', () => {
    const withNull = normalizeDriver({ ...fixture, UDATE: null, FNAME: null });
    const missing = { ...fixture };
    delete missing.UDATE;
    expect(withNull.UDATE).toBeNull();
    expect(withNull.FNAME).toBeNull();
    expect(normalizeDriver(missing).UDATE).toBeNull();
    expect(normalizeDriver(missing).REGISTOR).toBeNull();
    expect(normalizeDriver(missing).documents).toBeNull();
  });

  it('preserves REGISTOR and only approved document availability metadata', () => {
    const result = normalizeDriver({
      ...fixture,
      REGISTOR: '2560-04-01',
      documents: {
        criminalRecord: { available: true, reference: 'must not pass through' },
        drivingLicense: { available: false },
        unknown: { available: true }
      }
    });

    expect(result.REGISTOR).toBe('2560-04-01');
    expect(result.documents).toEqual({
      criminalRecord: { available: true },
      drivingLicense: { available: false }
    });
  });

  it('does not infer document availability from malformed metadata', () => {
    const result = normalizeDriver({
      ...fixture,
      documents: {
        criminalRecord: { available: 'true' },
        drivingLicense: null
      }
    });

    expect(result.documents).toEqual({ criminalRecord: null, drivingLicense: null });
  });

  it('normalizes customer and multiple vehicle fields without retaining raw vehicle data', () => {
    const result = normalizeDriver({
      ...fixture,
      CUSTOMER_FULL_NAME: 'Example Company Ltd.',
      CUSTOMER_SHORT_NAME: 'EXAMPLE',
      vehicles: [
        {
          VH_CODE: 'VH001',
          VH_REGIS_PLATE: '70-1234',
          VH_REGIS_PROVINCE: 'Chonburi',
          VH_TYPE: 'Truck',
          DOCUMENT_REF: 'must not pass through'
        },
        { VH_CODE: 'VH002', VH_REGIS_PLATE: '80-5678' },
        null
      ],
      UNKNOWN: 'must not pass through'
    });

    expect(result.EMPLOYEE_CODE).toBe('000123');
    expect(result.CUSTOMER_FULL_NAME).toBe('Example Company Ltd.');
    expect(result.CUSTOMER_SHORT_NAME).toBe('EXAMPLE');
    expect(result.vehicles).toEqual([
      {
        VH_CODE: 'VH001',
        VH_REGIS_PLATE: '70-1234',
        VH_REGIS_PROVINCE: 'Chonburi',
        VH_TYPE: 'Truck'
      },
      {
        VH_CODE: 'VH002',
        VH_REGIS_PLATE: '80-5678',
        VH_REGIS_PROVINCE: null,
        VH_TYPE: null
      }
    ]);
    expect(result.vehicles[0].DOCUMENT_REF).toBeUndefined();
    expect(result.UNKNOWN).toBeUndefined();
  });

  it.each([undefined, null, 'invalid', []])(
    'safely normalizes unavailable vehicle data (%s)',
    (vehicles) => {
      const result = normalizeDriver({ ...fixture, vehicles });
      expect(result.vehicles).toEqual([]);
      expect(result.CUSTOMER_FULL_NAME).toBeNull();
      expect(result.CUSTOMER_SHORT_NAME).toBeNull();
    }
  );

  it.each([
    [undefined, '000123'], [null, '000123'], ['', '000123'], ['  ', '000123'],
    [123, '000123'], ['invalid/code', '000123'], ['a'.repeat(65), '000123'],
    [fixture.CODE, undefined], [fixture.CODE, null], [fixture.CODE, ''],
    [fixture.CODE, '  '], [fixture.CODE, 123]
  ])('rejects invalid required identifiers', (CODE, EMPLOYEE_CODE) => {
    expect(() => normalizeDriver({ ...fixture, CODE, EMPLOYEE_CODE })).toThrow(/Invalid driver/);
  });

  it('accepts non-HEX32 CODE values under the detail contract', () => {
    expect(normalizeDriver({ ...fixture, CODE: 'Driver_01-A' }).CODE).toBe('Driver_01-A');
  });
});
