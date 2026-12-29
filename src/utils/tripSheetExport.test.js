/* global describe, expect, it, jest */
import ExcelJS from 'exceljs';
import { printSheet, sheetHtml, sheetWorkbook } from './tripSheetExport';

const sheet = {
  fileName: 'เที่ยววิ่ง-AFT-2026-12-15',
  company: 'AFT',
  logoUrl: '/static/factory-logos/aft.png',
  title: 'เอกสารการรับ - ส่งพนักงานสำหรับพนักงานขับรถ',
  dateText: 'วันอังคาร ที่ 15 ธันวาคม 2026',
  facts: ['คนขับ <ทดสอบ>'],
  legend: [{ text: 'สแกนแล้ว', background: '#BBF7D0', color: '#14532D' }],
  head: [{ text: 'รอบเวลา' }, { text: 'AFT01', sub: 'Driver A' }],
  rows: [
    [{ text: 'เข้า 06:30', first: true }, {
      text: '✓ 05:12', sub: 'สาย 1', background: '#BBF7D0', color: '#14532D'
    }],
    [{ text: 'ยืนยันแล้ว', first: true, total: true }, { text: '=1/1', total: true }]
  ]
};

const readBlob = (blob) => new Promise((resolve) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.readAsArrayBuffer(blob);
});

describe('tripSheetExport', () => {
  it('builds an A4 landscape page with the header, colours and escaped text', () => {
    const html = sheetHtml(sheet);
    expect(html).toContain('size: A4 landscape');
    expect(html).toContain('<title>เที่ยววิ่ง-AFT-2026-12-15</title>');
    expect(html).toMatch(/<img src="http:\/\/localhost\/static\/factory-logos\/aft\.png"/);
    expect(html).toContain('วันอังคาร ที่ 15 ธันวาคม 2026');
    expect(html).toContain('style="background:#BBF7D0;color:#14532D"');
    expect(html).toContain('คนขับ &lt;ทดสอบ&gt;');
    expect(html).not.toContain('<ทดสอบ>');
  });

  it('writes the factory name when there is no logo', () => {
    expect(sheetHtml({ ...sheet, logoUrl: null })).toContain('<div class="logo"><b>AFT</b></div>');
  });

  it('prints from a hidden frame', () => {
    const frame = printSheet(sheet);
    expect(frame.parentNode).toBe(document.body);
    expect(frame.srcdoc).toContain('AFT01');
    const print = jest.fn();
    Object.defineProperty(frame, 'contentWindow', { value: { focus: jest.fn(), print } });
    frame.onload();
    expect(print).toHaveBeenCalledTimes(1);
    frame.remove();
  });

  it('builds an Excel sheet with the same cells and colours, formulas neutralised', async () => {
    const blob = await sheetWorkbook(sheet);
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await readBlob(blob));
    const worksheet = workbook.getWorksheet('ตาราง');
    const values = [];
    worksheet.eachRow((row) => values.push(row.values.slice(1)));
    expect(values[0][0]).toBe('AFT · เอกสารการรับ - ส่งพนักงานสำหรับพนักงานขับรถ');
    expect(values[1][0]).toBe('วันอังคาร ที่ 15 ธันวาคม 2026');
    const headIndex = values.findIndex((row) => row[0] === 'รอบเวลา');
    expect(values[headIndex][1]).toBe('AFT01\nDriver A');
    expect(values[headIndex + 1]).toEqual(['เข้า 06:30', 'สาย 1\n✓ 05:12']);
    expect(values[headIndex + 2][1]).toBe("'=1/1");
    let scanned = null;
    worksheet.eachRow((row) => { if (row.getCell(1).value === 'เข้า 06:30') scanned = row.getCell(2); });
    expect(scanned.fill.fgColor.argb).toBe('FFBBF7D0');
  });

  it('merges group headers and writes numbers as numbers', async () => {
    const blob = await sheetWorkbook({
      ...sheet,
      facts: [],
      legend: [],
      groups: [{ text: '', span: 1 }, { text: '28-12-26', span: 2 }],
      head: [{ text: 'สายรถ', width: 30 }, { text: 'วางบิล' }, { text: 'ผลลัพธ์' }],
      rows: [[{ text: 'สาย 1', first: true }, { value: 2 }, { value: -1 }]]
    });
    const workbook = new ExcelJS.Workbook();
    await workbook.xlsx.load(await readBlob(blob));
    const worksheet = workbook.getWorksheet('ตาราง');
    // title, date, empty line, groups, head, first row
    expect(worksheet.getCell('B4').value).toBe('28-12-26');
    expect(worksheet.getCell('C4').master.address).toBe('B4');
    expect(worksheet.getCell('B5').value).toBe('วางบิล');
    expect([worksheet.getCell('B6').value, worksheet.getCell('C6').value]).toEqual([2, -1]);
    expect(worksheet.getColumn(1).width).toBe(30);
  });
});
