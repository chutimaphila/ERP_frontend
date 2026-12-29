import ExcelJS from 'exceljs';
import { XLSX_MIME, downloadWorkbook } from 'src/utils/xlsxExport';

/**
 * PDF / Excel of a trip sheet (2026-12-16): "จัดการเที่ยววิ่ง" (one day) and "สรุปเที่ยววิ่ง"
 * (the table on screen).
 *
 * A sheet is plain data:
 *   { fileName, company, logoUrl, title, dateText, facts?: [string],
 *     legend?: [{text, background, color}], head: [{text, sub?}],
 *     rows: [[{text, sub?, note?, background?, color?, first?, total?}]] }
 * Excel only: groups?: [{text, span}] = a merged header row above head, head[].width, and
 * a cell with a numeric `value` is written as a number.
 *
 * PDF = a print window (A4 landscape) the browser saves as PDF or prints, like the driver history
 * document: Thai text is drawn by the browser, so it always shows right.
 * Excel = the same table with the same colours.
 */

const escapeHtml = (value) => String(value == null ? '' : value)
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;');

/** A text Excel would read as a formula gets a leading quote. */
const safeCell = (value) => {
  const text = String(value == null ? '' : value);
  return /^\s*[=+@-]/.test(text) ? `'${text}` : text;
};

const absoluteUrl = (url) => {
  if (!url) return null;
  try {
    return new URL(url, window.location.href).href;
  } catch (error) {
    return null;
  }
};

function cellStyle(cell) {
  const styles = [];
  if (cell.background) styles.push(`background:${cell.background}`);
  if (cell.color) styles.push(`color:${cell.color}`);
  return styles.length ? ` style="${styles.join(';')}"` : '';
}

/** The sheet as a whole HTML document for the print window. */
export function sheetHtml(sheet) {
  const logo = absoluteUrl(sheet.logoUrl);
  const head = sheet.head.map((cell, index) => (
    `<th${index === 0 ? ' class="first"' : ''}>${escapeHtml(cell.text)}`
    + `${cell.sub ? `<small>${escapeHtml(cell.sub)}</small>` : ''}</th>`
  )).join('');
  const rows = sheet.rows.map((row) => `<tr>${row.map((cell) => {
    const classes = [cell.first && 'first', cell.total && 'total'].filter(Boolean).join(' ');
    return `<td${classes ? ` class="${classes}"` : ''}${cellStyle(cell)}>`
      + `${cell.sub ? `<small>${escapeHtml(cell.sub)}</small>` : ''}`
      + `<b>${escapeHtml(cell.text)}</b>`
      + `${cell.note ? `<small>${escapeHtml(cell.note)}</small>` : ''}</td>`;
  }).join('')}</tr>`).join('');
  const legend = (sheet.legend || []).map((item) => (
    `<span><i style="background:${item.background}"></i>${escapeHtml(item.text)}</span>`
  )).join('');
  const facts = (sheet.facts || []).map((fact) => `<span>${escapeHtml(fact)}</span>`).join('');
  return `<!DOCTYPE html><html lang="th"><head><meta charset="utf-8"><title>${escapeHtml(sheet.fileName)}</title>
<style>
@page { size: A4 landscape; margin: 10mm; }
* { box-sizing: border-box; -webkit-print-color-adjust: exact; print-color-adjust: exact; }
body { margin: 0; font-family: "Sarabun", "Leelawadee UI", "Tahoma", sans-serif; font-size: 11px; color: #111827; }
.head { display: grid; grid-template-columns: 52mm 1fr 70mm; border: 1px solid #94A3B8; margin-bottom: 6px; }
.head > div { display: flex; align-items: center; justify-content: center; padding: 6px 8px; min-height: 16mm; }
.logo { border-right: 1px solid #94A3B8; }
.logo img { max-width: 100%; max-height: 13mm; }
.logo b { font-size: 18px; }
.title { font-weight: 700; font-size: 14px; text-align: center; }
.date { border-left: 1px solid #94A3B8; font-weight: 700; font-size: 14px; text-decoration: underline; }
.facts span { margin-right: 14px; }
.legend { margin: 4px 0 6px; }
.legend span { margin-right: 12px; white-space: nowrap; }
.legend i { display: inline-block; width: 10px; height: 10px; border: 1px solid #CBD5E1; margin-right: 4px; vertical-align: -1px; }
table { border-collapse: collapse; width: 100%; }
th, td { border: 1px solid #CBD5E1; padding: 3px 4px; text-align: center; vertical-align: middle; }
th { background: #F1F5F9; }
th small, td small { display: block; font-weight: 400; font-size: 9px; }
td b { font-weight: 600; }
.first { text-align: left; white-space: nowrap; }
.total { background: #F8FAFC; font-weight: 700; }
tr { page-break-inside: avoid; }
</style></head><body>
<div class="head"><div class="logo">${logo ? `<img src="${escapeHtml(logo)}" alt="">` : `<b>${escapeHtml(sheet.company)}</b>`}</div>`
    + `<div class="title">${escapeHtml(sheet.title)}</div><div class="date">${escapeHtml(sheet.dateText)}</div></div>
${facts ? `<div class="facts">${facts}</div>` : ''}${legend ? `<div class="legend">${legend}</div>` : ''}
<table><thead><tr>${head}</tr></thead><tbody>${rows}</tbody></table>
</body></html>`;
}

