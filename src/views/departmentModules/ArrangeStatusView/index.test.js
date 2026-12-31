/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { MemoryRouter } from 'react-router-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { fetchArrangeStatus } from 'src/services/arrangeStatusService';
import { downloadSheetExcel } from 'src/utils/tripSheetExport';
import ArrangeStatusCard from 'src/views/executiveDashboard/ArrangeStatusCard';
import NotificationCenterView from 'src/views/vehicleInspection/NotificationCenterView';
import { shiftDate } from '../TripManagementView/dayGrid';
import { bangkokToday } from '../TripManagementView/tripRows';
import { sortFactories, statusChip, waitingText } from './arrangeRows';
import ArrangeStatusView from './index';

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
let mockUser;
jest.mock('src/hooks/useNavigationProfile', () => () => ({ user: mockUser, profileReady: true }));
jest.mock('src/auth/useCurrentAppUser', () => () => mockUser);
jest.mock('src/views/vehicleInspection/useInspectionSession', () => () => ({ csrfToken: null }));
jest.mock('src/services/arrangeStatusService', () => ({
  ...jest.requireActual('src/services/arrangeStatusService'),
  fetchArrangeStatus: jest.fn()
}));
jest.mock('src/utils/tripSheetExport', () => ({ downloadSheetExcel: jest.fn() }));

const factory = (name, status, more = {}) => ({
  factory: name.toLowerCase(),
  name,
  status,
  vans: 0,
  people: 0,
  waiting: 0,
  waitingAhead: 0,
  nextWaitingRound: null,
  lastArrangedAt: null,
  timesCopied: false,
  rounds: [],
  ...more
});
const next = (time) => ({ nextWaitingRound: { time, direction: 'out', waiting: 24 } });
const FACTORIES = [
  factory('NEWCO', 'not_started'),
  factory('DONE', 'arranged', { vans: 3, lastArrangedAt: '2026-12-28T19:58:00+07:00' }),
  factory('LATER', 'partial', { waiting: 9, waitingAhead: 9, ...next('17:00') }),
  factory('SOONER', 'partial', {
    waiting: 160,
    waitingAhead: 156,
    ...next('16:15'),
    timesCopied: true,
    lastArrangedAt: '2026-12-28T19:06:08+07:00',
    rounds: [
      {
        time: '08:00', direction: 'in', status: 'arranged', passed: true, vans: 7, waiting: 0, lastArrangedAt: null
      },
      {
        time: '16:15', direction: 'out', status: 'not_arranged', passed: false, vans: 0, waiting: 24, lastArrangedAt: null
      }
    ]
  }),
  factory('IDLE', 'no_work'),
  factory('NONE', 'not_arranged', { people: null }),
  factory('PACKD', 'waiting_confirm', { people: null })
];
const DATA = {
  date: '2026-12-29',
  asOf: '2026-12-29T08:40:00+07:00',
  summary: {
    factories: 58,
    mustArrange: 21,
    arranged: 13,
    partial: 4,
    waitingConfirm: 1,
    notArranged: 3,
    noWork: 7,
    notStarted: 30,
    unknown: 0
  },
  factories: FACTORIES
};
const failure = (code) => Object.assign(new Error('x'), { response: { data: { data: { code } } } });

it('orders factories by status, then the soonest round to arrange', () => {
  expect(sortFactories(FACTORIES).map(({ name }) => name))
    .toEqual(['NONE', 'SOONER', 'LATER', 'PACKD', 'DONE', 'IDLE', 'NEWCO']);
});

it('greys out a partial factory once its rounds have left, and reads a new status as unknown', () => {
  const ahead = statusChip(factory('A', 'partial', { waiting: 5, waitingAhead: 5 }));
  const over = statusChip(factory('A', 'partial', { waiting: 5, waitingAhead: 0 }));
  expect(ahead.text).toBe('จัดบางส่วน เหลือ 5 คน');
  expect(over.tone).toEqual(statusChip(factory('A', 'no_work')).tone);
  expect(over.tone).not.toEqual(ahead.tone);
  expect(statusChip(factory('A', 'something_new')).text).toBe('อ่านข้อมูลไม่ได้');
});

it('shows no waiting count for package D, which has no bookings', () => {
  const packageD = factory('D', 'partial', { people: null });
  expect(waitingText(packageD)).toBe('–');
  expect(statusChip(packageD)).toEqual({ text: 'จัดบางส่วน', tone: statusChip(factory('A', 'partial', { waiting: 5, waitingAhead: 5 })).tone });
  expect(waitingText(factory('A', 'arranged'))).toBe('0');
});

