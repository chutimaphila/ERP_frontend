import ExcelJS from 'exceljs';
import { XLSX_MIME } from 'src/utils/xlsxExport';
import { THAI_MONTH_NAMES } from '../vehicleInspection/vehicleInspectionDateUtils';
import { PAY_METHODS, dateText, money } from './paymentRequestUtils';

// [label, value, Excel width, class in the PDF]
const COLUMNS = [
  ['ลำดับ', (row, index) => index + 1, 7, 'center'],
  ['เลข PV', ({ pvNo }) => pvNo || '-', 18, 'code'],
  ['เลขที่ใบเบิก', ({ requestNo }) => requestNo, 16, 'code'],
  ['เรื่อง', ({ title }) => title, 38, ''],
  ['ผู้เบิก', ({ ownerName }) => ownerName, 24, ''],
  ['แผนก', ({ department }) => department, 18, ''],
  ['วิธีจ่าย', ({ payMethod }) => PAY_METHODS[payMethod] || '-', 15, 'center'],
  ['หัก ณ ที่จ่าย (บาท)', ({ withheld }) => withheld, 18, 'number'],
  ['ยอดที่จ่าย (บาท)', ({ amount }) => amount, 18, 'number']
];
const PAID_ON = ['วันที่จ่าย', ({ paidAt }) => dateText(paidAt), 15, 'code'];
export const PARTS = {
  accountant: { label: 'ผู้เตรียมจ่าย', did: 'ทำจ่าย' },
  approver: { label: 'ผู้อนุมัติ', did: 'อนุมัติ' }
};
const LOGOS = ['Khungpattana-Transport-color-with-name.png', 'KPN-Logistics-color.png'];

/** "2026-12" is a month, "2026-12-28" a day. */
export const isMonthly = ({ period }) => period.length === 7;
export const reportFileName = ({ period }) => `รายงานการจ่าย_${period}`;

const columnsOf = (report) => (
  isMonthly(report) ? [COLUMNS[0], PAID_ON, ...COLUMNS.slice(1)] : COLUMNS
);
const titleOf = (report) => `รายงานสรุปการจ่ายเงิน${isMonthly(report) ? 'รายเดือน' : 'รายวัน'}`;
const periodText = (report) => (isMonthly(report)
  ? `ประจำเดือน${THAI_MONTH_NAMES[Number(report.period.slice(5)) - 1]} ${report.period.slice(0, 4)}`
  : `ประจำวันที่ ${dateText(report.period)}`);

