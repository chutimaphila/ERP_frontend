/* global describe, expect, it */
import { DRIVER_EXPORT_COLUMNS, DRIVER_EXPORT_PROFILE_COLUMNS } from 'src/components/ExportReportModal';
import {
  getPermittedDriverExportColumns,
  sanitizeDriverExportColumnKeys
} from './driverExportPolicy';

describe('Driver Information export permission policy', () => {
  const restrictedKeys = [
    'IDENNO', 'RFID', 'BDATE', 'DRIVER_ADDRESS', 'IDCARD_EXP', 'BANK_OWNER',
    'BANK_ACCOUNT', 'BANK_NAME', 'IDCARD_AVAILABLE'
  ];

  it('keeps sensitive export columns only for an explicit sensitive permission', () => {
    const permitted = getPermittedDriverExportColumns(DRIVER_EXPORT_COLUMNS, false)
      .map((column) => column.key);
    const authorized = getPermittedDriverExportColumns(DRIVER_EXPORT_COLUMNS, true)
      .map((column) => column.key);
    restrictedKeys.forEach((key) => {
      expect(permitted).not.toContain(key);
    });
    expect(permitted).toHaveLength(24);
    expect(authorized).toHaveLength(32);
    expect(authorized).toEqual(DRIVER_EXPORT_COLUMNS.map((column) => column.key));
    expect(DRIVER_EXPORT_PROFILE_COLUMNS).toContain('IDCARD_AVAILABLE');
    expect(DRIVER_EXPORT_PROFILE_COLUMNS).toContain('DRIVER_LC_ISSUE_LOCA');
    expect(permitted).toContain('DRIVER_LC_ISSUE_LOCA');
  });

  it('removes stale, duplicate, unknown and restricted selections', () => {
    expect(sanitizeDriverExportColumnKeys([
      'EMPLOYEE_CODE', 'IDENNO', 'EMPLOYEE_CODE', 'BANK_ACCOUNT', 'UNKNOWN_FIELD'
    ], DRIVER_EXPORT_COLUMNS, false)).toEqual(['EMPLOYEE_CODE']);
    expect(sanitizeDriverExportColumnKeys(
      ['IDENNO'], DRIVER_EXPORT_COLUMNS, 'true'
    )).toEqual([]);
  });
});
