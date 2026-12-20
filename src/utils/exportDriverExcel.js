import { DRIVER_EXPORT_COLUMNS } from 'src/components/ExportReportModal';
import { buildDriverAddress, buildEnglishFullName } from 'src/services/driverService';
import { evaluateLicense } from 'src/utils/expiryDate';
import { formatDateToAD } from 'src/utils/dateConverter';
import { sanitizeDriverExportColumnKeys } from 'src/utils/driverExportPolicy';
import { downloadWorkbook, workbookBlob } from 'src/utils/xlsxExport';

function buildFullName(driver = {}) {
  if (driver.FULL_NAME && String(driver.FULL_NAME).trim()) {
    return String(driver.FULL_NAME).trim();
  }
  return (
    [driver.TITLE_NAME, driver.FNAME, driver.LNAME]
      .map((part) => (part ? String(part).trim() : ''))
      .filter(Boolean)
      .join(' ') || '-'
  );
}

function getDriverExportValue(driver = {}, key) {
  const vehicles = Array.isArray(driver.vehicles) ? driver.vehicles : [];
  const vehicleFields = {
    VEHICLE_CODES: 'VH_CODE',
    VEHICLE_REGISTRATIONS: 'VH_REGIS_PLATE',
    VEHICLE_PROVINCES: 'VH_REGIS_PROVINCE',
    VEHICLE_TYPES: 'VH_TYPE'
  };
  if (vehicleFields[key]) {
    const values = vehicles
      .map((vehicle) => vehicle[vehicleFields[key]])
      .map((value) => (value == null || String(value).trim() === '' ? '-' : String(value).trim()));
    return values.length > 0 ? values.join('\n') : '-';
  }

  switch (key) {
    case 'FULL_NAME':
      return buildFullName(driver);
    case 'ENGLISH_NAME':
      return buildEnglishFullName(driver);
    case 'DRIVER_ADDRESS':
      return buildDriverAddress(driver);
    case 'IDCARD_AVAILABLE':
      if (driver.IDCARD_AVAILABLE == null) return '-';
      return driver.IDCARD_AVAILABLE ? 'มีเอกสาร' : 'ไม่มีเอกสาร';
    case 'CRIMINALRECORD_AVAILABLE':
      if (driver.CRIMINALRECORD_AVAILABLE == null) return '-';
      return driver.CRIMINALRECORD_AVAILABLE ? 'มีเอกสาร' : 'ไม่มีเอกสาร';
    case 'LICENSE_STATUS': {
      const status = evaluateLicense(driver.DRIVER_LC_EXP);
      return status.code === 'VALID' ? 'ปกติ' : status.label;
    }
    default:
      if ([
        'REGISTOR', 'BDATE', 'IDCARD_EXP', 'DRIVER_LC_ISSUE', 'DRIVER_LC_EXP', 'HEALTHCHECKUP_DATE', 'UDATE'
      ].includes(key)) {
        return formatDateToAD(driver[key], { preserveTime: key === 'UDATE' });
      }
      return driver[key] !== undefined && driver[key] !== null && String(driver[key]).trim() !== ''
        ? String(driver[key]).trim()
        : '-';
  }
}

function protectSpreadsheetFormula(value) {
  const text = String(value);
  return /^\s*[=+@-]/.test(text) ? `'${text}` : text;
}

function escapeHtml(value) {
  return protectSpreadsheetFormula(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r?\n/g, '<br/>');
}

export function buildDriverExportHtml(
  drivers = [], selectedColumnKeys = [], canReadSensitive = false
) {
  const permittedKeys = sanitizeDriverExportColumnKeys(
    selectedColumnKeys,
    DRIVER_EXPORT_COLUMNS,
    canReadSensitive
  );
  const activeColumns = DRIVER_EXPORT_COLUMNS.filter((col) => permittedKeys.includes(col.key));

  const headers = ['ลำดับ', ...activeColumns.map((col) => col.label)];

  const headerHtml = headers
    .map(
      (h) => `<th style="background-color:#1e3a8a;color:#ffffff;font-weight:bold;border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(h)}</th>`
    )
    .join('');

  const bodyHtml = drivers
    .map((driver, idx) => {
      const cells = [
        idx + 1,
        ...activeColumns.map((col) => getDriverExportValue(driver, col.key))
      ];
      const rowCells = cells
        .map(
          (val) => `<td style="border:1px solid #cbd5e1;padding:6px 8px;mso-number-format:'\\@';">${escapeHtml(val)}</td>`
        )
        .join('');
      return `<tr>${rowCells}</tr>`;
    })
    .join('');

  return `
    <html xmlns:o="urn:schemas-microsoft-com:office:office"
          xmlns:x="urn:schemas-microsoft-com:office:excel"
          xmlns="http://www.w3.org/TR/REC-html40">
      <head>
        <meta http-equiv="content-type" content="application/vnd.ms-excel; charset=UTF-8" />
      </head>
      <body>
        <table>
          <thead><tr>${headerHtml}</tr></thead>
          <tbody>${bodyHtml}</tbody>
        </table>
      </body>
    </html>
  `;
}

export async function exportDriversToExcel(
  drivers = [],
  selectedColumnKeys = [],
  { canReadSensitive = false } = {}
) {
  const permittedKeys = sanitizeDriverExportColumnKeys(
    selectedColumnKeys, DRIVER_EXPORT_COLUMNS, canReadSensitive
  );
  const activeColumns = DRIVER_EXPORT_COLUMNS.filter((column) => (
    permittedKeys.includes(column.key)
  ));
  const rows = [
    ['ลำดับ', ...activeColumns.map((column) => column.label)],
    ...drivers.map((driver, index) => [
      index + 1,
      ...activeColumns.map((column) => protectSpreadsheetFormula(
        getDriverExportValue(driver, column.key)
      ))
    ])
  ];
  const blob = await workbookBlob(rows, 'พนักงานขับรถ');

  const todayStr = new Date().toISOString().slice(0, 10);
  const fileName = `Driver_Registry_${todayStr}.xlsx`;
  downloadWorkbook(blob, fileName);
  return blob;
}

export default exportDriversToExcel;

export { getDriverExportValue, protectSpreadsheetFormula };
