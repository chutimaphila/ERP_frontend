/* global describe, expect, it */
import {
  buildCorrectionSheets, findingsText
} from './correctionSheet';
import { drawF003, drawF008 } from './inspectionPdf';
import { companyLabel, historyExportRows } from './historyUtils';
import { sortAppointmentsForDayList } from './planUtils';

/** Canvas stand-in that records the drawn text (jsdom has no canvas). */
function fakeCanvases() {
  const texts = [];
  const context = new Proxy({
    // Thai vowels and tone marks above or below take no width
    measureText: (value) => ({
      width: String(value).replace(/[\u0E31\u0E34-\u0E3A\u0E47-\u0E4E]/g, '').length * 5.5
    }),
    fillText: (value) => texts.push(String(value))
  }, { get: (target, key) => (key in target ? target[key] : () => {}) });
  return { texts, create: () => ({ getContext: () => context }) };
}

const entry = (overrides) => ({
  id: 1,
  isCorrection: false,
  registrationPlate: 'SYN 1',
  vehicleCode: 'U02',
  customerCode: 'SYA',
  customerShortName: 'Factory A',
  formType: 'VAN',
  inspectionDate: '2026-12-02',
  status: 'PASSED',
  reinspectionDate: null,
  failedItems: [],
  additions: [],
  latestCorrection: null,
  ...overrides
});

describe('F-MA-008 correction sheet', () => {
  it('groups by factory and date, sorts by vehicle number, and marks fixed findings', () => {
    const sheets = buildCorrectionSheets([
      entry({ id: 1, vehicleCode: 'U10' }),
      entry({
        id: 2,
        vehicleCode: 'U02',
        status: 'PENDING_CORRECTION',
        reinspectionDate: '2026-12-20',
        failedItems: [{ itemNo: 3, description: 'ไม่เย็น' }],
        additions: [{ name: '<ถังดับเพลิง>', description: '' }],
        latestCorrection: { status: 'PASSED' }
      }),
      entry({ id: 3, customerCode: 'SYB', customerShortName: 'Factory B' }),
      entry({ id: 4, isCorrection: true })
    ], { month: 12, year: 2026, roundNumber: 4 }, 'subcontract');

    expect(sheets).toHaveLength(2);
    expect(sheets[0]).toMatchObject({
      title: 'สรุปบันทึกการตรวจรถร่วม', monthText: 'ธันวาคม 2026', roundNumber: 4, factory: 'Factory A'
    });
    expect(sheets[0].rows.map((row) => row.vehicleCode)).toEqual(['U02', 'U10']);
    expect(sheets[0].rows[0]).toMatchObject({ passed: false, fixed: true, findings: 'ระบบแอร์ (ไม่เย็น), <ถังดับเพลิง>' });
    expect(sheets[0].rows[1]).toMatchObject({ passed: true, findings: '' });

    const canvas = fakeCanvases();
    expect(drawF008(sheets, canvas.create)).toHaveLength(2);
    const drawn = canvas.texts.join('');
    expect(drawn).toContain('<ถังดับเพลิง>');
    expect(drawn).toContain('(แก้ไขแล้ว)');
    expect(drawn).toContain('F-MA-008');
  });

  it('lists failed items before additions', () => {
    expect(findingsText({ failedItems: [{ itemNo: 99 }], additions: [{ name: 'Seat', description: 'Torn' }] }))
      .toBe('ข้อ 99, Seat (Torn)');
  });
});

