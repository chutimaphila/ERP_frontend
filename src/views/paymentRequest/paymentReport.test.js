/* global describe, expect, it */
import ExcelJS from 'exceljs';
import { reportHtml, reportWorkbook } from './paymentReport';

const PNG = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==';
const row = (extra) => ({
  requestNo: 'PR-2026-0001',
  pvNo: 'PV-2026-0001',
  title: 'ค่าบูธ <b>',
  ownerName: 'ผู้เบิก สมมติ',
  department: 'Safety',
  payMethod: 'transfer',
  withheld: '46.41',
  amount: '1500.50',
  paidAt: '2026-12-28 10:00:00',
  ...extra
});
const report = {
  period: '2026-12-28',
  rows: [row(), row({
    requestNo: 'PR-2026-0002', pvNo: null, withheld: '0.00', amount: '500.00'
  })],
  totalWithheld: '46.41',
  total: '2000.50',
  signers: [{
    part: 'accountant', isSelf: true, name: 'ผู้จ่าย สมมติ', position: 'Staff', requests: 2, signature: null
  }, {
    part: 'approver',
    isSelf: false,
    name: 'ผู้อนุมัติ สมมติ',
    position: 'General Manager',
    requests: 2,
    signature: { image: PNG, width: 1, height: 1 }
  }]
};

const readBytes = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(Buffer.from(reader.result));
  reader.onerror = reject;
  reader.readAsArrayBuffer(blob);
});

describe('paymentReport', () => {
  it('prints both logos, every PV number, the total and the stored signature', () => {
    const page = new DOMParser().parseFromString(reportHtml(report), 'text/html');
    const [left, right] = Array.from(page.querySelectorAll('.logos img')).map(({ src }) => src);
    expect(left).toContain('/static/Khungpattana-Transport-color-with-name.png');
    expect(right).toContain('/static/KPN-Logistics-color.png');
    expect(page.querySelector('tbody').textContent).toContain('PV-2026-0001');
    expect(page.querySelector('tbody').textContent).toContain('ค่าบูธ <b>'); // text, not markup
    expect(page.querySelector('.total').textContent).toBe('รวมทั้งสิ้น 2 รายการ46.412,000.50');
    const signers = Array.from(page.querySelectorAll('.signer'));
    expect(signers.map((box) => Boolean(box.querySelector('img')))).toEqual([false, true]);
    expect(signers[1].querySelector('img').getAttribute('src')).toBe(PNG);
    expect(signers[1].textContent).toContain('ผู้อนุมัติ สมมติ');
  });

  it('writes amounts as numbers and ends at the total, without signatures', async () => {
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await readBytes(await reportWorkbook(report)));
    const sheet = book.worksheets[0];
    expect(sheet.getCell('B5').value).toBe('PV-2026-0001');
    expect(sheet.getCell('H5').value).toBe(46.41);
    expect(sheet.getCell('I5').value).toBe(1500.5);
    expect(sheet.getCell('A7').value).toBe('รวมทั้งสิ้น 2 รายการ');
    expect(sheet.getCell('H7').value).toBe(46.41);
    expect(sheet.getCell('I7').value).toBe(2000.5);
    expect(sheet.getImages()).toHaveLength(0);
    expect(sheet.rowCount).toBe(7);
  });

  it('names the month and shows the day of every payment in a monthly report', async () => {
    const monthly = { ...report, period: '2026-12' };
    const page = new DOMParser().parseFromString(reportHtml(monthly), 'text/html');
    expect(page.querySelector('h1').textContent).toBe('รายงานสรุปการจ่ายเงินรายเดือน');
    expect(page.querySelector('.date').textContent).toBe('ประจำเดือนธันวาคม 2026');
    expect(page.querySelector('tbody tr').children[1].textContent).toBe('28 ธ.ค. 2026');
    expect(page.querySelector('.total td').colSpan).toBe(8);
    const book = new ExcelJS.Workbook();
    await book.xlsx.load(await readBytes(await reportWorkbook(monthly)));
    expect(book.worksheets[0].getCell('B5').value).toBe('28 ธ.ค. 2026');
    expect(book.worksheets[0].getCell('J7').value).toBe(2000.5);
  });
});
