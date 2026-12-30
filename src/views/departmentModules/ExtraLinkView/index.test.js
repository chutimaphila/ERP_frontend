/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import LinkOutlinedIcon from '@material-ui/icons/LinkOutlined';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { fetchTripCompanies } from 'src/services/tripService';
import {
  createExtraLink, deleteExtraDriver, fetchExtraDrivers, fetchExtraVehicles, matchExtraDriver,
  revokeExtraLink, saveExtraSlip, showExtraLink, showExtraSlip
} from 'src/services/extraLinkService';
import { printHtml } from 'src/utils/tripSheetExport';
import ExtraLinkView from './index';

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
jest.mock('src/hooks/useNavigationProfile', () => jest.fn());
jest.mock('src/auth/developmentAuth', () => ({
  productionErpAuthEnabled: true, localMsalAuthEnabled: false, developmentAuthEnabled: false
}));
jest.mock('src/context/StandaloneErpAuthContext', () => ({
  useStandaloneErpAuth: () => ({ user: { csrfToken: 'b'.repeat(64) } })
}));
jest.mock('src/context/LocalAccountProfileContext', () => ({
  useLocalAccountProfile: () => ({ profile: null })
}));
jest.mock('src/services/tripService', () => ({
  ...jest.requireActual('src/services/tripService'),
  fetchTripCompanies: jest.fn()
}));
jest.mock('src/services/extraLinkService', () => ({
  ...jest.requireActual('src/services/extraLinkService'),
  fetchExtraVehicles: jest.fn(),
  createExtraLink: jest.fn(),
  showExtraLink: jest.fn(),
  revokeExtraLink: jest.fn(),
  saveExtraSlip: jest.fn(),
  showExtraSlip: jest.fn(),
  fetchExtraDrivers: jest.fn(),
  matchExtraDriver: jest.fn(),
  deleteExtraDriver: jest.fn()
}));
jest.mock('src/utils/tripSheetExport', () => ({ printHtml: jest.fn() }));

