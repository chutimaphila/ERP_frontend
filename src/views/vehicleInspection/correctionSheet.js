import ExcelJS from 'exceljs';
import { XLSX_MIME } from 'src/utils/xlsxExport';
import { INSPECTION_CHECKLIST_ITEMS } from './inspectionChecklist';
import { THAI_MONTH_NAMES, formatThaiInspectionDate } from './vehicleInspectionDateUtils';
import { VEHICLE_GROUP_LABELS } from './planUtils';

export const FORM_TYPES = ['BUS', 'MINIBUS', 'VAN'];

const escapeHtml = (value) => String(value == null ? '' : value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const itemLabel = (itemNo) => {
  const item = INSPECTION_CHECKLIST_ITEMS.find((candidate) => candidate.id === itemNo);
  return item ? item.label : `ข้อ ${itemNo}`;
};

/** "รายการที่ต้องแก้ไข": failed items (with the inspector's note) and Additions. */
export function findingsText(entry) {
  const items = (entry.failedItems || []).map((item) => (
    item.description ? `${itemLabel(item.itemNo)} (${item.description})` : itemLabel(item.itemNo)
  ));
  const additions = (entry.additions || []).map((addition) => (
    addition.description ? `${addition.name} (${addition.description})` : addition.name
  ));
  return [...items, ...additions].join(', ');
}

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

function sheetBody(sheet) {
  const tick = (on) => (on ? '/' : '');
  const rows = sheet.rows.map((row) => `<tr>
<td class="c">${row.no}</td><td class="c">${escapeHtml(row.plate)}</td><td class="c">${escapeHtml(row.vehicleCode)}</td>
${FORM_TYPES.map((type) => `<td class="c">${tick(row.formType === type)}</td>`).join('')}
<td class="c">${tick(row.passed)}</td><td class="c">${tick(!row.passed)}</td>
<td class="${row.fixed ? 'fixed' : ''}">${escapeHtml(row.findings)}${row.fixed ? ' (แก้ไขแล้ว)' : ''}</td>
<td class="c">${escapeHtml(row.reinspectionDate)}</td></tr>`).join('');
  return `<section>
<h1>${escapeHtml(sheet.title)}</h1>
<div class="meta"><span>ตรวจประจำเดือน ${escapeHtml(sheet.monthText)}</span><span>ครั้งที่ ${sheet.roundNumber}</span>
<span>วันที่เข้าตรวจ ${escapeHtml(sheet.dateText)}</span><span>โรงงาน ${escapeHtml(sheet.factory)}</span></div>
<table><thead>
<tr><th rowspan="2" style="width:9mm">ลำดับที่</th><th rowspan="2" style="width:24mm">ทะเบียน</th><th rowspan="2" style="width:14mm">No.</th>
<th colspan="3">ประเภทรถ</th><th colspan="2">ผลการตรวจ</th><th rowspan="2">รายการที่ต้องแก้ไข</th><th rowspan="2" style="width:24mm">กำหนดเข้าตรวจใหม่</th></tr>
<tr>${FORM_TYPES.map((type) => `<th class="v">${type}</th>`).join('')}<th class="v">ผ่าน</th><th class="v">ไม่ผ่าน</th></tr>
</thead><tbody>${rows}</tbody></table>
<div class="foot"><table class="sign"><tr><td></td><td></td><td></td></tr>
<tr><th>ผู้ตรวจสอบ</th><th>ผู้รับทราบ</th><th>ผู้อนุมัติ</th></tr>
<tr><td>Maintenance</td><td>OP</td><td>หัวหน้าแผนก Maintenance</td></tr></table><div class="code">F-MA-008</div></div>
</section>`;
}

export function correctionSheetsHtml(sheets) {
  return `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>F-MA-008</title>
<style>
@page { size: A4 portrait; margin: 10mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Sarabun", "Leelawadee UI", "Tahoma", sans-serif; font-size: 11px; color: #111; }
section { page-break-after: always; }
section:last-child { page-break-after: auto; }
h1 { text-align: center; font-size: 16px; margin: 0 0 8px; }
.meta { display: grid; grid-template-columns: 1fr 1fr; row-gap: 4px; margin-bottom: 6px; }
table { width: 100%; border-collapse: collapse; }
th, td { border: 1px solid #111; padding: 3px 4px; vertical-align: middle; }
thead th { background: #e5e7eb; }
th.v { writing-mode: vertical-rl; transform: rotate(180deg); width: 6mm; height: 16mm; font-weight: 400; }
td.c { text-align: center; }
td.fixed { text-decoration: underline; }
tr { page-break-inside: avoid; }
.foot { display: flex; justify-content: flex-end; align-items: flex-end; margin-top: 10px; }
.sign { width: 120mm; }
.sign td, .sign th { text-align: center; width: 40mm; }
.sign tr:first-child td { height: 16mm; }
.code { margin-left: 8px; }
</style></head><body>${sheets.map(sheetBody).join('')}</body></html>`;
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
