import ExcelJS from 'exceljs';
import { XLSX_MIME } from 'src/utils/xlsxExport';
import { formatThaiInspectionDate } from 'src/views/vehicleInspection/vehicleInspectionDateUtils';
import { describeAudience } from './checkinLabels';

const HEADERS = ['ลำดับ', 'รหัสพนักงาน', 'ชื่อ - นามสกุล', 'ตำแหน่ง', 'บริษัท', 'เวลาที่เช็ค', 'วิธี', 'บันทึกโดย'];
const WIDTHS = [8, 14, 30, 20, 24, 22, 10, 26];

/**
 * Backend "YYYY-MM-DD HH:MM:SS" (Bangkok wall clock) -> Date carrying the same wall clock in UTC,
 * so Excel shows exactly what was stored (ExcelJS writes dates as UTC).
 */
export function toExcelTimestamp(value) {
  const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(value || '');
  if (!match) return null;
  const [year, month, day, hour, minute, second] = match.slice(1).map(Number);
  return new Date(Date.UTC(year, month - 1, day, hour, minute, second));
}

/** The three sheets of a round: everyone, not yet checked, checked. */
export function buildCheckinSheets(session) {
  const participants = Array.isArray(session.participants) ? session.participants : [];
  const toRow = (row, index) => [
    index + 1,
    row.employeeCode || '',
    row.fullName,
    row.position || '',
    row.customerCode ? `${row.customerCode} ${row.factoryName || ''}`.trim() : '',
    toExcelTimestamp(row.checkedInAt),
    { rfid: 'RFID', manual: 'ติ๊กเอง' }[row.checkMethod] || '',
    row.checkedByName || ''
  ];
  return [
    { name: 'ทั้งหมด', rows: participants },
    { name: 'ยังไม่เช็ค', rows: participants.filter((row) => !row.checkedInAt) },
    // checked sheet in tap order
    {
      name: 'เช็คแล้ว',
      rows: participants.filter((row) => row.checkedInAt)
        .sort((a, b) => a.checkedInAt.localeCompare(b.checkedInAt))
    }
  ].map((sheet) => ({ ...sheet, rows: sheet.rows.map(toRow) }));
}

export async function checkinWorkbookBlob(session) {
  const workbook = new ExcelJS.Workbook();
  const checked = session.participants.filter((row) => row.checkedInAt).length;
  const info = [
    ['หัวข้อการเช็คชื่อ', session.title],
    ['วันที่', formatThaiInspectionDate(session.sessionDate)],
    ['สร้างโดย', session.createdByName],
    ['รายชื่อ', describeAudience(session)],
    ['สรุป', `เช็คแล้ว ${checked} / ${session.participants.length} คน`]
  ];
  if (session.location) info.splice(2, 0, ['สถานที่', session.location]);

  buildCheckinSheets(session).forEach((sheetData) => {
    const sheet = workbook.addWorksheet(sheetData.name);
    info.forEach((line) => {
      const row = sheet.addRow(line);
      row.getCell(1).font = { bold: true };
    });
    sheet.getRow(1).getCell(2).font = { bold: true, size: 14 };
    sheet.addRow([]);
    const header = sheet.addRow(HEADERS);
    header.font = { bold: true, color: { argb: 'FFFFFFFF' } };
    header.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E6888' } };
    sheetData.rows.forEach((values) => sheet.addRow(values));
    if (!sheetData.rows.length) sheet.addRow(['', '', 'ไม่มีรายชื่อ']);
    WIDTHS.forEach((width, index) => { sheet.getColumn(index + 1).width = width; });
    sheet.getColumn(6).numFmt = 'yyyy-mm-dd hh:mm:ss';
    sheet.views = [{ state: 'frozen', ySplit: header.number }];
  });

  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: XLSX_MIME });
}

/** "เช็คชื่อ_<title>_<date>.xlsx" without characters Windows rejects in file names. */
export function checkinFileName(session) {
  const title = String(session.title || '').replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim()
    .slice(0, 80);
  return `เช็คชื่อ_${title}_${session.sessionDate}.xlsx`;
}
