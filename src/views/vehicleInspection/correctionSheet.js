import ExcelJS from 'exceljs';
import { XLSX_MIME } from 'src/utils/xlsxExport';
import { INSPECTION_CHECKLIST_ITEMS } from './inspectionChecklist';
import { THAI_MONTH_NAMES, formatThaiInspectionDate } from './vehicleInspectionDateUtils';
import { VEHICLE_GROUP_LABELS } from './planUtils';

export const FORM_TYPES = ['BUS', 'MINIBUS', 'VAN'];

const itemLabel = (itemNo) => {
  const item = INSPECTION_CHECKLIST_ITEMS.find((candidate) => candidate.id === itemNo);
  return item ? item.label : `ข้อ ${itemNo}`;
};

/** "รายการที่ต้องแก้ไข": failed items (with the inspector's note), then Additions. */
export function findingsList(entry) {
  const items = (entry.failedItems || []).map((item) => (
    item.description ? `${itemLabel(item.itemNo)} (${item.description})` : itemLabel(item.itemNo)
  ));
  const additions = (entry.additions || []).map((addition) => (
    addition.description ? `${addition.name} (${addition.description})` : addition.name
  ));
  return [...items, ...additions];
}

export const findingsText = (entry) => findingsList(entry).join(', ');

/**
 * F-MA-008 "สรุปบันทึกการตรวจรถ…": one sheet per factory and inspection date of a round, every
 * first
 * inspection (passed ones too). A finding counts as fixed when the newest correction entry passed.
 * entries: GET /inspections?roundId=&firstOnly=1&findings=1.
 */
export function buildCorrectionSheets(entries, round, vehicleGroup) {
  const groups = new Map();
  entries.filter((entry) => !entry.isCorrection).forEach((entry) => {
    const key = `${entry.customerCode || ''}|${entry.inspectionDate}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(entry);
  });
  return [...groups.values()]
    .map((group) => {
      const first = group[0];
      return {
        title: `สรุปบันทึกการตรวจ${VEHICLE_GROUP_LABELS[vehicleGroup] || ''}`,
        monthText: `${THAI_MONTH_NAMES[round.month - 1] || ''} ${round.year}`,
        roundNumber: round.roundNumber,
        dateText: formatThaiInspectionDate(first.inspectionDate),
        date: first.inspectionDate,
        factory: first.customerShortName || first.customerFactory || first.customerCode || 'ไม่ระบุโรงงาน',
        rows: group
          .sort((a, b) => String(a.vehicleCode || '').localeCompare(String(b.vehicleCode || ''), 'th', { numeric: true })
            || a.registrationPlate.localeCompare(b.registrationPlate, 'th'))
          .map((entry, index) => ({
            no: index + 1,
            plate: entry.registrationPlate,
            vehicleCode: entry.vehicleCode || '',
            formType: entry.formType,
            passed: entry.status === 'PASSED',
            findings: entry.status === 'PASSED' ? '' : findingsText(entry),
            fixed: Boolean(entry.latestCorrection && entry.latestCorrection.status === 'PASSED'),
            reinspectionDate: entry.reinspectionDate ? formatThaiInspectionDate(entry.reinspectionDate) : ''
          }))
      };
    })
    .sort((a, b) => a.date.localeCompare(b.date) || a.factory.localeCompare(b.factory, 'th'));
}

/** One worksheet per F-MA-008 sheet; header lines, then the table. */
export async function correctionWorkbookBlob(sheets) {
  const workbook = new ExcelJS.Workbook();
  const used = new Set();
  sheets.forEach((sheet) => {
    let name = `${sheet.date} ${sheet.factory}`.replace(/[\\/?*[\]:]/g, ' ').slice(0, 28);
    while (used.has(name)) name = `${name.slice(0, 26)}_${used.size}`;
    used.add(name);
    const ws = workbook.addWorksheet(name);
    ws.addRow([sheet.title]).font = { bold: true, size: 14 };
    ws.addRow([`ตรวจประจำเดือน ${sheet.monthText}`, '', '', '', `ครั้งที่ ${sheet.roundNumber}`]);
    ws.addRow([`วันที่เข้าตรวจ ${sheet.dateText}`, '', '', '', `โรงงาน ${sheet.factory}`]);
    const header = ws.addRow(['ลำดับที่', 'ทะเบียน', 'No.', ...FORM_TYPES, 'ผ่าน', 'ไม่ผ่าน', 'รายการที่ต้องแก้ไข', 'กำหนดเข้าตรวจใหม่']);
    header.font = { bold: true };
    sheet.rows.forEach((row) => {
      ws.addRow([
        row.no, row.plate, row.vehicleCode, ...FORM_TYPES.map((type) => (row.formType === type ? '/' : '')),
        row.passed ? '/' : '', row.passed ? '' : '/',
        row.fixed ? `${row.findings} (แก้ไขแล้ว)` : row.findings, row.reinspectionDate
      ]);
    });
    [8, 14, 10, 8, 9, 8, 7, 8, 60, 18].forEach((width, index) => {
      ws.getColumn(index + 1).width = width;
    });
    ws.getColumn(9).alignment = { wrapText: true, vertical: 'top' };
  });
  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: XLSX_MIME });
}