const moduleInfo = { icon: LinkOutlinedIcon, sectionTitle: 'OPERATION CONTROL', title: 'ลิงก์รถเสริม' };
const CSRF = 'b'.repeat(64);
const rounds = [
  {
    roundTime: '07:10', direction: 'in', route: 'ห้วยกุ่ม', from: 'A', to: 'B', passengerCount: 14, status: 'confirmed', confirmedAt: null
  },
  {
    roundTime: '17:00', direction: 'out', route: 'ห้วยกุ่ม', from: 'B', to: 'A', passengerCount: 14, status: 'upcoming', confirmedAt: null
  }
];
const link = {
  id: 7,
  company: 'AFT',
  date: '2026-12-22',
  busNo: 'AFT14',
  driverName: 'สมหญิง คนนอก',
  plate: 'กข 1234',
  state: 'active',
  validUntil: '2026-12-23T16:59:59Z',
  lastLoginAt: null,
  createdBy: 'OP A',
  createdAt: '2026-12-22T01:00:00Z'
};
const answer = { link, code: '482915', url: 'https://example.test/kpndriver/x/abc' };

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('ExtraLinkView', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    fetchTripCompanies.mockResolvedValue(['AFT']);
    fetchExtraVehicles.mockResolvedValue({
      company: 'AFT',
      date: '2026-12-22',
      today: '2026-12-22',
      vehicles: [
        {
          busNo: 'AFT12', extraNo: 1, passengerCount: 14, confirmed: 0, total: 2, rounds, link: null
        },
        {
          busNo: 'AFT14', extraNo: 2, passengerCount: 9, confirmed: 1, total: 2, rounds, link
        }
      ]
    });
    createExtraLink.mockResolvedValue(answer);
    showExtraLink.mockResolvedValue(answer);
    revokeExtraLink.mockResolvedValue({ revoked: true });
    fetchExtraDrivers.mockResolvedValue([]);
    matchExtraDriver.mockResolvedValue(null);
    deleteExtraDriver.mockResolvedValue(true);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    jest.clearAllMocks();
  });

  const render = async (permissions) => {
    useNavigationProfile.mockReturnValue({ user: { permissions }, profileReady: true });
    await act(async () => {
      ReactDOM.render(<ExtraLinkView module={moduleInfo} />, container);
    });
    await flush();
  };
  const button = (name, root = document) => Array.from(root.querySelectorAll('button'))
    .find((item) => item.textContent.trim() === name);
  const click = async (element) => {
    await act(async () => { Simulate.click(element); });
    await flush();
  };
  const rowOf = (busNo) => Array.from(container.querySelectorAll('tbody tr'))
    .find((row) => row.textContent.includes(busNo));

  it('shows a warning and calls nothing without trip.read', async () => {
    await render(['conduct.read']);
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
    expect(fetchExtraVehicles).not.toHaveBeenCalled();
  });

  it('lists the day\'s extra vehicles, read-only without trip.confirm', async () => {
    await render(['trip.read']);
    expect(fetchExtraVehicles).toHaveBeenCalledWith({ company: 'AFT', date: expect.any(String) });
    expect(rowOf('AFT12').textContent).toContain('ยังไม่สร้าง');
    expect(rowOf('AFT12').textContent).toContain('รถเสริม 1');
    expect(rowOf('AFT14').textContent).toContain('รถเสริม 2');
    expect(rowOf('AFT12').textContent).toContain('เข้า 07:10 · ออก 17:00');
    expect(rowOf('AFT14').textContent).toContain('สมหญิง คนนอก');
    expect(rowOf('AFT14').textContent).toContain('1 / 2');
    expect(container.textContent).toContain('รถเสริมวันนี้ 2 คัน · ยืนยันแล้ว 1 / 4 เที่ยว');
    expect(button('สร้างลิงก์', container)).toBeUndefined();
    expect(container.textContent).toContain('ดูได้อย่างเดียว');
  });

  it('makes a link and shows the code with the message to send', async () => {
    await render(['trip.read', 'trip.confirm']);
    await click(button('สร้างลิงก์', rowOf('AFT12')));
    const dialog = document.querySelector('.MuiDialog-root');
    expect(dialog.textContent).toContain('สร้างลิงก์รถเสริม 1 (AFT12) · AFT');
    const name = dialog.querySelector('input[aria-label="ชื่อคนขับพิเศษ"]');
    const plate = dialog.querySelector('input[aria-label="ทะเบียนรถ"]');
    await act(async () => { Simulate.change(name, { target: { value: 'สมหญิง คนนอก' } }); });
    await act(async () => { Simulate.change(plate, { target: { value: 'กข 1234' } }); });
    await click(button('สร้างลิงก์ + รหัส', dialog));
    expect(createExtraLink).toHaveBeenCalledWith({
      company: 'AFT', date: '2026-12-22', busNo: 'AFT12', driverName: 'สมหญิง คนนอก', plate: 'กข 1234'
    }, CSRF);
    const shown = document.querySelector('.MuiDialog-root');
    expect(shown.textContent).toContain('482915');
    expect(shown.textContent).toContain('เปิดลิงก์: https://example.test/kpndriver/x/abc');
    expect(fetchExtraVehicles).toHaveBeenCalledTimes(2);
  });

  const saved = {
    id: 3,
    name: 'สมชาย ขับดี',
    plate: 'กข 9999',
    phone: '0899999999',
    bank: 'กรุงเทพ',
    branchCode: '0123',
    accountNumber: null,
    accountName: 'สมชาย ขับดี',
    accountLast4: '7890',
    hasBankBook: true,
    lastCompany: 'AFT',
    lastDate: '2026-12-29'
  };

  it('fills the link\'s name and plate from a driver who ran before', async () => {
    fetchExtraDrivers.mockResolvedValue([saved]);
    jest.useFakeTimers();
    try {
      await render(['trip.read', 'trip.confirm']);
      await click(button('สร้างลิงก์', rowOf('AFT12')));
      const dialog = document.querySelector('.MuiDialog-root');
      await act(async () => {
        Simulate.focus(dialog.querySelector('input[aria-label="คนขับที่เคยวิ่ง"]'));
      });
      await act(async () => { jest.advanceTimersByTime(400); });
      await flush();
      expect(fetchExtraDrivers).toHaveBeenCalledWith('');
      expect(dialog.textContent).toContain('กรุงเทพ ···7890');
      await click(Array.from(dialog.querySelectorAll('button'))
        .find((item) => item.textContent.startsWith('สมชาย ขับดี')));
      expect(dialog.querySelector('input[aria-label="ชื่อคนขับพิเศษ"]').value).toBe('สมชาย ขับดี');
      expect(dialog.querySelector('input[aria-label="ทะเบียนรถ"]').value).toBe('กข 9999');
    } finally {
      jest.useRealTimers();
    }
  });

  it('lists the saved drivers and deletes one after asking', async () => {
    fetchExtraDrivers.mockResolvedValue([saved]);
    jest.useFakeTimers();
    try {
      await render(['trip.read', 'trip.confirm']);
      await click(button('👥\u00a0คนขับที่เคยวิ่ง', container));
      await act(async () => { jest.advanceTimersByTime(400); });
      await flush();
      const dialog = document.querySelector('.MuiDialog-root');
      expect(dialog.textContent).toContain('สมชาย ขับดี');
      expect(dialog.textContent).toContain('มีสำเนาสมุดบัญชี');
      await click(button('ลบ', dialog));
      expect(deleteExtraDriver).not.toHaveBeenCalled();
      expect(document.querySelector('.MuiDialog-root').textContent).toContain('ใบสรุปที่ทำไปแล้วยังอยู่ครบ');
      await click(button('ลบ', document.querySelector('.MuiDialog-root')));
      expect(deleteExtraDriver).toHaveBeenCalledWith(3, CSRF);
      expect(document.querySelector('.MuiDialog-root').textContent).toContain('ยังไม่มีคนขับที่ตรงกัน');
    } finally {
      jest.useRealTimers();
    }
  });

  it('hides the saved drivers without trip.confirm', async () => {
    await render(['trip.read']);
    expect(button('👥\u00a0คนขับที่เคยวิ่ง', container)).toBeUndefined();
  });

  it('shows the code again and cancels a link after confirming', async () => {
    await render(['trip.read', 'trip.confirm']);
    await click(button('ดูรหัส', rowOf('AFT14')));
    expect(showExtraLink).toHaveBeenCalledWith(7, CSRF);
    expect(document.querySelector('.MuiDialog-root').textContent).toContain('482915');
    await click(button('ปิด', document.querySelector('.MuiDialog-root')));

    await click(button('ยกเลิก', rowOf('AFT14')));
    expect(revokeExtraLink).not.toHaveBeenCalled();
    await click(button('ยกเลิกลิงก์', document.querySelector('.MuiDialog-root')));
    expect(revokeExtraLink).toHaveBeenCalledWith(7, CSRF);
    expect(container.textContent).toContain('ยกเลิกลิงก์ของรถเสริม 2 (AFT14) แล้ว');
  });

  const slip = {
    company: 'AFT',
    date: '2026-12-22',
    busNo: 'AFT14',
    tripCount: 1,
    bank: 'กสิกรไทย',
    branchCode: '',
    files: [],
    accountNumber: '1234567890',
    accountName: 'สมหญิง <คนนอก>',
    phone: '0812345678',
    by: 'OP A',
    at: '2026-12-22T11:30:00Z'
  };
  const listWith = (mark, confirmed = 1) => fetchExtraVehicles.mockResolvedValue({
    company: 'AFT',
    date: '2026-12-22',
    today: '2026-12-22',
    vehicles: [{
      busNo: 'AFT14', extraNo: 2, passengerCount: 9, confirmed, total: 2, rounds, link, slip: mark
    }]
  });

  it('makes a payment slip once the account is complete, then prints it', async () => {
    saveExtraSlip.mockResolvedValue({ slip, driver: null });
    await render(['trip.read', 'trip.confirm']);
    expect(rowOf('AFT12').textContent).toContain('ยังไม่มีเที่ยวที่ยืนยัน');
    await click(button('ทำใบ 1 เที่ยว', rowOf('AFT14')));
    const dialog = document.querySelector('.MuiDialog-root');
    expect(dialog.textContent).toContain('✓ เข้า 07:10 · ห้วยกุ่ม');
    expect(dialog.textContent).not.toContain('ออก 17:00');
    expect(dialog.querySelector('input[aria-label="ชื่อบัญชี"]').value).toBe('สมหญิง คนนอก');
    await click(button('ทำใบสรุป', dialog));
    expect(saveExtraSlip).not.toHaveBeenCalled();
    expect(dialog.textContent).toContain('เลือกธนาคาร');
    expect(dialog.textContent).toContain('ใส่ตัวเลข 10–15 หลัก');

    await act(async () => { Simulate.mouseDown(dialog.querySelector('#slip-bank'), { button: 0 }); });
    await click(Array.from(document.querySelectorAll('[role="option"]')).find((item) => item.textContent === 'กสิกรไทย'));
    await act(async () => { Simulate.change(dialog.querySelector('input[aria-label="เลขที่บัญชี"]'), { target: { value: '123-4-56789-0' } }); });
    await click(button('ทำใบสรุป', dialog));
    expect(saveExtraSlip).toHaveBeenCalledWith({
      company: 'AFT',
      date: '2026-12-22',
      busNo: 'AFT14',
      bank: 'กสิกรไทย',
      branchCode: '',
      accountNumber: '123-4-56789-0',
      accountName: 'สมหญิง คนนอก',
      phone: '',
      driverId: null,
      useBankBook: false
    }, CSRF);
    expect(fetchExtraVehicles).toHaveBeenCalledTimes(2);
    expect(dialog.textContent).toContain('ใบสรุปเที่ยวรถเสริม');
    expect(dialog.textContent).toContain('123-4-56789-0');
    await click(button('พิมพ์ / บันทึก PDF', dialog));
    const html = printHtml.mock.calls[0][0];
    expect(html).toContain('123-4-56789-0');
    expect(html).toContain('โทร 081-234-5678');
    expect(html).toContain('สมหญิง &lt;คนนอก&gt;');
    expect(html).not.toContain('ออก 17:00');
  });

  it('opens a slip made before, and asks to remake it when the trips changed', async () => {
    listWith({ tripCount: 2, by: 'OP A', at: slip.at });
    showExtraSlip.mockResolvedValue({ ...slip, tripCount: 2 });
    await render(['trip.read', 'trip.confirm']);
    expect(rowOf('AFT14').textContent).toContain('✓ ทำใบแล้ว 2 เที่ยว');
    expect(rowOf('AFT14').textContent).toContain('⚠ ตอนนี้ยืนยันแล้ว 1 เที่ยว');
    await click(button('เปิดใบ', rowOf('AFT14')));
    expect(showExtraSlip).toHaveBeenCalledWith({ company: 'AFT', date: '2026-12-22', busNo: 'AFT14' }, CSRF);
    const dialog = document.querySelector('.MuiDialog-root');
    expect(dialog.textContent).toContain('เปลี่ยนจาก 2 เป็น 1 เที่ยว');
    expect(button('พิมพ์ / บันทึก PDF', dialog).disabled).toBe(true);
    await click(button('แก้ไข', dialog));
    expect(dialog.querySelector('input[aria-label="เลขที่บัญชี"]').value).toBe('1234567890');
  });

  it('shows only that a slip was made without trip.confirm', async () => {
    listWith({ tripCount: 1, by: 'OP A', at: slip.at });
    await render(['trip.read']);
    expect(rowOf('AFT14').textContent).toContain('✓ ทำใบแล้ว 1 เที่ยว');
    expect(button('เปิดใบ', container)).toBeUndefined();
    expect(showExtraSlip).not.toHaveBeenCalled();
  });
});
