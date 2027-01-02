/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { forgetSessionState } from 'src/hooks/useSessionState';
import {
  fetchCompareCompanies, fetchCompareCycles, fetchTripCompare, submitTripCompare
} from 'src/services/tripCompareService';
import { downloadSheetExcel } from 'src/utils/tripSheetExport';
import {
  NO_BUS, compareSheet, compareTable, periodError, vehicleRows
} from './compareTable';
import ComparePanel from './ComparePanel';
import TripCompareView from './index';

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
let mockUser;
jest.mock('src/hooks/useNavigationProfile', () => () => ({ user: mockUser, profileReady: true }));
jest.mock('src/services/tripCompareService', () => ({
  ...jest.requireActual('src/services/tripCompareService'),
  fetchCompareCompanies: jest.fn(),
  fetchCompareCycles: jest.fn(),
  fetchTripCompare: jest.fn(),
  submitTripCompare: jest.fn()
}));
jest.mock('src/hooks/useCsrfToken', () => () => 'token');
jest.mock('src/utils/tripSheetExport', () => ({ downloadSheetExcel: jest.fn() }));

const DATA = {
  company: 'DEMO',
  from: '2026-12-27',
  to: '2026-12-28',
  by: 'shift',
  waiting: 2,
  routes: [
    { route: null, days: { '2026-12-28': { planned: 0, ran: 1 } } },
    { route: 'สาย 10', days: { '2026-12-27': { planned: 4, ran: 4 } } },
    { route: 'สาย 2', days: { '2026-12-27': { planned: 3, ran: 1 }, '2026-12-28': { planned: 2, ran: 2 } } }
  ]
};

const round = (route, day, busNo, status, more = {}) => ({
  route,
  day,
  planned: true,
  ran: status === 'confirmed',
  trip: busNo && {
    date: day, calendarDate: day, busNo, extraBusNo: null, roundTime: '08:00', direction: 'in', status, driver: { name: 'คนขับ ก', employeeCode: 'X1' }
  },
  ...more
});
const WITH_ROUNDS = {
  ...DATA,
  vehicles: [{ busNo: 'D02', plate: '30-0002' }],
  rounds: [
    round('สาย 2', '2026-12-27', 'D10', 'confirmed'),
    round('สาย 2', '2026-12-27', 'D02', 'missed'),
    round('สาย 2', '2026-12-27', null, 'missed'),
    round('สาย 2', '2026-12-28', 'D02', 'confirmed'),
    round('สาย 2', '2026-12-28', 'D02', 'confirmed'),
    round(null, '2026-12-28', 'D02', 'confirmed', { planned: false })
  ]
};

describe('trip comparison numbers', () => {
  it('names a vehicle of another factory by its bus number, with the driver it belongs to', () => {
    const data = {
      rounds: ['1กก1234', 'X05'].map((busNo) => {
        const missed = round('สาย 2', '2026-12-27', busNo, 'missed');
        return { ...missed, trip: { ...missed.trip, driver: null } };
      }),
      vehicles: [{
        busNo: '1กก1234', code: 'X05', plate: '1กก 1234', driver: { name: 'คนขับ ข', employeeCode: 'X2' }
      }]
    };
    const rows = vehicleRows(data, ['2026-12-27'], 'สาย 2');
    expect(rows).toHaveLength(1); // the plate and the bus number are one vehicle
    expect(rows[0]).toMatchObject({ busNo: 'X05', plate: '1กก 1234', drivers: ['คนขับ ข'] });
    expect(rows[0].cells[0].planned).toBe(2);
  });

  it('splits a route by vehicle, and the vehicles add up to the route', () => {
    const { days, rows } = compareTable(DATA);
    const vehicles = vehicleRows(WITH_ROUNDS, days, 'สาย 2');
    expect(vehicles.map(({ busNo, plate }) => [busNo, plate]))
      .toEqual([['D02', '30-0002'], ['D10', ''], [NO_BUS, '']]);
    expect(vehicles.map(({ cells }) => cells.map(({ diff }) => diff)))
      .toEqual([[1, 0, 1], [0, 0, 0], [1, 0, 1]]);
    rows[0].cells.forEach((cell, index) => {
      ['planned', 'ran', 'diff'].forEach((key) => {
        expect(vehicles.reduce((sum, { cells }) => sum + cells[index][key], 0)).toBe(cell[key]);
      });
    });
    expect(vehicleRows(WITH_ROUNDS, days, null)[0].cells.map(({ diff }) => diff))
      .toEqual([0, -1, -1]);
  });

  it('sorts the routes, fills days without rounds and adds the totals up', () => {
    const {
      days, dayLabels, rows, total, ...summary
    } = compareTable(DATA);
    expect(days).toEqual(['2026-12-27', '2026-12-28']);
    expect(dayLabels).toEqual(['อา. 27 ธ.ค.', 'จ. 28 ธ.ค.']);
    expect(summary).toEqual({ missing: 2, extra: 1, mismatched: 2 });
    expect(rows.map(({ name }) => name)).toEqual(['สาย 2', 'สาย 10', 'ไม่ระบุสาย']);
    expect(rows.map(({ cells }) => cells.map(({ diff }) => diff)))
      .toEqual([[2, 0, 2], [0, 0, 0], [0, -1, -1]]);
    expect(total).toEqual([
      { planned: 7, ran: 5, diff: 2 },
      { planned: 2, ran: 3, diff: -1 },
      { planned: 9, ran: 8, diff: 1 }
    ]);
  });

  it('exports the same table with every row as wide as the headers', () => {
    const sheet = compareSheet(DATA, compareTable(DATA));
    expect(sheet.title).toBe('สรุปจำนวนเที่ยวเพื่อส่งยอดวางบิล');
    expect(sheet.groups.map(({ text }) => text)).toEqual(['', '27-12-26', '28-12-26', 'รวม']);
    expect(sheet.groups.reduce((sum, { span }) => sum + span, 0)).toBe(11);
    expect([sheet.head].concat(sheet.rows).map((row) => row.length)).toEqual([11, 11, 11, 11, 11]);
    expect(sheet.rows[2].slice(5, 8)).toEqual([
      expect.objectContaining({ value: 0 }), expect.objectContaining({ value: 1 }), expect.objectContaining({ value: -1, background: '#FDE68A' })
    ]);
  });

  it('accepts 31 days up to today', () => {
    expect(periodError('2026-11-29', '2026-12-29', '2026-12-29')).toBe('');
    expect(periodError('2026-11-28', '2026-12-29', '2026-12-29')).toContain('31 วัน');
    expect(periodError('2026-12-29', '2026-12-30', '2026-12-29')).toContain('วันนี้');
    expect(periodError('2026-12-29', '2026-12-28', '2026-12-29')).not.toBe('');
    expect(periodError('', '2026-12-28', '2026-12-29')).not.toBe('');
  });
});

