/* global describe, expect, it */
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
    expect(getDriverExportValue(driver, 'UDATE')).toBe('2026/11/20');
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

  it('captures and verifies the actual generated .xls Blob for authorized and restricted permissions', async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const originalAnchorClick = HTMLAnchorElement.prototype.click;
    let capturedBlob = null;
    let downloadName = '';
    URL.createObjectURL = jest.fn((blob) => { capturedBlob = blob; return 'blob:synthetic-export'; });
    URL.revokeObjectURL = jest.fn();
    HTMLAnchorElement.prototype.click = jest.fn(function captureDownload() {
      downloadName = this.download;
    });
    const readBlob = (blob) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = reject;
      reader.readAsText(blob);
    });
    const readBlobBytes = (blob) => new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result));
      reader.onerror = reject;
      reader.readAsArrayBuffer(blob);
    });
    const headersFrom = (html) => {
      const headerRow = html.match(/<thead><tr>([\s\S]*?)<\/tr><\/thead>/);
      return headerRow ? Array.from(headerRow[1].matchAll(/<th[^>]*>([\s\S]*?)<\/th>/g))
        .map((match) => match[1].replace(/<[^>]*>/g, '')) : [];
    };
    const sensitiveKeys = ['IDENNO', 'BDATE', 'DRIVER_ADDRESS', 'IDCARD_EXP', 'BANK_OWNER', 'BANK_ACCOUNT', 'BANK_NAME'];
    const syntheticDriver = {
      ...driver,
      FULL_NAME: '=HYPERLINK("synthetic")',
      IDENNO: 'SYNTHETIC_NATIONAL_ID',
      BANK_ACCOUNT: 'SYNTHETIC_BANK_ACCOUNT',
      ADDRESS: 'SYNTHETIC_PRIVATE_ADDRESS'
    };
    try {
      exportDriversToExcel([syntheticDriver], DRIVER_EXPORT_COLUMNS.map((column) => column.key), {
        canReadSensitive: true
      });
      expect(capturedBlob.type).toContain('application/vnd.ms-excel');
      expect(downloadName).toMatch(/^Driver_Registry_.*\.xls$/);
      const adminArtifact = await readBlob(capturedBlob);
      const adminBytes = await readBlobBytes(capturedBlob);
      expect(Array.from(adminBytes.slice(0, 3))).toEqual([0xEF, 0xBB, 0xBF]);
      const adminHtml = adminArtifact.slice(1);
      expect(headersFrom(adminHtml)).toHaveLength(28); // 27 data columns plus the row number.
      expect(adminHtml).toContain('SYNTHETIC_NATIONAL_ID');
      expect(adminHtml).toContain('SYNTHETIC_BANK_ACCOUNT');
      expect(adminHtml).toContain("'=HYPERLINK(&quot;synthetic&quot;)");

      capturedBlob = null;
      exportDriversToExcel([syntheticDriver], [
        ...DRIVER_EXPORT_COLUMNS.map((column) => column.key), 'UNRECOGNIZED_PRIVATE_FIELD'
      ], { canReadSensitive: false });
      const restrictedArtifact = await readBlob(capturedBlob);
      const restrictedHtml = restrictedArtifact.slice(1);
      expect(headersFrom(restrictedHtml)).toHaveLength(21); // 20 data columns plus the row number.
      expect(restrictedHtml).not.toContain('SYNTHETIC_NATIONAL_ID');
      expect(restrictedHtml).not.toContain('SYNTHETIC_BANK_ACCOUNT');
      expect(restrictedHtml).not.toContain('SYNTHETIC_PRIVATE_ADDRESS');
      sensitiveKeys.forEach((key) => {
        const column = DRIVER_EXPORT_COLUMNS.find((item) => item.key === key);
        if (column) expect(restrictedHtml).not.toContain(column.label);
      });
      expect(restrictedHtml).toContain("'=HYPERLINK(&quot;synthetic&quot;)");
    } finally {
      URL.createObjectURL = originalCreateObjectURL;
      URL.revokeObjectURL = originalRevokeObjectURL;
      HTMLAnchorElement.prototype.click = originalAnchorClick;
    }
  });});
