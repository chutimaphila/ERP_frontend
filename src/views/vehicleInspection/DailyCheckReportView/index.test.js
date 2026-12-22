/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import {
  fetchDailyCheck, fetchDailyCheckCompanies, fetchDailyChecks
} from 'src/services/dailyCheckService';
import DailyCheckReportView from '.';

jest.mock('src/services/dailyCheckService', () => ({
  ...jest.requireActual('src/services/dailyCheckService'),
  fetchDailyCheckCompanies: jest.fn(),
  fetchDailyChecks: jest.fn(),
  fetchDailyCheck: jest.fn()
}));
jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  return ({ children }) => ReactForPage.createElement('main', null, children);
});

const check = (id, passed) => ({
  id,
  busNo: `S0${id}`,
  plate: `PLATE${id}`,
  submittedAtThai: '06:40',
  driver: { name: `Driver ${id}`, employeeCode: `KPN00${id}` },
  passed,
  failedItems: passed ? [] : [{ no: 3, name: 'Brake', note: 'Noisy' }],
  addition: null
});

let container;
const flush = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

async function renderView() {
  container = document.createElement('div');
  document.body.appendChild(container);
  await act(async () => { ReactDOM.render(<DailyCheckReportView />, container); });
  await flush();
}

async function chooseCompany(name) {
  const select = container.querySelector('[role="button"][aria-haspopup="listbox"]');
  await act(async () => { Simulate.mouseDown(select, { button: 0 }); });
  const option = Array.from(document.querySelectorAll('li[role="option"]')).find((li) => li.textContent === name);
  await act(async () => { Simulate.click(option); });
  await flush();
}

describe('DailyCheckReportView', () => {
  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    document.body.innerHTML = '';
    jest.clearAllMocks();
  });

  it('asks for a factory, then lists the day with a summary and the failed items', async () => {
    fetchDailyCheckCompanies.mockResolvedValue(['SOLSTICE']);
    fetchDailyChecks.mockResolvedValue([check(1, true), check(2, false)]);
    await renderView();
    expect(container.textContent).toContain('เลือกบริษัทเพื่อดูผลตรวจรถประจำวัน');
    expect(fetchDailyChecks).not.toHaveBeenCalled();

    await chooseCompany('SOLSTICE');
    expect(fetchDailyChecks).toHaveBeenCalledWith(expect.objectContaining({ company: 'SOLSTICE' }));
    expect(container.textContent).toContain('ส่งผลตรวจ 2 คัน');
    expect(container.textContent).toContain('ไม่ผ่าน 1');
    expect(container.textContent).toContain('3. Brake: Noisy');
  });

  it('opens every item of a check, and reloads the day when the check was resent', async () => {
    fetchDailyCheckCompanies.mockResolvedValue(['SOLSTICE']);
    fetchDailyChecks.mockResolvedValue([check(2, false)]);
    fetchDailyCheck.mockResolvedValue({
      ...check(2, false),
      items: [{ no: 1, name: 'Fluids', passed: true, note: null }, { no: 3, name: 'Brake', passed: false, note: 'Noisy' }]
    });
    await renderView();
    await chooseCompany('SOLSTICE');
    const row = Array.from(container.querySelectorAll('tbody tr')).find((tr) => tr.textContent.includes('PLATE2'));
    await act(async () => { Simulate.click(row); });
    await flush();
    expect(fetchDailyCheck).toHaveBeenCalledWith(2);
    expect(document.body.textContent).toContain('Fluids');

    fetchDailyCheck.mockRejectedValue({ response: { data: { data: { code: 'NOT_FOUND' } } } });
    await act(async () => { Simulate.click(document.querySelector('[role="dialog"] button')); });
    await act(async () => { Simulate.click(row); });
    await flush();
    expect(document.body.textContent).toContain('ผลตรวจนี้ถูกส่งใหม่แล้ว');
    expect(fetchDailyChecks).toHaveBeenCalledTimes(2);
  });

  it('shows why the factories could not load', async () => {
    fetchDailyCheckCompanies.mockRejectedValue({ response: { data: { data: { code: 'PERMISSION_DENIED' } } } });
    await renderView();
    expect(container.textContent).toContain('คุณไม่มีสิทธิ์ดูรายงานตรวจรถประจำวัน');
  });
});
