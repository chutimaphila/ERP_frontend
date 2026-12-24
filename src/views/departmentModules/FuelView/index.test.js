/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import LocalGasStationOutlinedIcon from '@material-ui/icons/LocalGasStationOutlined';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import {
  fetchFuelCards, fetchFuelRecords, saveFuelBill, saveFuelCard
} from 'src/services/fuelService';
import FuelView from './index';

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
jest.mock('src/hooks/useNavigationProfile', () => jest.fn());
jest.mock('src/hooks/useCsrfToken', () => () => 'b'.repeat(64));
jest.mock('src/services/fuelService', () => ({
  ...jest.requireActual('src/services/fuelService'),
  fetchFuelRecords: jest.fn(),
  fetchFuelCards: jest.fn(),
  saveFuelBill: jest.fn(),
  saveFuelCard: jest.fn()
}));

const moduleInfo = { icon: LocalGasStationOutlinedIcon, sectionTitle: 'HR & GA', title: 'จัดการน้ำมัน' };
const CSRF = 'b'.repeat(64);
const record = (extra) => ({
  id: 7,
  filledAt: '2026-12-24 15:29',
  savedAt: '2026-12-24 15:31',
  company: 'DAIKYO',
  busNo: 'D01',
  plate: '30-1111',
  driverName: 'มานพ ศรีสุข',
  employeeCode: 'KPN030',
  odometer: 1400,
  previousOdometer: 1000,
  liters: 50,
  amount: 1600,
  billNo: null,
  card: null,
  billedBy: null,
  billedAt: null,
  ...extra
});
const billed = record({
  id: 8, plate: '30-2222', billNo: 'R100', card: { id: 3, name: 'VIP03' }, billedBy: 'บัญชี เอ'
});
const card = {
  id: 3, name: 'VIP03', number: '1234567890123456', issuedOn: '2026-01-01', expiresOn: '2030-01-01', amount: 5000, note: '', usedThisMonth: 1600, fillsThisMonth: 1
};

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('FuelView', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    fetchFuelRecords.mockImplementation(async ({ state }) => (state === 'done' ? [billed] : [record()]));
    fetchFuelCards.mockResolvedValue([card]);
    saveFuelBill.mockResolvedValue(undefined);
    saveFuelCard.mockResolvedValue(undefined);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    jest.clearAllMocks();
  });

  const render = async (permissions) => {
    useNavigationProfile.mockReturnValue({ user: { permissions }, profileReady: true });
    await act(async () => {
      ReactDOM.render(<FuelView module={moduleInfo} />, container);
    });
    await flush();
  };
  const button = (name, root = container) => Array.from(root.querySelectorAll('button'))
    .find((item) => item.textContent.trim() === name);
  const tab = (name) => Array.from(container.querySelectorAll('[role="tab"]'))
    .find((item) => item.textContent.startsWith(name));
  const click = async (element) => {
    await act(async () => { Simulate.click(element); });
    await flush();
  };
  const type = async (label, value) => {
    await act(async () => {
      Simulate.change(document.querySelector(`input[aria-label="${label}"]`), { target: { value } });
    });
  };

  it('shows a warning and calls nothing without fuel.read', async () => {
    await render(['trip.read']);
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
    expect(fetchFuelRecords).not.toHaveBeenCalled();
  });

  it('lists the fills waiting for a bill, read-only without fuel.write', async () => {
    await render(['fuel.read']);
    expect(container.textContent).toContain('30-1111');
    expect(container.textContent).toContain('24 ธ.ค. 2569 15:29 น.');
    expect(container.textContent).toContain('ยังไม่ใส่');
    expect(container.textContent).not.toContain('30-2222');
    expect(button('ใส่บิล')).toBeUndefined();
  });

  it('opens the bill dialog empty and does not save without a card', async () => {
    await render(['fuel.read', 'fuel.write']);
    await click(button('ใส่บิล'));
    const dialog = document.querySelector('.MuiDialog-root');
    expect(dialog.textContent).toContain('ใส่บิล · 30-1111');
    await type('เลขที่ใบเสร็จ', 'R200');
    expect(button('บันทึก', dialog).disabled).toBe(true);
    await act(async () => { Simulate.submit(dialog.querySelector('form')); });
    expect(saveFuelBill).not.toHaveBeenCalled();
  });

  it('locks a finished fill for fuel.write alone', async () => {
    await render(['fuel.read', 'fuel.write']);
    await click(tab('ครบแล้ว'));
    expect(container.textContent).toContain('R100');
    expect(container.textContent).toContain('VIP03');
    expect(button('ปลดล็อก')).toBeUndefined();
  });

  it('changes a bill already in with fuel.unlock, then reloads', async () => {
    await render(['fuel.read', 'fuel.write', 'fuel.unlock']);
    await click(tab('ครบแล้ว'));
    await click(button('ปลดล็อก'));
    const dialog = document.querySelector('.MuiDialog-root');
    expect(dialog.textContent).toContain('ใส่บิลแล้วโดย บัญชี เอ');
    await type('เลขที่ใบเสร็จ', 'R101');
    await act(async () => { Simulate.submit(dialog.querySelector('form')); });
    await flush();
    expect(saveFuelBill).toHaveBeenCalledWith({
      id: 8, billNo: 'R101', cardId: 3, replace: true
    }, CSRF);
    expect(container.textContent).toContain('บันทึกบิล R101 ของ 30-2222 แล้ว');
    expect(fetchFuelCards).toHaveBeenCalledTimes(2);
  });

  it('keeps the dialog open with the reason when the save is refused', async () => {
    saveFuelBill.mockRejectedValue({ response: { data: { data: { code: 'FUEL_NOT_FOUND' } } } });
    await render(['fuel.read', 'fuel.write', 'fuel.unlock']);
    await click(tab('ครบแล้ว'));
    await click(button('ปลดล็อก'));
    const dialog = document.querySelector('.MuiDialog-root');
    await act(async () => { Simulate.submit(dialog.querySelector('form')); });
    await flush();
    expect(dialog.textContent).toContain('ไม่พบรายการนี้แล้ว');
  });

  it('shows only the end of a card number and never asks for a PIN', async () => {
    await render(['fuel.read', 'fuel.write']);
    await click(tab('บัตรน้ำมัน'));
    expect(container.textContent).toContain('•••• 3456');
    expect(container.textContent).not.toContain('1234567890123456');
    await click(button('+ ลงทะเบียนบัตร'));
    const dialog = document.querySelector('.MuiDialog-root');
    await type('ชื่อบัตร (VIP)', 'VIP05');
    await type('หมายเลขบัตร', '9999888877776666');
    await type('วันออกบัตร', '2026-12-01');
    await type('วันหมดอายุบัตร', '2026-11-01');
    await type('ยอดเงินบัตร (บาท)', '5,000');
    await act(async () => { Simulate.submit(dialog.querySelector('form')); });
    expect(dialog.textContent).toContain('วันหมดอายุต้องอยู่หลังวันออกบัตร');
    expect(saveFuelCard).not.toHaveBeenCalled();
    await type('วันหมดอายุบัตร', '2029-12-01');
    await act(async () => { Simulate.submit(dialog.querySelector('form')); });
    await flush();
    expect(saveFuelCard).toHaveBeenCalledWith({
      id: null, name: 'VIP05', number: '9999888877776666', issuedOn: '2026-12-01', expiresOn: '2029-12-01', amount: 5000, note: ''
    }, CSRF);
  });
});
