/* eslint-env jest */
import {
  buildCorrectionBody, correctionExportRows, correctionProblems, correctionState,
  correctionStateLabel, correctionTargets, correctionUploads, itemLabel
} from './correctionUtils';

const items = (failures = {}) => Array.from({ length: 32 }, (_, index) => {
  const itemNo = index + 1;
  return failures[itemNo]
    ? {
      itemNo, result: 'FAIL', problemType: 'ชำรุด', description: failures[itemNo]
    }
    : {
      itemNo, result: 'PASS', problemType: null, description: itemNo === 1 ? 'old note' : null
    };
});

const first = {
  id: 10, roundId: 2, vehicleId: 7, formType: 'VAN', mileage: 1200
};
const latest = {
  ...first,
  items: items({ 3: 'ไฟหน้าไม่ติด', 5: 'ยางสึก' }),
  additions: [{ id: 40, name: 'กระจก', description: 'ร้าว' }, { id: 41, name: 'เบาะ', description: 'ขาด' }]
};

describe('correctionState', () => {
  it('counts the next visit and flags overdue appointments', () => {
    const waiting = { status: 'PENDING_CORRECTION', reinspectionDate: '2026-12-25', correctionCount: 0 };
    expect(correctionState(waiting, '2026-12-20')).toMatchObject({ state: 'waiting', attempt: 1, dueDate: '2026-12-25' });
    expect(correctionState(waiting, '2026-12-26').state).toBe('overdue');
    const again = {
      ...waiting,
      correctionCount: 1,
      latestCorrection: { status: 'PENDING_CORRECTION', reinspectionDate: '2026-12-30', inspectionDate: '2026-12-24' }
    };
    expect(correctionStateLabel(correctionState(again, '2026-12-26'))).toBe('รอแก้ไขครั้งที่ 2');
  });

  it('is fixed once the latest correction passed', () => {
    const fixed = {
      status: 'PENDING_CORRECTION',
      correctionCount: 2,
      latestCorrection: { status: 'PASSED', inspectionDate: '2026-12-28', reinspectionDate: null }
    };
    expect(correctionState(fixed, '2026-12-29')).toMatchObject({ state: 'fixed', fixedOn: '2026-12-28' });
  });
});

describe('buildCorrectionBody', () => {
  const answers = {
    'item-3': { result: 'PASS', note: ' เปลี่ยนหลอดแล้ว ' },
    'item-5': { result: 'FAIL', note: '' },
    'addition-40': { result: 'PASS', note: 'เปลี่ยนแล้ว' },
    'addition-41': { result: 'FAIL', note: 'ยังไม่ได้ซ่อม' }
  };

  it('copies untouched items without notes and applies the re-check', () => {
    const body = buildCorrectionBody({
      first, latest, answers, reinspectionDate: '2027-01-05', today: '2026-12-20'
    });
    expect(body).toMatchObject({
      roundId: 2, vehicleId: 7, parentId: 10, formType: 'VAN', mileage: 1200, inspectionDate: '2026-12-20', reinspectionDate: '2027-01-05'
    });
    expect(body.items).toHaveLength(32);
    expect(body.items[0]).toEqual({ itemNo: 1, result: 'PASS' });
    expect(body.items[2]).toEqual({ itemNo: 3, result: 'PASS', description: 'เปลี่ยนหลอดแล้ว' });
    expect(body.items[4]).toEqual({
      itemNo: 5, result: 'FAIL', problemType: 'ชำรุด', description: 'ยางสึก'
    });
    expect(body.additions).toEqual([{ id: null, name: 'เบาะ', description: 'ยังไม่ได้ซ่อม' }]);
    expect(body.remarks).toBe('Addition กระจก: แก้ไขแล้ว (เปลี่ยนแล้ว)');
  });

  it('drops the appointment when everything passes', () => {
    const allPass = Object.keys(answers).reduce((all, key) => ({ ...all, [key]: { result: 'PASS' } }), {});
    const body = buildCorrectionBody({
      first, latest, answers: allPass, reinspectionDate: '2027-01-05', today: '2026-12-20'
    });
    expect(body.reinspectionDate).toBeNull();
    expect(body.additions).toEqual([]);
    expect(body.items.every((item) => item.result === 'PASS')).toBe(true);
  });
});

