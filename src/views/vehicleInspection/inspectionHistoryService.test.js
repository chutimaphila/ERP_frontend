/* global describe, expect, it */
import { toInspectionBody } from 'src/services/vehicleInspectionRecordService';
import { toHistoryRecord, toWorkflowDraft } from './inspectionHistoryService';

const round = {
  id: 3,
  year: 2026,
  roundNumber: 4,
  month: 12,
  title: 'รอบการตรวจรถครั้งที่ 4 เดือนธันวาคม 2026',
  roundStatus: 'open'
};

const entry = () => ({
  id: 10,
  roundId: 3,
  parentId: null,
  isCorrection: false,
  vehicleId: 7,
  registrationPlate: 'SYN-001',
  customerCode: 'SYN',
  customerShortName: 'SYN',
  customerFactory: 'Synthetic Factory',
  formType: 'BUS',
  inspectionDate: '2026-12-02',
  status: 'PENDING_CORRECTION',
  reinspectionDate: '2026-12-09',
  recordedBy: 'Synthetic Tester',
  mileage: 12000,
  remarks: 'note',
  items: Array.from({ length: 32 }, (_, index) => (index === 4
    ? {
      itemNo: 5, result: 'FAIL', problemType: 'Tyre', description: 'Worn'
    }
    : {
      itemNo: index + 1, result: 'PASS', problemType: null, description: null
    })),
  additions: [{ id: 21, name: 'Seat', description: 'Torn' }],
  correctionIds: [11],
  images: [
    {
      id: 31, itemNo: 5, additionId: null, size: 2048
    },
    {
      id: 32, itemNo: null, additionId: 21, size: 1024
    }
  ]
});

describe('inspection history mapping', () => {
  it('maps an API entry to the history record shape', () => {
    const record = toHistoryRecord(round, entry());
    expect(record).toMatchObject({
      inspectionId: 10,
      cycleId: 3,
      year: 2026,
      roundNumber: 4,
      factoryId: 'SYN',
      factoryName: 'SYN',
      result: 'FAILED',
      inspectorName: 'Synthetic Tester',
      correctionIds: [11]
    });
    expect(record.checklistResults).toHaveLength(32);
    expect(record.checklistResults[4])
      .toMatchObject({ itemId: 5, result: 'FAIL', description: 'Tyre: Worn' });
    const unlinked = {
      ...entry(), customerCode: null, customerShortName: null, customerFactory: null
    };
    expect(toHistoryRecord(round, unlinked)).toMatchObject({ factoryId: 'NO_FACTORY', factoryName: 'ไม่ระบุบริษัท' });
    // saved images sit under their item / Addition
    expect(record.checklistResults[4].attachments)
      .toEqual([expect.objectContaining({ serverId: 31, size: 2048 })]);
    expect(record.checklistResults[0].attachments).toEqual([]);
    expect(record.additions[0].attachments).toEqual([expect.objectContaining({ serverId: 32 })]);
  });

  it('round-trips a saved entry through the edit form back to the same API body', () => {
    const body = toInspectionBody(toWorkflowDraft(entry()));
    expect(body).toMatchObject({
      formType: 'BUS',
      mileage: '12000',
      inspectionDate: '2026-12-02',
      reinspectionDate: '2026-12-09',
      remarks: 'note'
    });
    expect(body.items).toHaveLength(32);
    expect(body.items[4]).toEqual({
      itemNo: 5, result: 'FAIL', problemType: 'Tyre', description: 'Worn'
    });
    expect(body.items[0]).toEqual({ itemNo: 1, result: 'PASS' });
    // the saved Addition keeps its server id, so the backend updates it instead of replacing it
    expect(body.additions).toEqual([{ id: 21, name: 'Seat', description: 'Torn' }]);
    const draft = toWorkflowDraft(entry());
    expect(draft.results[5].attachments.map((image) => image.serverId)).toEqual([31]);
    expect(draft.additions[0].attachments.map((image) => image.serverId)).toEqual([32]);
  });
});
