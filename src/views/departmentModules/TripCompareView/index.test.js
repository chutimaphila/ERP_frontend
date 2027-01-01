/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { fetchCompareCompanies, fetchTripCompare } from 'src/services/tripCompareService';
import { downloadSheetExcel } from 'src/utils/tripSheetExport';
import {
  NO_BUS, compareSheet, compareTable, periodError, vehicleRows
} from './compareTable';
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
  fetchTripCompare: jest.fn()
}));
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

  beforeEach(() => {
    jest.clearAllMocks();
    mockUser = { role: 'Operation', permissions: ['trip_compare.read'] };
    fetchCompareCompanies.mockResolvedValue(['DEMO']);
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
    expect(fetchTripCompare).toHaveBeenCalledWith(expect.objectContaining({ company: 'DEMO', by: 'shift' }));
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

  it('counts by calendar day on request, and drops the old numbers when that fails', async () => {
    await render();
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
