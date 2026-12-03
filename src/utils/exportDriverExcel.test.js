/* global describe, expect, it */
import { DRIVER_EXPORT_COLUMNS } from 'src/components/ExportReportModal';
import {
  getDriverExportValue, protectSpreadsheetFormula
} from './exportDriverExcel';

describe('approved Driver Registry Excel export data', () => {
  const driver = {
    EMPLOYEE_CODE: '000123',
    FULL_NAME: 'Example Driver',
    CUSTOMER_FULL_NAME: 'Example Customer Ltd.',
    CUSTOMER_SHORT_NAME: 'EXAMPLE',
    M_CUSTOMER: 'C001',
    DRIVER_LC_EXP: '2099-12-31',
    UDATE: '2026-11-20',
    CODE: 'internal-code-must-not-export',
    TEL: 'prohibited-phone',
    vehicles: [
      { VH_CODE: 'VH001', VH_REGIS_PLATE: '70-1234', VH_REGIS_PROVINCE: 'Chonburi' },
      { VH_CODE: 'VH002', VH_REGIS_PLATE: '80-5678', VH_REGIS_PROVINCE: 'Rayong' }
    ]
  };

  it('exports approved customer and aligned multi-vehicle values on one employee row', () => {
    expect(getDriverExportValue(driver, 'EMPLOYEE_CODE')).toBe('000123');
    expect(getDriverExportValue(driver, 'CUSTOMER_FULL_NAME')).toBe('Example Customer Ltd.');
    expect(getDriverExportValue(driver, 'VEHICLE_CODES')).toBe('VH001\nVH002');
    expect(getDriverExportValue(driver, 'VEHICLE_REGISTRATIONS')).toBe('70-1234\n80-5678');
    expect(getDriverExportValue(driver, 'VEHICLE_PROVINCES')).toBe('Chonburi\nRayong');
    expect(getDriverExportValue(driver, 'UDATE')).toBe('2026-11-20');
    expect(getDriverExportValue(driver, 'LICENSE_STATUS')).toBe('ปกติ');
    expect(DRIVER_EXPORT_COLUMNS.map((column) => column.key)).toContain('LICENSE_STATUS');
    expect(DRIVER_EXPORT_COLUMNS.map((column) => column.key)).not.toContain('CODE');
    expect(DRIVER_EXPORT_COLUMNS.map((column) => column.key)).not.toContain('TEL');
  });

  it('protects formula-like spreadsheet values and does not fabricate missing vehicles', () => {
    expect(protectSpreadsheetFormula('=HYPERLINK("x")')).toBe('\'=HYPERLINK("x")');
    expect(getDriverExportValue({ vehicles: [] }, 'VEHICLE_REGISTRATIONS')).toBe('-');
  });
});
