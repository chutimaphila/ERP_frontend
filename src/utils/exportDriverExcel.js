import { DRIVER_EXPORT_COLUMNS } from 'src/components/ExportReportModal';

function buildFullName(driver = {}) {
  if (driver.FULL_NAME && String(driver.FULL_NAME).trim()) {
    return String(driver.FULL_NAME).trim();
  }
  return (
    [driver.TITLE_NAME, driver.FNAME, driver.LNAME]
      .map(part => (part ? String(part).trim() : ''))
      .filter(Boolean)
      .join(' ') || '-'
  );
}

function buildEnglishFullName(driver = {}) {
  return (
    [driver.EnglishTitlename, driver.EnglishFirstname, driver.EnglishLastname]
      .map(part => (part ? String(part).trim() : ''))
      .filter(Boolean)
      .join(' ') || '-'
  );
}

function buildFullAddress(driver = {}) {
  const parts = [
    driver.ADDRESS,
    driver.DISTRICTS ? `ต.${driver.DISTRICTS}` : '',
    driver.AMPHURES ? `อ.${driver.AMPHURES}` : '',
    driver.PROVINCES ? `จ.${driver.PROVINCES}` : '',
    driver.ZIPCODE
  ]
    .map(part => (part ? String(part).trim() : ''))
    .filter(Boolean);

  return parts.length > 0 ? parts.join(' ') : '-';
}

function getColumnValue(driver = {}, key) {
  switch (key) {
    case 'FULL_NAME':
      return buildFullName(driver);
    case 'ENGLISH_FULL_NAME':
      return buildEnglishFullName(driver);
    case 'FACTORY_NAME':
      return driver.M_CUSTOMER || driver.FACTORY_NAME || '-';
    case 'FULL_ADDRESS':
      return buildFullAddress(driver);
    default:
      return driver[key] !== undefined &&
        driver[key] !== null &&
        String(driver[key]).trim() !== ''
        ? String(driver[key]).trim()
        : '-';
  }
}

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export function exportDriversToExcel(drivers = [], selectedColumnKeys = []) {
  const activeColumns = DRIVER_EXPORT_COLUMNS.filter(col =>
    selectedColumnKeys.includes(col.key)
  );

  const headers = ['ลำดับ', ...activeColumns.map(col => col.label)];

  const headerHtml = headers
    .map(
      h =>
        `<th style="background-color:#1e3a8a;color:#ffffff;font-weight:bold;border:1px solid #cbd5e1;padding:6px 8px;">${escapeHtml(
          h
        )}</th>`
    )
    .join('');

  const bodyHtml = drivers
    .map((driver, idx) => {
      const cells = [
        idx + 1,
        ...activeColumns.map(col => getColumnValue(driver, col.key))
      ];
      const rowCells = cells
        .map(
          val =>
            `<td style="border:1px solid #cbd5e1;padding:6px 8px;mso-number-format:'\\@';">${escapeHtml(
              val
            )}</td>`
        )
        .join('');
      return `<tr>${rowCells}</tr>`;
    })
    .join('');

  const excelTemplate = `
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

  // เพิ่ม BOM (\uFEFF) เพื่อให้ Excel อ่านภาษาไทยถูกต้องทันที
  const blob = new Blob(['\uFEFF', excelTemplate], {
    type: 'application/vnd.ms-excel;charset=utf-8;'
  });

  const todayStr = new Date().toISOString().slice(0, 10);
  const fileName = `Driver_Registry_${todayStr}.xls`;

  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.setAttribute('download', fileName);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

export default exportDriversToExcel;