/** Prints a whole HTML document from a hidden frame (save as PDF or print), then removes it. */
export function printHtml(html) {
  const frame = document.createElement('iframe');
  frame.setAttribute('aria-hidden', 'true');
  frame.style.position = 'fixed';
  frame.style.right = '0';
  frame.style.bottom = '0';
  frame.style.width = '0';
  frame.style.height = '0';
  frame.style.border = '0';
  document.body.appendChild(frame);
  const remove = () => window.setTimeout(() => frame.remove(), 1000);
  frame.onload = () => {
    const view = frame.contentWindow;
    if (!view) {
      remove();
      return;
    }
    view.onafterprint = remove;
    view.focus();
    view.print();
  };
  frame.srcdoc = html;
  return frame;
}

/**
 * Opens the browser's print window for the sheet (save as PDF or print) from a hidden frame,
 * once the logo has loaded. The frame is removed afterwards.
 */
export function printSheet(sheet) {
  return printHtml(sheetHtml(sheet));
}


const argb = (hex) => `FF${String(hex || '#FFFFFF').replace('#', '').toUpperCase()}`;
const BORDER = { style: 'thin', color: { argb: 'FFCBD5E1' } };

/** The sheet as an .xlsx Blob: header lines, then the table with each cell's colour. */
export async function sheetWorkbook(sheet) {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('ตาราง', {
    pageSetup: {
      paperSize: 9, orientation: 'landscape', fitToPage: true, fitToWidth: 1, fitToHeight: 0
    }
  });
  const width = sheet.head.length;
  const line = (text, font) => {
    const row = worksheet.addRow([safeCell(text)]);
    if (width > 1) worksheet.mergeCells(row.number, 1, row.number, width);
    row.getCell(1).font = font || {};
    return row;
  };
  line(`${sheet.company} · ${sheet.title}`, { bold: true, size: 14 });
  line(sheet.dateText, { bold: true, underline: true, size: 12 });
  (sheet.facts || []).forEach((fact) => line(fact));
  if ((sheet.legend || []).length) line(sheet.legend.map((item) => item.text).join(' · '), { italic: true, color: { argb: 'FF64748B' } });
  worksheet.addRow([]);

  const headStyle = (row, column) => {
    const cell = row.getCell(column);
    cell.font = { bold: true };
    cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FFF1F5F9' } };
    cell.alignment = { horizontal: 'center', vertical: 'middle', wrapText: true };
    cell.border = {
      top: BORDER, left: BORDER, bottom: BORDER, right: BORDER
    };
  };
  if (sheet.groups) {
    const groupRow = worksheet.addRow([]);
    let column = 1;
    sheet.groups.forEach(({ text, span }) => {
      groupRow.getCell(column).value = safeCell(text);
      for (let index = 0; index < span; index += 1) headStyle(groupRow, column + index);
      if (span > 1) {
        worksheet.mergeCells(groupRow.number, column, groupRow.number, column + span - 1);
      }
      column += span;
    });
  }
  const headRow = worksheet.addRow(sheet.head.map((cell) => safeCell(
    cell.sub ? `${cell.text}\n${cell.sub}` : cell.text
  )));
  sheet.head.forEach((source, index) => headStyle(headRow, index + 1));
  sheet.rows.forEach((cells) => {
    const row = worksheet.addRow(cells.map((cell) => (
      typeof cell.value === 'number' ? cell.value : safeCell([cell.sub, cell.text, cell.note].filter(Boolean).join('\n'))
    )));
    cells.forEach((source, index) => {
      const cell = row.getCell(index + 1);
      cell.alignment = { horizontal: source.first ? 'left' : 'center', vertical: 'middle', wrapText: true };
      cell.border = {
        top: BORDER, left: BORDER, bottom: BORDER, right: BORDER
      };
      if (source.background || source.total) {
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: argb(source.total ? '#F8FAFC' : source.background) } };
      }
      cell.font = { bold: Boolean(source.total), color: { argb: argb(source.color || '#111827') } };
    });
  });
  sheet.head.forEach((cell, index) => {
    worksheet.getColumn(index + 1).width = cell.width || (index === 0 ? 22 : 14);
  });
  const buffer = await workbook.xlsx.writeBuffer();
  return new Blob([buffer], { type: XLSX_MIME });
}

export async function downloadSheetExcel(sheet) {
  const blob = await sheetWorkbook(sheet);
  downloadWorkbook(blob, `${sheet.fileName}.xlsx`);
}