const escapeHtml = (value) => String(value == null ? '' : value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

const didText = ({ part, requests }) => `${PARTS[part].did}ในระบบ ${requests} รายการ`;

/** The report as a whole A4 page for the print window (save as PDF). */
export function reportHtml(report) {
  const [left, right] = LOGOS.map((name) => (
    new URL(`${process.env.PUBLIC_URL || ''}/static/${name}`, window.location.origin).href
  ));
  const columns = columnsOf(report);
  const rows = report.rows.map((row, index) => (
    `<tr>${columns.map(([, value, , name]) => (
      `<td class="${name}">${escapeHtml(name === 'number' ? money(value(row)) : value(row, index))}</td>`
    )).join('')}</tr>`
  )).join('');
  const signers = report.signers.map((person) => (
    `<div class="signer"><div class="mark">${person.signature
      ? `<img src="${escapeHtml(person.signature.image)}" alt="">` : ''}</div>`
    + `<div class="line">(${escapeHtml(person.name)})</div>`
    + `<div>${escapeHtml(person.position || '')}</div><b>${PARTS[person.part].label}</b>`
    + `<small>${didText(person)}</small></div>`
  )).join('');
  return `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>${escapeHtml(reportFileName(report))}</title>
<style>
@page { size: A4 ${isMonthly(report) ? 'landscape' : 'portrait'}; margin: 12mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: "Sarabun", "Leelawadee UI", "Tahoma", sans-serif; font-size: 12px; color: #111827; }
.logos { display: flex; justify-content: space-between; align-items: flex-start; }
.logos img:first-child { height: 21mm; }
.logos img:last-child { width: 74mm; }
h1 { margin: 5mm 0 1mm; font-size: 19px; text-align: center; }
.date { margin-bottom: 5mm; text-align: center; font-size: 14px; }
table { border-collapse: collapse; width: 100%; }
th, td { border: 1px solid #94A3B8; padding: 5px 6px; text-align: left; vertical-align: top; overflow-wrap: break-word; }
th { background: #1E6888; color: #FFFFFF; text-align: center; white-space: nowrap; font-size: 11px; }
td.center { text-align: center; }
td.code { white-space: nowrap; }
td.number { text-align: right; white-space: nowrap; }
.total td { background: #E8F1F5; font-weight: 700; font-size: 14px; text-align: right; }
tr { page-break-inside: avoid; }
.signers { display: flex; flex-wrap: wrap; justify-content: space-around; margin-top: 12mm; }
.signer { width: 45%; margin-bottom: 8mm; text-align: center; page-break-inside: avoid; line-height: 1.6; }
.mark { height: 20mm; display: flex; align-items: flex-end; justify-content: center; }
.mark img { max-width: 60mm; max-height: 19mm; }
.line { margin: 0 auto; width: 65mm; border-top: 1px dotted #475569; padding-top: 3px; }
.signer b, .signer small { display: block; }
.signer small { color: #64748B; }
@media screen { body { padding: 12mm; } }
</style></head><body>
<div class="logos"><img src="${escapeHtml(left)}" alt=""><img src="${escapeHtml(right)}" alt=""></div>
<h1>${titleOf(report)}</h1><div class="date">${escapeHtml(periodText(report))}</div>
<table><thead><tr>${columns.map(([label]) => `<th>${label}</th>`).join('')}</tr></thead><tbody>${rows}
<tr class="total"><td colspan="${columns.length - 2}">รวมทั้งสิ้น ${report.rows.length} รายการ</td><td class="number">${money(report.totalWithheld)}</td><td class="number">${money(report.total)}</td></tr>
</tbody></table><div class="signers">${signers}</div>
</body></html>`;
}

/** The same report as an .xlsx Blob; amounts are numbers, signatures are pictures. */
export async function reportWorkbook(report) {
  const columns = columnsOf(report);
  const last = columns.length;
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('รายงานการจ่าย', {
    pageSetup: {
      paperSize: 9,
      orientation: isMonthly(report) ? 'landscape' : 'portrait',
      fitToPage: true,
      fitToWidth: 1,
      fitToHeight: 0
    }
  });
  columns.forEach(([, , width], index) => {
    sheet.getColumn(index + 1).width = width;
  });
  const wide = (text, font, from = 1, to = last) => {
    const row = sheet.addRow([]);
    sheet.mergeCells(row.number, from, row.number, to);
    Object.assign(row.getCell(from), { value: text, font, alignment: { horizontal: 'center' } });
  };
  wide(titleOf(report), { bold: true, size: 16 });
  wide(periodText(report), { size: 12 });
  sheet.addRow([]);
  const line = { style: 'thin', color: { argb: 'FF94A3B8' } };
  const addTableRow = (values, font, fill) => {
    const row = sheet.addRow(values);
    columns.forEach((column, index) => {
      const cell = row.getCell(index + 1);
      cell.border = {
        top: line, left: line, bottom: line, right: line
      };
      cell.alignment = { vertical: 'top', wrapText: true };
      if (font) cell.font = font;
      if (fill) cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: fill } };
    });
    [last - 1, last].forEach((column) => { row.getCell(column).numFmt = '#,##0.00'; });
    return row;
  };
  addTableRow(columns.map(([label]) => label), { bold: true, color: { argb: 'FFFFFFFF' } }, 'FF1E6888');
  report.rows.forEach((row, index) => (
    addTableRow(columns.map(([, value, , name]) => (
      name === 'number' ? Number(value(row)) : value(row, index)
    )))
  ));
  const total = addTableRow([`รวมทั้งสิ้น ${report.rows.length} รายการ`], { bold: true }, 'FFE8F1F5');
  total.getCell(last - 1).value = Number(report.totalWithheld);
  total.getCell(last).value = Number(report.total);
  sheet.mergeCells(total.number, 1, total.number, last - 2);
  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: XLSX_MIME });
}
