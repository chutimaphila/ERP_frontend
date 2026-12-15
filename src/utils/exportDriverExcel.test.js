/* global describe, expect, it */
import ExcelJS from 'exceljs';
import { DRIVER_EXPORT_COLUMNS } from 'src/components/ExportReportModal';
import {
  buildDriverExportHtml, exportDriversToExcel, getDriverExportValue, protectSpreadsheetFormula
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
    expect(getDriverExportValue(driver, 'UDATE')).toBe('20/11/2026');
    expect(getDriverExportValue(driver, 'LICENSE_STATUS')).toBe('ปกติ');
    expect(DRIVER_EXPORT_COLUMNS.map((column) => column.key)).toContain('LICENSE_STATUS');
    expect(DRIVER_EXPORT_COLUMNS.map((column) => column.key)).not.toContain('CODE');
    expect(DRIVER_EXPORT_COLUMNS.map((column) => column.key)).not.toContain('TEL');
  });

  it('protects formula-like spreadsheet values and does not fabricate missing vehicles', () => {
    expect(protectSpreadsheetFormula('=HYPERLINK("x")')).toBe('\'=HYPERLINK("x")');
    expect(getDriverExportValue({ vehicles: [] }, 'VEHICLE_REGISTRATIONS')).toBe('-');
  });

  it('fails closed when restricted export columns are supplied for a restricted user', () => {
    const sensitiveColumns = DRIVER_EXPORT_COLUMNS.filter((column) => (
      ['IDENNO', 'BDATE', 'DRIVER_ADDRESS', 'BANK_ACCOUNT'].includes(column.key)
    ));
    const html = buildDriverExportHtml([{
      ...driver,
      IDENNO: 'SYNTHETIC_ID_NUMBER',
      BDATE: '1990-01-02',
      ADDRESS: 'SYNTHETIC_HOME_ADDRESS',
      BANK_ACCOUNT: 'SYNTHETIC_BANK_ACCOUNT'
    }], ['EMPLOYEE_CODE', 'IDENNO', 'BDATE', 'DRIVER_ADDRESS', 'BANK_ACCOUNT'], false);

    expect(html).toContain(DRIVER_EXPORT_COLUMNS.find((column) => column.key === 'EMPLOYEE_CODE').label);
    sensitiveColumns.forEach((column) => expect(html).not.toContain(column.label));
    expect(html).not.toContain('SYNTHETIC_ID_NUMBER');
    expect(html).not.toContain('SYNTHETIC_HOME_ADDRESS');
    expect(html).not.toContain('SYNTHETIC_BANK_ACCOUNT');
  });

  it('retains sensitive columns only when sensitive permission is explicitly granted', () => {
    const html = buildDriverExportHtml([{
      ...driver,
      IDENNO: 'SYNTHETIC_ID_NUMBER'
    }], ['IDENNO'], true);

    expect(html).toContain(DRIVER_EXPORT_COLUMNS.find((column) => column.key === 'IDENNO').label);
    expect(html).toContain('SYNTHETIC_ID_NUMBER');
  });

  it('writes a parseable XLSX workbook with Thai headers and permitted rows', async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const originalClick = HTMLAnchorElement.prototype.click;
    let capturedBlob;
    let downloadName;
    URL.createObjectURL = jest.fn((blob) => { capturedBlob = blob; return 'blob:synthetic-export'; });
    URL.revokeObjectURL = jest.fn();
    HTMLAnchorElement.prototype.click = jest.fn(function captureDownload() {
      downloadName = this.download;
    });
    const readBytes = (blob) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result));
      reader.onerror = reject;
      reader.readAsArrayBuffer(blob);
    });
    try {
      await exportDriversToExcel([{
        ...driver, FULL_NAME: '=HYPERLINK("synthetic")', IDENNO: 'SYNTHETIC_ID'
      }], ['FULL_NAME', 'IDENNO', 'VEHICLE_CODES'], { canReadSensitive: true });
      expect(capturedBlob.type).toBe('application/vnd.openxmlformats-officedocument.spreadsheetml.sheet');
      expect(downloadName).toMatch(/^Driver_Registry_.*\.xlsx$/);
      const bytes = await readBytes(capturedBlob);
      expect(Array.from(bytes.slice(0, 2))).toEqual([0x50, 0x4B]);
      const workbook = new ExcelJS.Workbook();
      await workbook.xlsx.load(Buffer.from(bytes));
      const sheet = workbook.getWorksheet('พนักงานขับรถ');
      expect(sheet.getRow(1).values.slice(1)).toEqual([
        'ลำดับ',
        DRIVER_EXPORT_COLUMNS.find((column) => column.key === 'FULL_NAME').label,
        DRIVER_EXPORT_COLUMNS.find((column) => column.key === 'IDENNO').label,
        DRIVER_EXPORT_COLUMNS.find((column) => column.key === 'VEHICLE_CODES').label
      ]);
      expect(sheet.getRow(2).getCell(2).value).toBe("'=HYPERLINK(\"synthetic\")");
      expect(sheet.getRow(2).getCell(3).value).toBe('SYNTHETIC_ID');
      expect(sheet.getRow(2).getCell(4).value).toBe('VH001\nVH002');

      await exportDriversToExcel([{
        ...driver, IDENNO: 'SYNTHETIC_ID'
      }], ['EMPLOYEE_CODE', 'IDENNO'], { canReadSensitive: false });
      const restrictedBytes = await readBytes(capturedBlob);
      const restrictedBook = new ExcelJS.Workbook();
      await restrictedBook.xlsx.load(Buffer.from(restrictedBytes));
      const restrictedSheet = restrictedBook.getWorksheet('พนักงานขับรถ');
      expect(restrictedSheet.getRow(1).values.slice(1)).toEqual([
        'ลำดับ', DRIVER_EXPORT_COLUMNS.find((column) => column.key === 'EMPLOYEE_CODE').label
      ]);
      expect(restrictedSheet.getRow(2).values.join(' ')).not.toContain('SYNTHETIC_ID');
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      HTMLAnchorElement.prototype.click = originalClick;
    }
  });
});