describe('trip comparison page', () => {
  let container;
  const module = { icon: () => null, sectionTitle: 'OPERATION CONTROL', title: 'ตารางเทียบจำนวนเที่ยว' };
  const render = () => act(async () => {
    ReactDOM.render(<MemoryRouter><TripCompareView module={module} /></MemoryRouter>, container);
  });
  const button = (text) => Array.from(container.querySelectorAll('button')).find((item) => item.textContent.includes(text));

  const CYCLES = [{ start: '2026-11-26', end: '2026-12-25' }, { start: '2026-10-26', end: '2026-11-25' }];
  // eslint-disable-next-line react/prop-types
  const Tab = ({ period }) => {
    const [slot, setSlot] = React.useState(null);
    return (
      <>
        <div ref={setSlot} />
        <ComparePanel
          company="DEMO"
          onCompany={() => {}}
          canSubmit
          actionSlot={slot}
          period={period}
          onPeriodMode={() => {}}
          onMonth={() => {}}
          onCycle={() => {}}
        />
      </>
    );
  };
  const renderTab = (props = {}) => act(async () => {
    const period = {
      mode: 'cycle', month: '2026-11', cycleStart: null, ...props
    };
    ReactDOM.render(<Tab period={period} />, container);
  });

  beforeEach(() => {
    jest.clearAllMocks();
    forgetSessionState();
    mockUser = { role: 'Operation', permissions: ['trip_compare.read'] };
    fetchCompareCompanies.mockResolvedValue(['DEMO']);
    fetchCompareCycles.mockResolvedValue({ cycles: CYCLES, cycle: CYCLES[1], available: true });
    fetchTripCompare.mockResolvedValue(DATA);
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('opens the only factory, shows the table and exports it', async () => {
    await render();
    expect(fetchCompareCompanies).toHaveBeenCalledWith(true); // Account's page: only what was sent
    expect(fetchTripCompare).toHaveBeenCalledWith(expect.objectContaining({ company: 'DEMO', by: 'shift', sentOnly: true }));
    expect(button('ส่งยอด')).toBeUndefined();
    expect(container.textContent).not.toContain('หมายเหตุ');
    expect(button('นับตามวันที่ตามเวลา')).toBeUndefined();
    const rows = Array.from(container.querySelectorAll('tbody tr'))
      .map((row) => Array.from(row.children).map((cell) => cell.textContent));
    expect(rows[0]).toEqual(['1', 'สาย 2', '5', '3', '2', '3', '1', '2', '2', '2', '0']);
    expect(rows[3]).toEqual(['', 'รวมทุกสาย', '9', '8', '1', '7', '5', '2', '2', '3', '-1']);
    expect(container.textContent).toContain('ยังมี 2 รอบที่รอสแกน');
    await act(async () => { Simulate.click(button('ส่งออก Excel')); });
    expect(downloadSheetExcel).toHaveBeenCalledTimes(1);
  });

  it('keeps only the routes that differ, with their numbers and the full total', async () => {
    await render();
    await act(async () => { Simulate.click(button('เฉพาะสายที่ไม่ตรง (2)')); });
    const rows = Array.from(container.querySelectorAll('tbody tr'))
      .map((row) => Array.from(row.children).slice(0, 4).map((cell) => cell.textContent));
    expect(rows).toEqual([['1', 'สาย 2', '5', '3'], ['3', 'ไม่ระบุสาย', '0', '1'], ['', 'รวมทุกสาย', '9', '8']]);
  });

  it('shows one of the three numbers on request, and still opens the rounds of a day', async () => {
    fetchTripCompare.mockResolvedValue(WITH_ROUNDS);
    await render();
    const cellsOf = (index) => Array.from(container.querySelectorAll('tbody tr')[index].children)
      .map((cell) => cell.textContent);
    const choose = (text) => act(async () => {
      Simulate.click(Array.from(container.querySelectorAll('[aria-label="แสดงยอด"] button'))
        .find((item) => item.textContent === text));
    });
    await choose('วางบิล');
    expect(cellsOf(0)).toEqual(['1', 'สาย 2', '5', '3', '2']);
    await choose('พขร.');
    expect(cellsOf(0)).toEqual(['1', 'สาย 2', '3', '1', '2']);
    await choose('ผลลัพธ์');
    expect(cellsOf(3)).toEqual(['', 'รวมทุกสาย', '1', '2', '-1']);
    expect(container.querySelectorAll('tbody tr')[0].children[3].style.backgroundColor).not.toBe('');
    await act(async () => { Simulate.click(button('สาย 2')); });
    await act(async () => { Simulate.click(container.querySelectorAll('tbody tr')[1].children[3]); });
    expect(document.querySelectorAll('[role="dialog"] tbody tr')).toHaveLength(1);
    await choose('ทุกยอด');
    expect(cellsOf(0)).toHaveLength(11);
  });

  it('opens a route by vehicle, then a vehicle number by round', async () => {
    fetchTripCompare.mockResolvedValue(WITH_ROUNDS);
    await render();
    const row = (index) => container.querySelectorAll('tbody tr')[index];
    expect(row(1).textContent).toContain('สาย 10');
    await act(async () => { Simulate.click(row(0).children[2]); });
    expect(button('สาย 2').getAttribute('aria-expanded')).toBe('true');
    expect(Array.from(row(1).children).map((cell) => cell.textContent))
      .toEqual(['', 'D0230-0002คนขับ ก', '3', '2', '1', '1', '0', '1', '2', '2', '0']);
    await act(async () => { Simulate.click(row(1).children[5]); });
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog.textContent).toContain('D02 · สาย 2');
    expect(dialog.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(dialog.textContent).toContain('27/12/2026เข้า 08:00ไม่ได้สแกน');
    await act(async () => { Simulate.click(button('สาย 2')); });
    expect(row(1).textContent).toContain('สาย 10');
  });

  it('compares the billing cycle or the month chosen on the page', async () => {
    await renderTab();
    expect(fetchTripCompare).toHaveBeenCalledTimes(1);
    expect(fetchTripCompare).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026-10-26', to: '2026-11-25' }));
    await renderTab({ cycleStart: '2026-11-26' });
    expect(fetchTripCompare).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026-11-26', to: '2026-12-25' }));
    await renderTab({ mode: 'month' });
    expect(fetchTripCompare).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026-11-01', to: '2026-11-30' }));
  });

  it('shows the month when the cycles can not be read', async () => {
    fetchCompareCycles.mockRejectedValue(new Error('down'));
    await renderTab();
    expect(fetchTripCompare).toHaveBeenCalledTimes(1);
    expect(fetchTripCompare).toHaveBeenLastCalledWith(expect.objectContaining({ from: '2026-11-01', to: '2026-11-30' }));
    expect(container.textContent).toContain('แสดงเป็นรายเดือนไปก่อน');
  });

  it('says on the vehicle and the round, not on the route, that it was taken out of the plan', async () => {
    fetchTripCompare.mockResolvedValue(WITH_ROUNDS);
    await render();
    const row = (index) => container.querySelectorAll('tbody tr')[index];
    await act(async () => { Simulate.click(row(2).children[2]); });
    expect(row(2).textContent).not.toContain('ถูกถอดออกจากแผน');
    expect(row(3).textContent).toContain('D02');
    expect(row(3).textContent).toContain('เที่ยววิ่งถูกถอดออกจากแผนแล้ว 1 เที่ยว');
    await act(async () => { Simulate.click(row(3).children[2]); });
    expect(document.querySelector('[role="dialog"]').textContent).toContain('เที่ยววิ่งถูกถอดออกจากแผนแล้ว');
  });

  const SENDABLE = {
    ...WITH_ROUNDS,
    waiting: 0,
    waitingDays: {},
    submissionsAvailable: true,
    submissions: [],
    versions: { '2026-12-27': 'v27', '2026-12-28': 'v28' }
  };
  const click = (target) => act(async () => { Simulate.click(target); });
  const inDialog = (text) => Array.from(document.querySelectorAll('[role="dialog"] button'))
    .find((item) => item.textContent.includes(text));

  it('says where to correct a number, offers no way to change one, and sends what was on screen', async () => {
    fetchTripCompare.mockResolvedValue(SENDABLE);
    submitTripCompare.mockResolvedValue(undefined);
    await renderTab();
    expect(container.textContent).toContain('ไม่สามารถแก้ไขยอดตัวเลขในหน้านี้ได้');
    await click(container.querySelectorAll('tbody tr')[0].children[2]);
    await click(container.querySelectorAll('tbody tr')[1].children[5]);
    expect(document.querySelector('[role="dialog"]')).not.toBeNull();
    expect(document.querySelector('[role="dialog"] input')).toBeNull();
    await click(inDialog('ปิด'));
    await click(button('ส่งยอดให้บัญชี (2 วัน)'));
    await click(inDialog('ยืนยันส่ง 2 วัน'));
    expect(submitTripCompare).toHaveBeenCalledWith({
      company: 'DEMO',
      by: 'shift',
      days: [{ day: '2026-12-27', version: 'v27' }, { day: '2026-12-28', version: 'v28' }]
    }, 'token');
    expect(container.textContent).toContain('ส่งยอด 2 วันให้บัญชีแล้ว');
  });

  it('keeps the dialog open when sending is refused', async () => {
    fetchTripCompare.mockResolvedValue(SENDABLE);
    submitTripCompare.mockRejectedValue({ response: { data: { data: { code: 'TRIP_NUMBERS_CHANGED' } } } });
    await renderTab();
    await click(button('ส่งยอดให้บัญชี'));
    await click(inDialog('ยืนยันส่ง'));
    expect(document.querySelector('[role="dialog"]').textContent).toContain('จึงยังไม่ได้ส่ง');
  });

  it('locks a day that was sent, leaves out one with rounds to scan, and keeps its way of counting', async () => {
    fetchTripCompare.mockResolvedValue({
      ...SENDABLE,
      fixedBy: 'date',
      waitingDays: { '2026-12-28': 1 },
      submissions: [{
        day: '2026-12-27', by: 'date', planned: 7, ran: 5, sent: 5, submittedBy: 'OP A', submittedAt: '2026-12-29 09:30:00'
      }]
    });
    await renderTab();
    expect(fetchTripCompare).toHaveBeenLastCalledWith(expect.objectContaining({ by: 'date' }));
    expect(button('นับตามวันกะ').disabled).toBe(true);
    expect(button('ยังส่งไม่ได้ (รอสแกน 1 วัน)').disabled).toBe(true);
    expect(container.querySelector('[title="ส่งโดย OP A เมื่อ 29/12/2026 09:30"]').textContent).toContain('ส่งแล้ว');
  });

  it('shows the numbers but offers no sending while the sent days can not be read', async () => {
    fetchTripCompare.mockResolvedValue({ ...SENDABLE, submissionsAvailable: false });
    await renderTab();
    expect(container.querySelector('table')).not.toBeNull();
    expect(button('ส่งยอดให้บัญชี')).toBeUndefined();
    expect(container.textContent).toContain('ตอนนี้ส่งยอดให้บัญชีไม่ได้');
  });

  it('counts by calendar day on request, and drops the old numbers when that fails', async () => {
    await renderTab();
    fetchTripCompare.mockRejectedValue(new Error('down'));
    await act(async () => { Simulate.click(button('นับตามวันที่ตามเวลา')); });
    expect(fetchTripCompare).toHaveBeenLastCalledWith(expect.objectContaining({ by: 'date' }));
    expect(container.querySelector('table')).toBeNull();
    expect(container.textContent).toContain('ดึงข้อมูลไม่ได้');
    expect(button('ส่งออก Excel').disabled).toBe(true);
  });

  it('waits for a choice when there are several factories', async () => {
    fetchCompareCompanies.mockResolvedValue(['DEMO', 'OTHER']);
    await render();
    expect(fetchTripCompare).not.toHaveBeenCalled();
    expect(container.textContent).toContain('เลือกโรงงานเพื่อดูตาราง');
  });

  it('asks for nothing without the permission', async () => {
    mockUser = { role: 'Operation', permissions: ['trip.read'] };
    await render();
    expect(fetchCompareCompanies).not.toHaveBeenCalled();
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
  });
});
