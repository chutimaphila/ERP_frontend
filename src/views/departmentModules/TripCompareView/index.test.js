/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { fetchCompareCompanies, fetchTripCompare } from 'src/services/tripCompareService';
import { downloadSheetExcel } from 'src/utils/tripSheetExport';
import { compareSheet, compareTable, periodError } from './compareTable';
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

describe('trip comparison numbers', () => {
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
