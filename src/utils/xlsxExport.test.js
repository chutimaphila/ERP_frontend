/* global describe, expect, it */
import ExcelJS from 'exceljs';
import { parseCsv, workbookBlob, XLSX_MIME } from './xlsxExport';

describe('XLSX export', () => {
  it('parses quoted commas, newlines and Thai CSV values', () => {
    expect(parseCsv('\uFEFFทะเบียนรถ,เจ้าของ\r\n"30,1234","บริษัท\nทดสอบ"\r\n'))
      .toEqual([['ทะเบียนรถ', 'เจ้าของ'], ['30,1234', 'บริษัท\nทดสอบ']]);
    expect(() => parseCsv('"unterminated')).toThrow('invalid CSV');
  });

  it('writes a real XLSX workbook and reads its cells back', async () => {
    const blob = await workbookBlob([
      ['ทะเบียนรถ', 'ชื่อ พขร.'], ['30-1234', 'คนขับทดสอบ']
    ], 'ยานพาหนะ');
    expect(blob.type).toBe(XLSX_MIME);
    const bytes = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(new Uint8Array(reader.result));
      reader.onerror = reject;
      reader.readAsArrayBuffer(blob);
    });
    expect(Array.from(bytes.slice(0, 2))).toEqual([0x50, 0x4B]);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(Buffer.from(bytes));
    const sheet = workbook.getWorksheet('ยานพาหนะ');
    expect(sheet.getImages()).toHaveLength(0);
    expect(sheet.getRow(2).getCell(1).value).toBe(1);
    expect(sheet.getRow(1).getCell(2).value).toBe('ทะเบียนรถ');
    expect(sheet.getRow(2).getCell(3).value).toBe('คนขับทดสอบ');
  });
});