describe('F-MA-003 inspection sheet', () => {
  it('ticks each item and lists Additions on one A4 page', () => {
    const items = Array.from({ length: 32 }, (_, index) => (index === 2
      ? {
        itemNo: 3, result: 'FAIL', problemType: 'ชำรุด', description: 'ไฟ'
      }
      : { itemNo: index + 1, result: 'PASS' }));
    const canvas = fakeCanvases();
    const pages = drawF003({
      registrationPlate: '30-1234',
      customerShortName: 'KMCT',
      formType: 'VAN',
      inspectionDate: '2026-12-02',
      mileage: 1200,
      status: 'PENDING_CORRECTION',
      reinspectionDate: '2026-12-10',
      recordedBy: 'Staff A',
      driverName: 'Driver A',
      drivingLicenseType: 'ท.2',
      items,
      additions: [{ name: 'กระจก', description: 'ร้าว' }]
    }, canvas.create);
    const drawn = canvas.texts.join('|');
    expect(pages).toHaveLength(1);
    expect(drawn).toContain('F-MA-003 Rev.05');
    expect(drawn).toContain('ชำรุด: ไฟ');
    expect(drawn).toContain('กระจก — ร้าว');
    ['Staff A', 'Driver A', 'ท.2'].forEach((text) => expect(drawn).toContain(text));
    // 32 item ticks, plus the Van box and the "not passed" box
    expect(canvas.texts.filter((value) => value === '✓')).toHaveLength(34);
  });
});

describe('signatures', () => {
  it('places each signed box on the sheet, and none when unsigned', () => {
    const images = [];
    const context = new Proxy({
      measureText: () => ({ width: 10 }),
      drawImage: (image) => images.push(image)
    }, { get: (target, key) => (key in target ? target[key] : () => {}) });
    const sheets = buildCorrectionSheets([entry({})], { month: 12, year: 2026, roundNumber: 1 }, 'subcontract');
    const create = () => ({ getContext: () => context });
    drawF008(sheets, create, null);
    expect(images).toHaveLength(0);
    const signed = { width: 300, height: 100 };
    drawF008(sheets, create, null, { checker: signed, approver: signed });
    expect(images).toHaveLength(2);
  });
});

describe('historyExportRows', () => {
  it('gives one row per vehicle with the result and the dates that apply', () => {
    const rows = historyExportRows([
      entry({ id: 1 }),
      entry({
        id: 2,
        status: 'PENDING_CORRECTION',
        reinspectionDate: '2026-12-20',
        failedItems: [{ itemNo: 3, description: 'ไม่เย็น' }]
      }),
      entry({
        id: 3,
        status: 'PENDING_CORRECTION',
        failedItems: [{ itemNo: 3, description: '' }],
        latestCorrection: { status: 'PASSED', inspectionDate: '2026-12-09' }
      })
    ], { roundTitle: 'รอบ 1', formatDate: (value) => `d:${value}` });
    expect(rows.map((row) => row.result)).toEqual(['ผ่าน', 'ไม่ผ่าน (รอแก้ไข)', 'แก้ไขแล้ว']);
    expect(rows[0]).toMatchObject({
      findings: '', dueDate: '', fixedOn: '', company: 'Factory A'
    });
    expect(rows[1]).toMatchObject({ findings: 'ระบบแอร์ (ไม่เย็น)', dueDate: 'd:2026-12-20' });
    expect(rows[2]).toMatchObject({ dueDate: '', fixedOn: 'd:2026-12-09' });
  });
});

describe('companyLabel', () => {
  it('shows short and full name, the code only without names', () => {
    expect(companyLabel('KMCT', 'KMCT Co., Ltd.', 'CL001')).toBe('KMCT · KMCT Co., Ltd.');
    expect(companyLabel(null, null, 'CL001')).toBe('CL001');
  });
});

describe('sortAppointmentsForDayList', () => {
  it('puts today and later first (soonest on top), then past days (latest on top)', () => {
    const sorted = sortAppointmentsForDayList([
      { id: 1, date: '2026-12-01' }, { id: 2, date: '2026-12-20' }, { id: 3, date: '2026-12-10' }, { id: 4, date: '2026-11-30' }
    ], '2026-12-10');
    expect(sorted.map((item) => item.id)).toEqual([3, 2, 1, 4]);
  });
});
