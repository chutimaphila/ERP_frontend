/* global describe, expect, it */
import ExcelJS from 'exceljs';
import {
  buildCheckinSheets, checkinFileName, checkinWorkbookBlob, toExcelTimestamp
} from './checkinExcel';

const person = (id, name, checkedInAt = null, checkMethod = null) => ({
  id,
  employeeCode: `E00${id}`,
  fullName: name,
  position: 'Driver',
  customerCode: 'CL075',
  factoryName: 'ALPHA',
  checkedInAt,
  checkMethod,
  checkedByName: checkedInAt ? 'Tester' : null
});
const session = {
  title: 'อบรม: ขับขี่/ปลอดภัย',
  sessionDate: '2026-12-19',
  location: null,
  audience: 'driver',
  customerCodes: ['CL075'],
  createdByName: 'IT SUPPORT',
  participants: [
    person(1, 'นายหนึ่ง', '2026-12-19 08:10:05', 'rfid'),
    person(2, 'นายสอง'),
    person(3, 'นายสาม', '2026-12-19 08:01:30', 'manual')
  ]
};

const readWorkbook = async (blob) => {
  const bytes = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(new Uint8Array(reader.result));
    reader.onerror = reject;
    reader.readAsArrayBuffer(blob);
  });
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(Buffer.from(bytes));
  return workbook;
};

describe('check-in Excel export', () => {
  it('splits a round into all, not yet checked and checked (in tap order)', () => {
    const [all, unchecked, checked] = buildCheckinSheets(session);
    expect([all.name, unchecked.name, checked.name]).toEqual(['ทั้งหมด', 'ยังไม่เช็ค', 'เช็คแล้ว']);
    expect(all.rows.map((row) => row[2])).toEqual(['นายหนึ่ง', 'นายสอง', 'นายสาม']);
    expect(unchecked.rows.map((row) => row[2])).toEqual(['นายสอง']);
    expect(checked.rows.map((row) => [row[0], row[2], row[6]]))
      .toEqual([[1, 'นายสาม', 'ติ๊กเอง'], [2, 'นายหนึ่ง', 'RFID']]);
  });

  it('keeps the stored Bangkok wall-clock time as the Excel timestamp', () => {
    expect(toExcelTimestamp('2026-12-19 08:10:05').toISOString()).toBe('2026-12-19T08:10:05.000Z');
    expect(toExcelTimestamp(null)).toBeNull();
  });

  it('writes the round details on top of each sheet and real timestamps', async () => {
    const workbook = await readWorkbook(await checkinWorkbookBlob(session));
    expect(workbook.worksheets.map((sheet) => sheet.name)).toEqual(['ทั้งหมด', 'ยังไม่เช็ค', 'เช็คแล้ว']);
    const sheet = workbook.getWorksheet('เช็คแล้ว');
    expect(sheet.getRow(1).values.slice(1)).toEqual(['หัวข้อการเช็คชื่อ', 'อบรม: ขับขี่/ปลอดภัย']);
    expect(sheet.getRow(2).values.slice(1)).toEqual(['วันที่', '19 ธันวาคม 2026']);
    expect(sheet.getRow(3).values.slice(1)).toEqual(['สร้างโดย', 'IT SUPPORT']);
    expect(sheet.getRow(5).values.slice(1)).toEqual(['สรุป', 'เช็คแล้ว 2 / 3 คน']);
    expect(sheet.getRow(7).getCell(1).value).toBe('ลำดับ');
    const stamp = sheet.getRow(8).getCell(6);
    expect(stamp.value instanceof Date && stamp.value.toISOString()).toBe('2026-12-19T08:01:30.000Z');
    expect(stamp.numFmt).toBe('yyyy-mm-dd hh:mm:ss');
  });

  it('builds a file name Windows accepts', () => {
    expect(checkinFileName(session)).toBe('เช็คชื่อ_อบรม ขับขี่ ปลอดภัย_2026-12-19.xlsx');
  });
});
