/* global beforeEach, describe, expect, it, jest */
import { deleteInspectionImage, uploadInspectionImage } from 'src/services/vehicleInspectionRecordService';
import syncInspectionImages from './inspectionImageSync';

jest.mock('src/services/vehicleInspectionRecordService', () => ({
  deleteInspectionImage: jest.fn(),
  uploadInspectionImage: jest.fn()
}));

const blob = (name) => ({ name });

describe('syncInspectionImages', () => {
  beforeEach(() => {
    deleteInspectionImage.mockReset().mockResolvedValue({});
    uploadInspectionImage.mockReset().mockResolvedValue({ id: 1 });
  });

  it('uploads new images to FAIL items and new Additions, and deletes removed saved images', async () => {
    const notFound = Object.assign(new Error('gone'), { code: 'NOT_FOUND' });
    deleteInspectionImage.mockImplementation((id) => (
      id === 40 ? Promise.reject(notFound) : Promise.resolve({})));
    const result = await syncInspectionImages({
      inspectionId: 9,
      results: {
        1: { result: 'PASS', attachments: [{ id: 'a', blob: blob('ignored') }] },
        2: { result: 'FAIL', attachments: [{ id: 'b', serverId: 30 }, { id: 'c', blob: blob('item') }] }
      },
      additions: [{ attachments: [{ id: 'd', blob: blob('addition') }] }],
      additionIds: [77],
      originalImageIds: [30, 31, 40]
    }, 'csrf');

    expect(deleteInspectionImage.mock.calls.map(([id]) => id)).toEqual([31, 40]);
    expect(uploadInspectionImage.mock.calls.map(([body]) => body)).toEqual([
      { inspectionId: 9, itemNo: 2, blob: blob('item') },
      { inspectionId: 9, additionId: 77, blob: blob('addition') }
    ]);
    // the 404 on delete means the server already removed it: not a failure
    expect(result).toEqual({ failed: 0 });
  });

  it('keeps the evidence photos of items that pass on an edited correction', async () => {
    await syncInspectionImages({
      inspectionId: 9,
      results: { 1: { result: 'PASS', attachments: [{ id: 'a', serverId: 30 }] } },
      additions: [],
      additionIds: [],
      originalImageIds: [30, 31]
    }, 'csrf');
    expect(deleteInspectionImage.mock.calls.map(([id]) => id)).toEqual([31]);
  });

  it('counts failed uploads and keeps going', async () => {
    uploadInspectionImage.mockRejectedValueOnce(Object.assign(new Error('x'), { code: 'NOT_FOUND' }));
    const result = await syncInspectionImages({
      inspectionId: 9,
      results: { 3: { result: 'FAIL', attachments: [{ id: 'a', blob: blob('1') }, { id: 'b', blob: blob('2') }] } },
      additions: [],
      additionIds: [],
      originalImageIds: []
    }, 'csrf');
    expect(uploadInspectionImage).toHaveBeenCalledTimes(2);
    expect(result).toEqual({ failed: 1 });
  });
});
