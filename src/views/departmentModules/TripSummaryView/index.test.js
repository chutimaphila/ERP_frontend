/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import AssessmentOutlinedIcon from '@material-ui/icons/AssessmentOutlined';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { confirmTripsForDriver, fetchTripBilling } from 'src/services/tripBillingService';
import { cutTrip, fetchTripCompanies } from 'src/services/tripService';
import { fetchTripSummary } from 'src/services/tripSummaryService';
import { downloadSheetExcel, printSheet } from 'src/utils/tripSheetExport';
import {
  fetchCompareCompanies, fetchCompareCycles, fetchTripCompare
} from 'src/services/tripCompareService';
import TripSummaryView from './index';

jest.mock('src/services/tripCompareService', () => ({
  ...jest.requireActual('src/services/tripCompareService'),
  fetchCompareCompanies: jest.fn(),
  fetchCompareCycles: jest.fn(),
  fetchTripCompare: jest.fn()
}));

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
jest.mock('src/hooks/useNavigationProfile', () => jest.fn());
// OP's saved signature (2026-12-30): one button that picks it
jest.mock('src/views/paymentRequest/RequestSignature', () => {
  const ReactLocal = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return function MockRequestSignature({ onChange }) {
    return ReactLocal.createElement('button', {
      type: 'button', onClick: () => onChange({ image: 'data:image/png;base64,AAAA', name: 'OP A' })
    }, 'ใช้ลายเซ็นของฉัน');
  };
});
jest.mock('src/hooks/useCsrfToken', () => () => 'c'.repeat(64));
jest.mock('src/services/tripBillingService', () => ({
  fetchTripBilling: jest.fn(),
  confirmTripsForDriver: jest.fn()
}));
jest.mock('src/services/tripService', () => ({
  cutTrip: jest.fn(),
  fetchTripCompanies: jest.fn(),
  tripErrorCode: (error) => (error && error.code) || null
}));
jest.mock('src/services/tripSummaryService', () => ({
  fetchTripSummary: jest.fn()
}));
jest.mock('src/utils/tripSheetExport', () => ({
  printSheet: jest.fn(),
  downloadSheetExcel: jest.fn()
}));

const moduleInfo = {
  icon: AssessmentOutlinedIcon,
  sectionTitle: 'OPERATION CONTROL',
  title: 'สรุปเที่ยววิ่ง'
};

const base = {
  date: '2026-12-01',
  busNo: 'BE01',
  roundTime: '07:10',
  direction: 'in',
  route: 'บางแสน',
  status: 'confirmed',
  driver: { name: 'Driver A', employeeCode: 'KPN001' },
  confirmedBy: { name: 'Driver A', employeeCode: 'KPN001' },
  confirmedAtThai: '07:20',
  opConfirm: null,
  cut: null
};

