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
  billNo: 'R099',
  card: { id: 3, name: 'VIP03' },
  station: null,
  billedBy: null,
  billedAt: null,
  edits: [],
  ...extra
});
const by = { driverName: 'มานพ ศรีสุข', employeeCode: 'KPN030' };
const edited = record({
  edits: [
    { ...by, at: '2026-12-24 15:40', changes: [{ field: 'liters', from: 45, to: 50 }] },
    {
      driverName: 'บัญชี เอ',
      employeeCode: null,
      office: true,
      at: '2026-12-24 16:20',
      changes: [{ field: 'card', from: 'VIP01', to: 'VIP03' }]
    }
  ]
});
const billed = record({
  id: 8, plate: '30-2222', billNo: 'R100', billedBy: 'บัญชี เอ', billedAt: '2026-12-24 17:00', station: 'PTT Lo.'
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
    fetchFuelRecords.mockResolvedValue([edited, billed]);
    fetchFuelCards.mockResolvedValue([card]);
    saveFuelBill.mockResolvedValue(undefined);
    saveFuelCard.mockResolvedValue(undefined);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    jest.clearAllMocks();
  });

  const render = async (permissions, module = moduleInfo) => {
    useNavigationProfile.mockReturnValue({ user: { permissions }, profileReady: true });
    await act(async () => {
      ReactDOM.render(<FuelView module={module} />, container);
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
      const input = document.querySelector(`input[aria-label="${label}"]`);
      input.value = value;
      Simulate.change(input);
    });
  };

  const choose = async (label, value) => {
    await act(async () => {
      Simulate.mouseDown(document.querySelector(`.MuiDialog-root [role="button"][aria-label="${label}"]`), { button: 0 });
    });
    await click(Array.from(document.querySelectorAll('li[role="option"]'))
      .find((item) => item.textContent === value));
  };

  it('shows a warning and calls nothing without fuel.read', async () => {
    await render(['trip.read']);
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
    expect(fetchFuelRecords).not.toHaveBeenCalled();
  });

  it('opens the cards alone from the ACCOUNT menu, without asking for the fills', async () => {
    await render(['fuel.read', 'fuel.write'], { ...moduleInfo, id: 'fuel-cards', title: 'จัดการบัตรน้ำมัน' });
    expect(Array.from(container.querySelectorAll('[role="tab"]')).map((item) => item.textContent)).toEqual(['บัตรน้ำมัน1']);
    expect(container.querySelector('tbody').textContent).toContain('VIP03');
    expect(button('+ ลงทะเบียนบัตร')).toBeTruthy();
    expect(fetchFuelRecords).not.toHaveBeenCalled();
  });

  it('lists the fills of this month with receipt and card, read-only without fuel.write', async () => {
    await render(['fuel.read']);
    expect(fetchFuelRecords.mock.calls[0][0].from).toMatch(/-01$/);
    expect(container.textContent).toContain('30-1111');
    expect(container.textContent).toContain('24 ธ.ค. 2026 15:29 น.');
    expect(container.textContent).toContain('R099');
    expect(tab('รอยืนยัน').textContent).toBe('รอยืนยัน1');
    expect(tab('ยืนยันแล้ว').textContent).toBe('ยืนยันแล้ว1');
    expect(container.textContent).not.toContain('30-2222');
    await click(tab('ยืนยันแล้ว'));
    expect(container.textContent).toContain('30-2222');
    expect(container.textContent).not.toContain('30-1111');
    expect(container.textContent).toContain('24 ธ.ค. 2026 17:00 · บัญชี เอ');
    expect(button('แก้ไข')).toBeUndefined();
    expect(container.textContent).not.toContain('ปลดล็อก');
  });

  it('shows what the driver and the office changed, newest first', async () => {
    await render(['fuel.read']);
    await click(button('แก้ 2 ครั้ง'));
    const { textContent } = document.querySelector('.MuiDialog-root');
    expect(textContent).toContain('ประวัติแก้ไข 2 ครั้ง · 30-1111');
    expect(textContent).toContain('ลิตร: 45.00 → 50.00');
    expect(textContent).toContain('มานพ ศรีสุข KPN030');
    expect(textContent).toContain('ออฟฟิศบัญชี เอ');
    expect(textContent.indexOf('16:20')).toBeLessThan(textContent.indexOf('15:40'));
  });

  it('confirms a fill with its station and a corrected odometer, then reloads', async () => {
    fetchFuelRecords.mockResolvedValue([record({ odometer: 14000 })]);
    await render(['fuel.read', 'fuel.write']);
    expect(container.textContent).toContain('เลขไมล์ผิดปกติ');
    await click(button('แก้ไข'));
    const dialog = document.querySelector('.MuiDialog-root');
    const save = () => button('✓ บันทึกและยืนยัน', dialog);
    expect(save().disabled).toBe(true); // no station yet
    await choose('ปั๊มน้ำมัน', 'Bangchak');
    expect(save().disabled).toBe(false);
    await type('เลขไมล์', '999');
    expect(save().disabled).toBe(true); // below the fill before
    await type('เลขไมล์', '1,400');
    await act(async () => { Simulate.submit(dialog.querySelector('form')); });
    await flush();
    expect(saveFuelBill).toHaveBeenCalledWith({
      id: 7, billNo: 'R099', cardId: 3, station: 'Bangchak', odometer: 1400
    }, CSRF);
    expect(container.textContent).toContain('ยืนยันรายการของ 30-1111 แล้ว');
    expect(fetchFuelRecords).toHaveBeenCalledTimes(2);
  });

  it('corrects a confirmed fill', async () => {
    await render(['fuel.read', 'fuel.write']);
    await click(tab('ยืนยันแล้ว'));
    await click(button('แก้ไข'));
    const dialog = document.querySelector('.MuiDialog-root');
    expect(dialog.textContent).toContain('ยืนยันแล้วโดย บัญชี เอ');
    await type('เลขที่ใบเสร็จ', 'R101');
    await act(async () => { Simulate.submit(dialog.querySelector('form')); });
    await flush();
    expect(saveFuelBill).toHaveBeenCalledWith({
      id: 8, billNo: 'R101', cardId: 3, station: 'PTT Lo.', odometer: 1400
    }, CSRF);
  });

  it('asks for the station again when the saved name is no longer on the list', async () => {
    fetchFuelRecords.mockResolvedValue([record({
      billedBy: 'บัญชี เอ', billedAt: '2026-12-28 16:16', station: 'ปตท.'
    })]);
    await render(['fuel.read', 'fuel.write']);
    await click(tab('ยืนยันแล้ว'));
    expect(container.textContent).toContain('ปตท.'); // the table keeps what was saved
    await click(button('แก้ไข'));
    const dialog = document.querySelector('.MuiDialog-root');
    expect(button('✓ บันทึกและยืนยัน', dialog).disabled).toBe(true);
    await choose('ปั๊มน้ำมัน', 'PTT Tr.');
    expect(button('✓ บันทึกและยืนยัน', dialog).disabled).toBe(false);
  });

  it('does not save an empty receipt and keeps the dialog open when the save is refused', async () => {
    saveFuelBill.mockRejectedValue({ response: { data: { data: { code: 'FUEL_NOT_FOUND' } } } });
    await render(['fuel.read', 'fuel.write']);
    await click(button('แก้ไข'));
    const dialog = document.querySelector('.MuiDialog-root');
    await choose('ปั๊มน้ำมัน', 'PTT Lo.');
    await type('เลขที่ใบเสร็จ', ' ');
    expect(button('✓ บันทึกและยืนยัน', dialog).disabled).toBe(true);
    await act(async () => { Simulate.submit(dialog.querySelector('form')); });
    expect(saveFuelBill).not.toHaveBeenCalled();
    await type('เลขที่ใบเสร็จ', 'R1');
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
    await type('วันออกบัตร', '01/12/2026');
    await type('วันหมดอายุบัตร', '01/11/2026');
    await type('ยอดเงินบัตร (บาท)', '5,000');
    await act(async () => { Simulate.submit(dialog.querySelector('form')); });
    expect(dialog.textContent).toContain('วันหมดอายุต้องอยู่หลังวันออกบัตร');
    expect(saveFuelCard).not.toHaveBeenCalled();
    await type('วันหมดอายุบัตร', '01/12/2029');
    await act(async () => { Simulate.submit(dialog.querySelector('form')); });
    await flush();
    expect(saveFuelCard).toHaveBeenCalledWith({
      id: null, name: 'VIP05', number: '9999888877776666', issuedOn: '2026-12-01', expiresOn: '2029-12-01', amount: 5000, note: ''
    }, CSRF);
  });
});
