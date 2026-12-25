import ExcelJS from 'exceljs';
import { XLSX_MIME, downloadWorkbook } from 'src/utils/xlsxExport';

export default async function downloadFuelExcel(rows, fileName) {
  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet('น้ำมัน');
  sheet.addRows(rows);
  sheet.getRow(1).font = { bold: true, color: { argb: 'FFFFFFFF' } };
  sheet.getRow(1).fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'FF1E6888' } };
  for (let index = 1; index <= sheet.columnCount; index += 1) {
    sheet.getColumn(index).width = index === 8 ? 28 : 16;
  }
  const buffer = await workbook.xlsx.writeBuffer();
  downloadWorkbook(new Blob([buffer], { type: XLSX_MIME }), fileName);
}
