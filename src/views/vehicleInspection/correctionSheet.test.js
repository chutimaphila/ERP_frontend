/* global describe, expect, it */
import {
  buildCorrectionSheets, correctionSheetsHtml, findingsText, inspectionSheetHtml
} from './correctionSheet';
import { sortAppointmentsForDayList } from './planUtils';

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

    const html = correctionSheetsHtml(sheets);
    expect(html).toContain('&lt;ถังดับเพลิง&gt; (แก้ไขแล้ว)');
    expect(html).toContain('F-MA-008');
  });

  it('lists failed items before additions', () => {
    expect(findingsText({ failedItems: [{ itemNo: 99 }], additions: [{ name: 'Seat', description: 'Torn' }] }))
      .toBe('ข้อ 99, Seat (Torn)');
  });
});

describe('F-MA-003 inspection sheet', () => {
  it('ticks each item, lists Additions and escapes text', () => {
    const items = Array.from({ length: 32 }, (_, index) => (index === 2
      ? {
        itemNo: 3, result: 'FAIL', problemType: 'ชำรุด', description: '<ไฟ>'
      }
      : { itemNo: index + 1, result: 'PASS' }));
    const html = inspectionSheetHtml({
      registrationPlate: '30-1234',
      customerShortName: 'KMCT',
      formType: 'VAN',
      inspectionDate: '2026-12-02',
      mileage: 1200,
      status: 'PENDING_CORRECTION',
      reinspectionDate: '2026-12-10',
      recordedBy: 'Staff A',
      items,
      additions: [{ name: 'กระจก', description: 'ร้าว' }]
    });
    expect(html).toContain('F-MA-003 Rev.05');
    expect(html).toContain('ชำรุด: &lt;ไฟ&gt;');
    expect(html).toContain('กระจก — ร้าว');
    expect(html).toContain('☑ Van');
    expect(html).toContain('☑ ไม่ผ่าน');
    expect(html).toContain('Staff A');
    expect((html.match(/<td class="c">✓<\/td>/g) || []).length).toBe(32);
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