describe('correctionUploads', () => {
  it('sends item photos by itemNo and failing Addition photos to the new Addition ids', () => {
    const answers = {
      'item-3': { result: 'PASS' },
      'item-5': { result: 'FAIL' },
      'addition-40': { result: 'PASS' },
      'addition-41': { result: 'FAIL' }
    };
    const photos = {
      'item-3': [{ blob: 'a' }], 'addition-40': [{ blob: 'b' }], 'addition-41': [{ blob: 'c' }, { blob: 'd' }]
    };
    const upload = (firstEntry) => correctionUploads({
      first: firstEntry, targets: correctionTargets(latest), answers, photos, additionIds: [77]
    });
    expect(upload({ additions: [] })).toEqual([
      { itemNo: 3, blob: 'a' }, { additionId: 40, blob: 'b' }, { additionId: 77, blob: 'c' }, { additionId: 77, blob: 'd' }
    ]);
    // a passed Addition goes to the first inspection's row of the same name
    const { name } = latest.additions.find((addition) => addition.id === 40);
    expect(upload({ additions: [{ id: 12, name }] })[1]).toEqual({ additionId: 12, blob: 'b' });
  });
});

describe('correctionProblems', () => {
  it('asks for every answer and a future appointment when something fails', () => {
    expect(correctionTargets(latest).map((target) => target.key)).toEqual(['item-3', 'item-5', 'addition-40', 'addition-41']);
    expect(correctionProblems(latest, {}, '', '2026-12-20')).toEqual(['ยังไม่ได้เลือกผลตรวจ 4 รายการ']);
    const oneFails = {
      'item-3': { result: 'FAIL' }, 'item-5': { result: 'PASS' }, 'addition-40': { result: 'PASS' }, 'addition-41': { result: 'PASS' }
    };
    expect(correctionProblems(latest, oneFails, '', '2026-12-20')).toEqual(['ยังไม่ผ่านบางรายการ กรุณากำหนดวันนัดตรวจครั้งถัดไป']);
    expect(correctionProblems(latest, oneFails, '2026-12-19', '2026-12-20')).toEqual(['วันนัดตรวจครั้งถัดไปต้องไม่ก่อนวันนี้']);
    expect(correctionProblems(latest, oneFails, '2026-12-21', '2026-12-20')).toEqual([]);
  });
});

describe('correctionExportRows', () => {
  it('marks each finding fixed by the first correction that no longer lists it', () => {
    const firstRow = {
      id: 10,
      parentId: null,
      registrationPlate: '30-1234',
      vehicleCode: 'B12',
      formType: 'BUS',
      customerShortName: 'KMCT',
      inspectionDate: '2026-12-02',
      recordedBy: 'Staff A',
      status: 'PENDING_CORRECTION',
      reinspectionDate: '2026-12-10',
      correctionCount: 1,
      latestCorrection: { status: 'PENDING_CORRECTION', reinspectionDate: '2026-12-18', inspectionDate: '2026-12-10' },
      failedItems: [{ itemNo: 3, problemType: 'ชำรุด', description: 'ไฟ' }, { itemNo: 5, problemType: 'ชำรุด', description: 'ยาง' }],
      additions: [{ name: 'กระจก', description: 'ร้าว' }]
    };
    const correction = {
      id: 11,
      parentId: 10,
      inspectionDate: '2026-12-10',
      createdAt: '2026-12-10 09:00:00',
      recordedBy: 'Staff B',
      failedItems: [{ itemNo: 5 }],
      additions: []
    };
    const rows = correctionExportRows([firstRow], [firstRow, correction], {
      today: '2026-12-20', roundTitle: 'ครั้งที่ 4', formatDate: (value) => `d:${value}`
    });
    const summary = rows.map((row) => [
      row.item, row.status, row.fixedOn, row.reinspector, row.dueDate
    ]);
    expect(summary).toEqual([
      [`3. ${itemLabel(3)}`, 'แก้ไขแล้ว', 'd:2026-12-10', 'Staff B', ''],
      [`5. ${itemLabel(5)}`, 'เลยกำหนด', '', '', 'd:2026-12-18'],
      ['Addition: กระจก', 'แก้ไขแล้ว', 'd:2026-12-10', 'Staff B', '']
    ]);
    expect(rows[0]).toMatchObject({
      plate: '30-1234', factory: 'KMCT', round: 'ครั้งที่ 4', problem: 'ชำรุด: ไฟ', inspector: 'Staff A', attempts: 1
    });
  });
});