const cycle = {
  start: '2026-11-26', end: '2026-12-25', until: '2026-12-28', state: 'open', editable: true
};
const runningCycle = {
  start: '2026-12-26', end: '2027-01-25', until: '2027-01-28', state: 'running', editable: true
};
const missedTrip = {
  date: '2026-12-01',
  shiftDate: '2026-12-01',
  busNo: 'BE01',
  roundTime: '07:10',
  direction: 'in',
  route: 'บางแสน',
  status: 'missed',
  by: null
};
const billing = {
  company: 'ESSILOR',
  source: 'factory',
  available: true,
  cycles: [runningCycle, cycle],
  cycle,
  extra: { received: 0, counted: 0 },
  drivers: [
    {
      name: 'Driver A',
      employeeCode: 'KPN001',
      busNos: ['BE01'],
      received: 4,
      counted: 2,
      unconfirmed: 2,
      state: 'waiting',
      confirmed: null,
      appCount: null,
      confirmsAt: null,
      trips: [
        missedTrip,
        { ...missedTrip, direction: 'out', roundTime: '17:00' },
        {
          ...missedTrip, date: '2026-12-02', status: 'confirmed', by: 'driver'
        },
        {
          ...missedTrip, date: '2026-12-03', status: 'confirmed', by: 'op'
        }
      ]
    },
    {
      name: 'Driver B',
      employeeCode: 'SUB002',
      busNos: ['VE17'],
      received: 1,
      counted: 1,
      unconfirmed: 0,
      state: 'confirmed',
      confirmed: { count: 1, at: '2026-12-26T02:12:00Z' },
      appCount: 1,
      confirmsAt: null,
      trips: [{
        ...missedTrip, busNo: 'VE17', status: 'confirmed', by: 'driver'
      }]
    }
  ]
};

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('TripSummaryView', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    fetchTripCompanies.mockResolvedValue(['ESSILOR']);
    // most tests look at the calendar month: a Backend without the billing cycles
    fetchTripBilling.mockRejectedValue(new Error('no billing'));
    fetchTripSummary.mockResolvedValue({
      company: 'ESSILOR',
      from: '2026-12-01',
      to: '2026-12-31',
      today: '2026-12-15',
      vehicles: [
        {
          busNo: 'BE01', plate: '30-3201', plateProvince: 'ชบ', driver: null
        },
        {
          busNo: 'VE17', plate: null, plateProvince: null, driver: null
        }
      ],
      trips: [
        base,
        { ...base, direction: 'out', roundTime: '17:00' },
        {
          ...base, date: '2026-12-02', status: 'cut', cut: { by: 'OP B', reason: 'ไม่ได้วิ่ง' }
        }
      ]
    });
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    jest.clearAllMocks();
  });

  const render = async (permissions) => {
    useNavigationProfile.mockReturnValue({ user: { permissions }, profileReady: true });
    await act(async () => {
      ReactDOM.render(<TripSummaryView module={moduleInfo} />, container);
    });
    await flush();
  };

  const clickText = async (text) => {
    const target = Array.from(container.querySelectorAll('[role="button"], button'))
      .find((element) => element.textContent.trim() === text);
    expect(target).toBeTruthy();
    await act(async () => { Simulate.click(target); });
  };

  const buttonIn = (root, text) => Array.from(root.querySelectorAll('button'))
    .find((element) => element.textContent.trim() === text);

  const type = async (input, value) => {
    const setValue = Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, 'value').set;
    await act(async () => {
      setValue.call(input, value);
      input.dispatchEvent(new window.Event('input', { bubbles: true }));
    });
  };

  it('shows a warning and calls nothing without trip.read', async () => {
    await render(['driver.read']);
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
    expect(fetchTripCompanies).not.toHaveBeenCalled();
    expect(fetchTripSummary).not.toHaveBeenCalled();
  });

  it('has the comparison as a tab, for the factory already chosen', async () => {
    fetchCompareCompanies.mockResolvedValue(['ESSILOR', 'OTHER']);
    const chosen = { start: '2026-10-26', end: '2026-11-25' };
    fetchCompareCycles.mockResolvedValue({ cycles: [chosen], cycle: chosen, available: true });
    fetchTripCompare.mockResolvedValue({
      company: 'ESSILOR', from: '2026-12-01', to: '2026-12-01', by: 'shift', waiting: 0, routes: [], rounds: [], vehicles: []
    });
    await render(['trip.read', 'trip_compare.read']);
    expect(fetchTripCompare).not.toHaveBeenCalled();
    await clickText('เทียบและส่งยอด');
    await flush();
    expect(fetchTripCompare).toHaveBeenCalledWith(expect.objectContaining({ company: 'ESSILOR', from: '2026-10-26', to: '2026-11-25' }));
    expect(container.textContent).not.toContain('รอบ (เดือน)');
    await clickText('ตารางเที่ยววิ่ง');
    expect(container.textContent).toContain('รอบ (เดือน)');
  });

  it('loads a calendar month and drills from the factory to a vehicle to its rounds', async () => {
    await render(['trip.read']);
    expect(fetchTripSummary).toHaveBeenCalledWith(expect.objectContaining({ company: 'ESSILOR' }));
    const { from, to } = fetchTripSummary.mock.calls[0][0];
    expect(from.slice(8)).toBe('01');
    expect(from.slice(0, 7)).toBe(to.slice(0, 7));
    expect(container.textContent).toContain('อ่านรอบบิลไม่ได้ตอนนี้ แสดงเป็นรายเดือนไปก่อน');
    expect(container.textContent).not.toContain('ยืนยันรอบบิล');

    // level 1: route × vehicle, a vehicle with no trip still has a column,
    // the cut round does not count
    expect(container.textContent).toContain('ตารางสรุปเที่ยวรถรับ-ส่งพนักงาน ESSILOR');
    expect(container.textContent).toContain('VE17');
    const totals = container.querySelectorAll('tbody tr');
    expect(totals[totals.length - 1].textContent).toBe('รวม202');

    // level 2: the vehicle's sheet with its plate and driver
    await clickText('BE01');
    expect(container.textContent).toContain('ตารางแสดงเที่ยวของพนักงานขับรถ ESSILOR');
    expect(container.textContent).toContain('ทะเบียน 30-3201 ชบ');
    expect(container.textContent).toContain('Driver A (KPN001)');

    // level 3: the route's rounds, a cell lists what happened
    await clickText('บางแสน');
    expect(container.textContent).toContain('เข้า 07:10');
    expect(container.textContent).toContain('ออก 17:00');
    await clickText('1');
    expect(document.body.textContent).toContain('สแกน 07:20 · Driver A (KPN001)');
  });

  it('exports only the table on screen to PDF and Excel (2026-12-16)', async () => {
    downloadSheetExcel.mockResolvedValue(undefined);
    await render(['trip.read']);
    await clickText('ส่งออก PDF');
    const factorySheet = printSheet.mock.calls[0][0];
    expect(factorySheet.title).toBe('ตารางสรุปเที่ยวรถรับ-ส่งพนักงาน ESSILOR');
    expect(factorySheet.logoUrl).toMatch(/essilor\.jpg$/);
    expect(factorySheet.dateText).toBe('รอบวันที่ 1 ธ.ค. 2026 – 31 ธ.ค. 2026');
    expect(factorySheet.head.map((cell) => cell.text)).toEqual(['สาย', 'BE01', 'VE17', 'รวมเที่ยว']);
    expect(factorySheet.rows[0].map((cell) => cell.text)).toEqual(['บางแสน', '2', '-', '2']);

    await clickText('BE01');
    await clickText('ส่งออก Excel');
    await flush();
    const vehicleSheet = downloadSheetExcel.mock.calls[0][0];
    expect(vehicleSheet.title).toBe('ตารางแสดงเที่ยวของพนักงานขับรถ ESSILOR');
    expect(vehicleSheet.facts).toContain('ทะเบียน 30-3201 ชบ');
    expect(vehicleSheet.head[1]).toEqual({ text: '01', sub: 'อ.' });
    expect(vehicleSheet.rows[vehicleSheet.rows.length - 1][0].text).toBe('รวม');
    expect(vehicleSheet.fileName).toBe('สรุปเที่ยววิ่ง-ESSILOR-BE01-2026-12');
  });

  describe('by billing cycle (2026-12-24)', () => {
    const all = ['trip.read', 'trip.confirm', 'trip.cut'];

    beforeEach(() => {
      fetchTripBilling.mockResolvedValue(billing);
    });

    it('shows the factory cycle, the number to follow and the drivers under the table', async () => {
      await render(all);
      expect(fetchTripBilling).toHaveBeenCalledWith({ company: 'ESSILOR', start: null });
      expect(fetchTripSummary).toHaveBeenCalledTimes(1);
      expect(fetchTripSummary).toHaveBeenCalledWith({
        company: 'ESSILOR', from: '2026-11-26', to: '2026-12-25', by: 'shift'
      });
      expect(container.textContent).toContain('แก้เที่ยวของรอบบิลนี้ได้ถึง 28 ธ.ค. 2026');
      expect(container.querySelector('[title="คนที่ยังต้องตาม"]').textContent).toBe('1');
      const rows = container.querySelectorAll('tbody tr');
      expect(rows[rows.length - 1].textContent).toBe('คนขับยืนยันรอบบิลรอคนขับกด✓ 26 ธ.ค.1 / 2 คน');

      await clickText('ส่งออก PDF');
      const sheet = printSheet.mock.calls[0][0];
      expect(sheet.rows[sheet.rows.length - 1].map((cell) => cell.text))
        .toEqual(['คนขับยืนยันรอบบิล', 'รอคนขับกด', '✓ 26 ธ.ค.', '1 / 2 คน']);
      expect(sheet.fileName).toBe('สรุปเที่ยววิ่ง-ESSILOR-2026-12-01-2026-12-31');

      // the other cycle, then the calendar month
      await act(async () => { Simulate.click(container.querySelector('[aria-label="รอบบิลถัดไป"]')); });
      await flush();
      expect(fetchTripBilling).toHaveBeenLastCalledWith({ company: 'ESSILOR', start: '2026-12-26' });
      await clickText('เดือน');
      await flush();
      expect(container.textContent).not.toContain('ยืนยันรอบบิล');
    });

    it('confirms the ticked rounds with one reason and loads the new numbers', async () => {
      confirmTripsForDriver.mockResolvedValue({
        confirmed: 1,
        failed: [{
          date: '2026-12-01', busNo: 'BE01', roundTime: '17:00', direction: 'out', code: 'TRIP_ALREADY_CONFIRMED'
        }]
      });
      await render(all);
      await clickText('คนขับยืนยันเที่ยว1');
      expect(container.textContent).toContain('คนขับยืนยันแล้ว 1 / 2 คน');
      expect(container.textContent).toContain('26 ธ.ค. 2026 · 09:12 น.');
      await clickText('ต้องตาม 1');
      expect(container.textContent).not.toContain('Driver B');
      await clickText('ดูและยืนยันแทน');

      const dialog = document.querySelector('[role="dialog"]');
      expect(dialog.textContent).toContain('Driver A (KPN001) · BE01');
      expect(dialog.querySelectorAll('tbody tr').length).toBe(2);
      expect(buttonIn(dialog, '✓ ยืนยันแทน 0 เที่ยว').disabled).toBe(true);
      await act(async () => { dialog.querySelector('[aria-label="เลือกทุกเที่ยวที่ยังไม่ยืนยัน"]').click(); });
      // a reason is required
      expect(buttonIn(dialog, '✓ ยืนยันแทน 2 เที่ยว').disabled).toBe(true);
      await type(dialog.querySelector('input[type="text"]'), 'คนขับยังไม่ได้เริ่มใช้แอป');
      // OP signs first (2026-12-30)
      expect(buttonIn(dialog, '✓ ยืนยันแทน 2 เที่ยว').disabled).toBe(true);
      await act(async () => { Simulate.click(buttonIn(dialog, 'ใช้ลายเซ็นของฉัน')); });
      await act(async () => { Simulate.click(buttonIn(dialog, '✓ ยืนยันแทน 2 เที่ยว')); });
      await flush();

      expect(confirmTripsForDriver).toHaveBeenCalledWith({
        company: 'ESSILOR',
        reason: 'คนขับยังไม่ได้เริ่มใช้แอป',
        rounds: billing.drivers[0].trips.slice(0, 2),
        signature: { image: 'data:image/png;base64,AAAA', name: 'OP A' }
      }, 'c'.repeat(64));
      expect(dialog.textContent).toContain('ยืนยันแทนแล้ว 1 เที่ยว');
      expect(dialog.textContent).toContain('คนขับยืนยันรอบนี้แล้ว');
      expect(fetchTripBilling).toHaveBeenCalledTimes(2);
      expect(fetchTripSummary).toHaveBeenCalledTimes(2);
    });

    it('cuts one round only after a reason in a second step', async () => {
      cutTrip.mockResolvedValue({ cut: {} });
      await render(all);
      await clickText('คนขับยืนยันเที่ยว1');
      await clickText('ดูและยืนยันแทน');
      const dialog = document.querySelector('[role="dialog"]');
      await act(async () => { Simulate.click(buttonIn(dialog, 'ตัดเที่ยว')); });
      expect(cutTrip).not.toHaveBeenCalled();
      const second = document.querySelectorAll('[role="dialog"]')[1];
      expect(second.textContent).toContain('ยกเลิกไม่ได้');
      expect(buttonIn(second, 'ยืนยันตัดเที่ยว').disabled).toBe(true);
      await type(second.querySelector('input'), 'วิ่งซ้ำ');
      await act(async () => { Simulate.click(buttonIn(second, 'ยืนยันตัดเที่ยว')); });
      await flush();
      expect(cutTrip).toHaveBeenCalledWith(
        { ...missedTrip, company: 'ESSILOR', reason: 'วิ่งซ้ำ' },
        'c'.repeat(64)
      );
      expect(fetchTripBilling).toHaveBeenCalledTimes(2);
    });

    it('lets the head of Operation confirm and cut in a factory that is not assigned', async () => {
      fetchTripCompanies.mockResolvedValue([]);
      fetchCompareCompanies.mockResolvedValue(['ESSILOR']);
      await render(all.concat('trip_compare.read'));
      expect(fetchTripSummary).toHaveBeenCalledWith(expect.objectContaining({ company: 'ESSILOR' }));
      await clickText('คนขับยืนยันเที่ยว1');
      await clickText('ดูและยืนยันแทน');
      expect(buttonIn(document.querySelector('[role="dialog"]'), 'ตัดเที่ยว')).toBeTruthy();
    });

    it('is view only without the permissions and once the cycle is closed', async () => {
      await render(['trip.read']);
      await clickText('คนขับยืนยันเที่ยว1');
      expect(container.textContent).not.toContain('ดูและยืนยันแทน');
      await clickText('ดูรายวัน');
      let dialog = document.querySelector('[role="dialog"]');
      expect(dialog.textContent).not.toContain('ตัดเที่ยว');
      expect(dialog.querySelector('input')).toBeNull();
      ReactDOM.unmountComponentAtNode(container);

      const closed = { ...cycle, state: 'closed', editable: false };
      fetchTripBilling.mockResolvedValue({
        ...billing, cycle: closed, cycles: [closed], drivers: [{ ...billing.drivers[0], state: 'missed' }]
      });
      await render(all);
      expect(container.textContent).toContain('รอบบิลนี้ปิดแล้ว ดูได้อย่างเดียว');
      await clickText('คนขับยืนยันเที่ยว');
      expect(container.textContent).toContain('ไม่ได้ยืนยัน');
      await clickText('ดูรายวัน');
      dialog = document.querySelector('[role="dialog"]');
      expect(dialog.querySelector('input')).toBeNull();
      expect(buttonIn(dialog, 'ตัดเที่ยว')).toBeUndefined();
    });
  });
});
