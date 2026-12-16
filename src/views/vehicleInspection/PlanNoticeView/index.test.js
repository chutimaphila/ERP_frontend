/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { acknowledgeNotice, getNotices } from 'src/services/vehicleInspectionRecordService';
import useInspectionSession from '../useInspectionSession';
import { PLAN_NOTICE_CHANGED_EVENT } from '../PlanNoticeBadge';
import PlanNoticeView from '.';

jest.mock('src/services/vehicleInspectionRecordService', () => ({
  getNotices: jest.fn(),
  acknowledgeNotice: jest.fn()
}));
jest.mock('../useInspectionSession', () => jest.fn());
jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  return ({ children }) => ReactForPage.createElement('main', null, children);
});

const notice = (pending) => ({
  id: 5,
  roundId: 3,
  year: 2026,
  roundNumber: 4,
  month: 12,
  date: '2026-12-02',
  location: 'K-PATT',
  planChanged: pending,
  pending,
  factories: [{
    customerId: 1,
    code: 'SYA',
    shortName: 'Factory A',
    acknowledgedBy: pending ? null : 'Synthetic OP',
    acknowledgedAt: pending ? null : '2026-12-01 09:00:00'
  }]
});

describe('PlanNoticeView', () => {
  let container;

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    jest.clearAllMocks();
  });

  it('acknowledges a pending appointment, then reloads and tells the menu badge', async () => {
    useInspectionSession.mockReturnValue({ csrfToken: 'a'.repeat(64), canWrite: false });
    getNotices
      .mockResolvedValueOnce({ pendingCount: 1, appointments: [notice(true)] })
      .mockResolvedValueOnce({ pendingCount: 0, appointments: [notice(false)] });
    acknowledgeNotice.mockResolvedValue({});
    const badgeEvents = jest.fn();
    window.addEventListener(PLAN_NOTICE_CHANGED_EVENT, badgeEvents);
    container = document.createElement('div');
    await act(async () => {
      ReactDOM.render(<PlanNoticeView />, container);
      await Promise.resolve();
    });

    expect(container.textContent).toContain('รอบการตรวจรถครั้งที่ 4 เดือนธันวาคม 2026');
    expect(container.textContent).toContain('แผนมีการแก้ไข');
    expect(container.textContent).toContain('Factory A · ยังไม่รับทราบ');
    const button = Array.from(container.querySelectorAll('button')).find((b) => b.textContent === 'รับทราบ');
    await act(async () => {
      Simulate.click(button);
      await Promise.resolve();
    });

    expect(acknowledgeNotice).toHaveBeenCalledWith(5, 'a'.repeat(64));
    expect(badgeEvents).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('รับทราบแล้วโดย Synthetic OP');
    expect(Array.from(container.querySelectorAll('button')).some((b) => b.textContent === 'รับทราบ')).toBe(false);
    window.removeEventListener(PLAN_NOTICE_CHANGED_EVENT, badgeEvents);
  });
});
