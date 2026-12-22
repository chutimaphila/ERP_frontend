/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { acknowledgeCorrectionNotice, getCorrectionNotices } from 'src/services/vehicleInspectionRecordService';
import useInspectionSession from '../useInspectionSession';
import { PLAN_NOTICE_CHANGED_EVENT } from '../PlanNoticeBadge';
import CorrectionNoticeView from '.';

jest.mock('src/services/vehicleInspectionRecordService', () => ({
  getCorrectionNotices: jest.fn(),
  acknowledgeCorrectionNotice: jest.fn()
}));
jest.mock('../useInspectionSession', () => jest.fn());
jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  return ({ children }) => ReactForPage.createElement('main', null, children);
});
const mockPush = jest.fn();
jest.mock('react-router-dom', () => ({ useHistory: () => ({ push: mockPush }) }));

const notice = (acknowledged) => ({
  id: 7,
  inspectionId: 42,
  event: 'CORRECTION_REQUIRED',
  registrationPlate: 'กข 1234',
  vehicleCode: 'V001',
  customerCode: 'C01',
  customerShortName: 'Factory A',
  roundLabel: 'รอบการตรวจรถครั้งที่ 2 เดือนธันวาคม 2026',
  body: ['รถทะเบียน กข 1234 · V001 ตรวจไม่ผ่าน รอแก้ไขครั้งที่ 1', 'นัดตรวจซ้ำ 18 มกราคม 2027', 'แตร (ไม่ดัง)'],
  inspector: 'Synthetic Inspector (Guy)',
  driverName: 'Synthetic Driver',
  deliveryStatus: 'SENT',
  deliveredAt: '2026-12-22 13:21:00',
  createdAt: '2026-12-22 13:21:00',
  acknowledgedBy: acknowledged ? 'Synthetic OP' : null,
  acknowledgedAt: acknowledged ? '2026-12-22 14:00:00' : null
});

const render = async (container) => {
  await act(async () => {
    ReactDOM.render(<CorrectionNoticeView />, container);
    await Promise.resolve();
  });
};
const button = (container, label) => Array.from(container.querySelectorAll('button')).find((b) => b.textContent === label);

describe('CorrectionNoticeView', () => {
  let container;

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    jest.clearAllMocks();
  });

  it('shows the message, acknowledges it, reloads and tells the menu badge', async () => {
    useInspectionSession.mockReturnValue({ csrfToken: 'a'.repeat(64) });
    getCorrectionNotices
      .mockResolvedValueOnce({ pendingCount: 1, notices: [notice(false)] })
      .mockResolvedValueOnce({ pendingCount: 0, notices: [notice(true)] });
    acknowledgeCorrectionNotice.mockResolvedValue({});
    const badgeEvents = jest.fn();
    window.addEventListener(PLAN_NOTICE_CHANGED_EVENT, badgeEvents);
    container = document.createElement('div');
    await render(container);

    expect(container.textContent).toContain('กข 1234 · V001 · Factory A');
    expect(container.textContent).toContain('รอแก้ไข');
    expect(container.textContent).toContain('แตร (ไม่ดัง)');
    expect(container.textContent).toContain('พขร. Synthetic Driver · ส่งถึง พขร. แล้ว');
    await act(async () => {
      Simulate.click(button(container, 'รับทราบ'));
      await Promise.resolve();
    });

    expect(acknowledgeCorrectionNotice).toHaveBeenCalledWith(7, 'a'.repeat(64));
    expect(badgeEvents).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('รับทราบแล้วโดย Synthetic OP');
    expect(button(container, 'รับทราบ')).toBeUndefined();
    window.removeEventListener(PLAN_NOTICE_CHANGED_EVENT, badgeEvents);

    Simulate.click(button(container, 'ดูผลตรวจ'));
    expect(mockPush).toHaveBeenCalledWith('/app/vehicle-inspection/history/42');
  });

  it('shows an empty state and a permission error', async () => {
    useInspectionSession.mockReturnValue({ csrfToken: '' });
    getCorrectionNotices.mockResolvedValueOnce({ pendingCount: 0, notices: [] });
    container = document.createElement('div');
    await render(container);
    expect(container.textContent).toContain('ยังไม่มีแจ้งเตือนรายการแก้ไขรถ');

    ReactDOM.unmountComponentAtNode(container);
    getCorrectionNotices.mockRejectedValueOnce(Object.assign(new Error('no'), { status: 403 }));
    await render(container);
    expect(container.textContent).toContain('บัญชีนี้ไม่มีสิทธิ์ดูแจ้งเตือนรายการแก้ไขรถ');
  });
});
