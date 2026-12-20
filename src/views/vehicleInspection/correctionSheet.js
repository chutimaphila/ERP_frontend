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

/**
 * F-MA-003 Rev.05 "ตารางตรวจเช็คยานพาหนะ" of one entry (GET /inspection), same layout as the
 * on-screen template. Driver name and licence type are not recorded, so they stay blank lines.
 */
export function inspectionSheetHtml(entry) {
  const tick = (on) => (on ? '✓' : '');
  const box = (on, label) => `<span class="box">${on ? '☑' : '☐'} ${label}</span>`;
  const itemsByNo = new Map((entry.items || []).map((item) => [item.itemNo, item]));
  const rows = INSPECTION_CHECKLIST_ITEMS.map((item) => {
    const result = itemsByNo.get(item.id) || {};
    const remark = [result.problemType, result.description].filter(Boolean).join(': ');
    return `<tr><td class="c">${item.id}</td><td>${escapeHtml(item.label)}</td>
<td class="c">${tick(result.result === 'PASS')}</td><td class="c">${tick(result.result === 'FAIL')}</td><td>${escapeHtml(remark)}</td></tr>`;
  }).join('');
  const additions = entry.additions || [];
  const lines = Math.max(4, additions.length);
  const additionRows = Array.from({ length: lines }, (_, index) => {
    const addition = additions[index];
    const text = addition ? [addition.name, addition.description].filter(Boolean).join(' — ') : '';
    return `<tr>${index === 0 ? `<th rowspan="${lines}">Addition</th>` : ''}<td colspan="4">${escapeHtml(text)}</td></tr>`;
  }).join('');
  const field = (label, value) => `<div><b>${label}</b> <span class="line">${escapeHtml(value)}</span></div>`;
  return `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>F-MA-003 ${escapeHtml(entry.registrationPlate)}</title>
<style>
@page { size: A4 portrait; margin: 10mm; }
* { box-sizing: border-box; }
body { margin: 0; font-family: "Sarabun", "Leelawadee UI", "Tahoma", sans-serif; font-size: 11px; color: #111; }
h1 { text-align: center; font-size: 16px; margin: 0 0 8px; }
.fields { display: grid; grid-template-columns: 1fr 1fr; row-gap: 6px; column-gap: 12px; margin-bottom: 6px; }
.line { display: inline-block; min-width: 60%; border-bottom: 1px dotted #111; }
.types, .summary { margin: 6px 0; }
.box { margin-right: 18px; }
table { width: 100%; border-collapse: collapse; }
th, td { border: 1px solid #111; padding: 2px 4px; vertical-align: middle; }
thead th { background: #e5e7eb; }
td.c { text-align: center; width: 12mm; }
tr { page-break-inside: avoid; }
.sign { display: flex; justify-content: space-around; margin-top: 18px; text-align: center; }
.sign div { width: 60mm; }
.sign .l { border-bottom: 1px solid #111; height: 14mm; margin-bottom: 4px; }
.code { text-align: right; margin-top: 8px; }
</style></head><body>
<h1>ตารางตรวจเช็คยานพาหนะ</h1>
<div class="fields">
${field('ชื่อ พขร.', '')}${field('วันที่', formatThaiInspectionDate(entry.inspectionDate))}
${field('ชื่อบริษัทที่วิ่งงาน', entry.customerShortName || entry.customerFactory || entry.customerCode || '')}${field('ทะเบียน', entry.registrationPlate)}
${field('ประเภทใบขับขี่', '')}${field('เลขไมล์', entry.mileage === null || entry.mileage === undefined ? '' : String(entry.mileage))}
</div>
<div class="types">${box(entry.formType === 'BUS', 'Bus')}${box(entry.formType === 'VAN', 'Van')}${box(entry.formType === 'MINIBUS', 'Minibus')}</div>
<table><thead><tr><th>ที่</th><th>รายการ</th><th>ผ่าน</th><th>ไม่ผ่าน</th><th style="width:60mm">หมายเหตุ</th></tr></thead>
<tbody>${rows}${additionRows}</tbody></table>
<div class="summary">${box(entry.status === 'PASSED', 'ผ่าน')}${box(entry.status !== 'PASSED', 'ไม่ผ่าน')}${entry.reinspectionDate ? ` นัดตรวจใหม่ ${escapeHtml(formatThaiInspectionDate(entry.reinspectionDate))}` : ''}</div>
${entry.remarks ? `<div>หมายเหตุ: ${escapeHtml(entry.remarks)}</div>` : ''}
<div class="sign"><div><div class="l"></div>ผู้ตรวจ<br>${escapeHtml(entry.recordedBy || '')}</div><div><div class="l"></div>ผู้รับทราบ/อนุมัติ</div></div>
<div class="code">F-MA-003 Rev.05</div>
</body></html>`;
}