describe('arrange status page and card', () => {
  let container;
  const render = (element) => act(async () => {
    ReactDOM.render(<MemoryRouter>{element}</MemoryRouter>, container);
  });
  const page = <ArrangeStatusView module={{ icon: 'i', sectionTitle: 'OPERATION CONTROL', title: 'สถานะจัดรถ' }} />;
  const button = (text) => Array.from(container.querySelectorAll('button'))
    .find((node) => (node.getAttribute('aria-label') || node.textContent).includes(text));
  const click = (text) => act(async () => { button(text).dispatchEvent(new MouseEvent('click', { bubbles: true })); });

  beforeEach(() => {
    mockUser = { permissions: ['arrange_status.read'] };
    fetchArrangeStatus.mockReset().mockResolvedValue(DATA);
    downloadSheetExcel.mockReset().mockResolvedValue();
    container = document.body.appendChild(document.createElement('div'));
  });
  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    jest.useRealTimers();
  });

  it('shows the summary and the factories, folds the ones without data and opens the rounds', async () => {
    await render(page);
    expect(fetchArrangeStatus).toHaveBeenCalledWith(bangkokToday());
    expect(container.textContent).toContain('13 / 58 โรง');
    expect(container.textContent).toContain('วันนี้ต้องจัด 21 โรง');
    expect(container.textContent).not.toContain('อ่านไม่ได้');
    expect(container.textContent).toContain('16:15 กลับบ้าน (24 คน)');
    expect(container.textContent).toContain('28 ธ.ค. 19:06 *');
    expect(container.textContent).not.toContain('NEWCO');

    await click('ยังไม่มีข้อมูลในระบบจองรถ 1 โรง');
    expect(container.textContent).toContain('NEWCO');

    expect(container.textContent).not.toContain('08:00 เข้างาน');
    await click('รายรอบของ SOONER');
    expect(container.textContent).toContain('08:00 เข้างาน · ออกแล้ว');
    await click('รายรอบของ SOONER');
    expect(container.textContent).not.toContain('08:00 เข้างาน');
  });

  it('loads another day, searches and exports what is listed with its rounds', async () => {
    await render(page);
    await click('พรุ่งนี้');
    expect(fetchArrangeStatus).toHaveBeenLastCalledWith(shiftDate(bangkokToday(), 1));
    expect(container.textContent).not.toContain('วันนี้ต้องจัด');
    act(() => { Simulate.change(container.querySelector('[aria-label="ค้นหาโรงงาน"]'), { target: { value: 'soon' } }); });
    expect(container.textContent).not.toContain('LATER');
    await click('ส่งออก Excel');
    expect(downloadSheetExcel.mock.calls[0][0].rows.map(([first]) => first.text.trim()))
      .toEqual(['SOONER', '08:00 เข้างาน', '16:15 กลับบ้าน']);
  });

  it('refreshes every 5 minutes and keeps the last answer when a refresh fails', async () => {
    jest.useFakeTimers();
    await render(page);
    fetchArrangeStatus.mockRejectedValue(failure('BOOKING_STATUS_BUSY'));
    const later = Date.now() + 5 * 60 * 1000;
    const clock = jest.spyOn(Date, 'now').mockImplementation(() => later);
    await act(async () => { jest.advanceTimersByTime(30 * 1000); });
    clock.mockRestore();
    expect(fetchArrangeStatus).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('รอ 1 นาที');
    expect(container.textContent).toContain('13 / 58 โรง');
  });

  it('says the data is unavailable instead of showing 0 factories', async () => {
    fetchArrangeStatus.mockRejectedValue(failure('BOOKING_STATUS_NOT_READY'));
    await render(page);
    expect(container.textContent).toContain('ดึงข้อมูลไม่ได้');
    expect(container.textContent).not.toContain('โรงงานทั้งหมด');
    await render(<ArrangeStatusCard />);
    expect(container.textContent).toContain('ดึงข้อมูลไม่ได้');
    expect(container.textContent).not.toMatch(/\d+ โรง/);
  });

  it('links the dashboard card to the page', async () => {
    await render(<ArrangeStatusCard />);
    expect(fetchArrangeStatus).toHaveBeenCalledWith('');
    expect(container.textContent).toContain('13 / 58 โรง');
    expect(container.querySelector('a').getAttribute('href')).toBe('/app/operation-control/arrange-status');
  });

  it('shows the card on the notification page only with the permission', async () => {
    await render(<NotificationCenterView />);
    expect(container.textContent).toContain('สถานะจัดรถวันนี้');
    expect(container.textContent).toContain('13 / 58 โรง');
    ReactDOM.unmountComponentAtNode(container);
    mockUser = { role: 'Operation', posit: 'Staff', permissions: ['trip.read'] };
    await render(<NotificationCenterView />);
    expect(container.textContent).toContain('การแจ้งเตือนของฉัน');
    expect(container.textContent).not.toContain('สถานะจัดรถวันนี้');
  });

  it('asks for nothing and shows nothing without the permission', async () => {
    mockUser = { role: 'Operation', posit: 'Staff', permissions: ['trip.read'] };
    await render(page);
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
    await render(<ArrangeStatusCard />);
    expect(container.textContent).toBe('');
    expect(fetchArrangeStatus).not.toHaveBeenCalled();
  });
});
