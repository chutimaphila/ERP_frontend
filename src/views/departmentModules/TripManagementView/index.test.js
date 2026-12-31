/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import DirectionsBusOutlinedIcon from '@material-ui/icons/DirectionsBusOutlined';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import {
  confirmTripForDriver, cutTrip, fetchTripCompanies, fetchTrips, unlockTrip
} from 'src/services/tripService';
import { downloadSheetExcel, printSheet } from 'src/utils/tripSheetExport';
import TripManagementView from './index';

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
jest.mock('./ScanMap', () => {
  const ReactForMap = jest.requireActual('react');
  return () => ReactForMap.createElement('div', { 'data-testid': 'scan-map' });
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
// the page opens on Bangkok's today: fixed for the tests
jest.mock('./tripRows', () => ({ ...jest.requireActual('./tripRows'), bangkokToday: () => '2026-12-10' }));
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
  fetchTripCompanies: jest.fn(),
  fetchTrips: jest.fn(),
  unlockTrip: jest.fn(),
  confirmTripForDriver: jest.fn(),
  cutTrip: jest.fn(),
  tripErrorCode: (error) => (error && error.code) || null
}));
jest.mock('src/utils/tripSheetExport', () => ({
  printSheet: jest.fn(),
  downloadSheetExcel: jest.fn()
}));

const moduleInfo = {
  icon: DirectionsBusOutlinedIcon,
  sectionTitle: 'OPERATION CONTROL',
  title: 'จัดการเที่ยววิ่ง'
};

const missed = {
  date: '2026-12-10',
  busNo: 'S05',
  roundTime: '17:00',
  direction: 'out',
  route: 'Route 1',
  passengerCount: 12,
  out: '17:00',
  arrive: '18:10',
  from: 'Factory',
  to: 'Stop 9',
  removedFromPlan: false,
  driver: { name: 'Driver A', employeeCode: 'SUB001' },
  status: 'missed',
  confirmedAtThai: null,
  confirmedBy: null,
  location: null,
  flags: [],
  unlock: null,
  opConfirm: null,
  cut: null,
  canUnlock: true,
  canConfirm: true,
  canCut: true
};
const confirmed = {
  ...missed,
  busNo: 'S01',
  roundTime: '08:00',
  direction: 'in',
  route: 'Route 2',
  status: 'confirmed',
  confirmedAt: '2026-12-10T01:55:00Z',
  confirmedAtThai: '08:55',
  confirmedBy: { name: 'Driver B', employeeCode: 'KPN002' },
  driver: { name: 'Driver B', employeeCode: 'KPN002' },
  location: {
    status: 'away',
    distanceM: 1500,
    nearMeters: 300,
    phone: { lat: 13.1, lng: 100.9, accuracyM: 15 },
    vehicle: { lat: 13.11, lng: 100.91, at: '2026-12-10T01:54:00Z' }
  },
  flags: ['away', 'shared_code'],
  canUnlock: false,
  canConfirm: false,
  canCut: true
};

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('TripManagementView', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    fetchTripCompanies.mockResolvedValue(['SOLSTICE']);
    fetchTrips.mockImplementation(async ({ company, date }) => ({
      company, date, today: '2026-12-11', trips: [missed, confirmed]
    }));
    unlockTrip.mockResolvedValue({ duplicate: false, until: '2026-12-12T02:00:00Z', driver: missed.driver });
    confirmTripForDriver.mockResolvedValue({ opConfirm: { at: '2026-12-11T03:00:00Z', by: 'OP', reason: 'มือถือพัง' }, driver: missed.driver });
    cutTrip.mockResolvedValue({ cut: { at: '2026-12-11T03:00:00Z', by: 'OP', reason: 'วิ่งซ้ำ' } });
    downloadSheetExcel.mockResolvedValue(undefined);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    jest.clearAllMocks();
  });

  const render = async (permissions) => {
    useNavigationProfile.mockReturnValue({ user: { permissions }, profileReady: true });
    await act(async () => {
      ReactDOM.render(<TripManagementView module={moduleInfo} />, container);
    });
    await flush();
  };

  const buttonsNamed = (name) => Array.from(document.querySelectorAll('button'))
    .filter((button) => button.textContent.trim() === name);
  const panelButton = (text) => Array.from(document.querySelectorAll('.MuiDrawer-paper button'))
    .find((button) => button.textContent.includes(text));
  const cellOf = (state) => container.querySelector(`td[data-state="${state}"]`);
  const openCell = async (state) => {
    await act(async () => { Simulate.click(cellOf(state)); });
  };
  const panelText = () => (document.querySelector('.MuiDrawer-paper') || { textContent: '' }).textContent;

  it('shows a warning and calls nothing without trip.read', async () => {
    await render(['driver.read']);
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
    expect(fetchTripCompanies).not.toHaveBeenCalled();
    expect(fetchTrips).not.toHaveBeenCalled();
  });

  it('shows the day as a grid: rounds × vehicles under the sheet header', async () => {
    await render(['trip.read']);
    expect(fetchTrips).toHaveBeenCalledWith(expect.objectContaining({ company: 'SOLSTICE' }));
    expect(container.textContent).toContain('เอกสารการรับ - ส่งพนักงานสำหรับพนักงานขับรถ');
    expect(container.textContent).toContain('วันพฤหัสบดี ที่ 10 ธันวาคม 2026');
    expect(container.querySelector('img[alt="SOLSTICE"]')).not.toBeNull();

    const rows = container.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(3); // เข้า 08:00, ออก 17:00, totals
    expect(rows[0].textContent).toContain('เข้า 08:00');
    expect(rows[1].textContent).toContain('ออก 17:00');
    const heads = container.querySelectorAll('thead th');
    expect(heads[1].textContent).toBe('S01Driver B');
    expect(heads[2].textContent).toBe('S05Driver A');

    const scanned = cellOf('scanned');
    expect(scanned.textContent).toContain('Route 2');
    expect(scanned.textContent).toContain('✓ 08:55');
    expect(scanned.textContent).toContain('⚠'); // scan warnings marked in the cell
    expect(scanned.style.background).toBeTruthy();
    expect(cellOf('missed').textContent).toContain('✕ ไม่ได้สแกน');
    expect(rows[2].textContent).toContain('1/2');
    expect(container.textContent).toContain('ยืนยันแล้ว 1 / 2 เที่ยว');
  });

  it('opens a scanned round with its warnings and the map of the scan', async () => {
    await render(['trip.read']);
    await openCell('scanned');
    const text = panelText();
    expect(text).toContain('S01 · Route 2');
    expect(text).toContain('Driver B · KPN002');
    expect(text).toContain('⚠ สแกนห่างจากรถ 1,500 ม.');
    expect(text).toContain('⚠ รหัสนี้ใช้บน LINE หลายเครื่องใน 7 วัน');
    expect(text).toContain('มือถือคนขับ (±15 ม.)');
    expect(document.querySelector('[data-testid="scan-map"]')).not.toBeNull();
    const maps = Array.from(document.querySelectorAll('.MuiDrawer-paper a')).map((link) => link.getAttribute('href'));
    expect(maps).toEqual([
      'https://www.google.com/maps/search/?api=1&query=13.1,100.9',
      'https://www.google.com/maps/search/?api=1&query=13.11,100.91'
    ]);
    expect(text).toContain('ไม่มีอะไรต้องทำกับเที่ยวนี้'); // trip.read only
  });

  it('unlocks a missed round from its panel, then reloads', async () => {
    await render(['trip.read', 'trip.unlock']);
    await openCell('missed');
    expect(panelText()).toContain('Driver A · SUB001');
    expect(panelButton('ยืนยันแทนคนขับ')).toBeUndefined();
    await act(async () => { Simulate.click(buttonsNamed('ปลดล็อก').pop()); });
    await flush();

    expect(unlockTrip).toHaveBeenCalledWith({
      company: 'SOLSTICE', date: '2026-12-10', busNo: 'S05', roundTime: '17:00', direction: 'out', reason: ''
    }, 'b'.repeat(64));
    expect(fetchTrips).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('ปลดล็อกรอบ 17:00 ขาออก รถ S05 แล้ว');
  });

  it('tells who will scan an unlocked round that had no driver', async () => {
    fetchTrips.mockResolvedValue({
      company: 'AFC', date: '2026-12-01', today: '2026-12-14', trips: [{ ...missed, driver: null }]
    });
    await render(['trip.read', 'trip.unlock']);
    await openCell('missed');
    expect(panelText()).toContain('ยังไม่มีคนขับผูกรถตอนเวลารอบ');
    expect(panelText()).toContain('คนขับที่ผูกรถคันนี้อยู่');
  });

  it('shows why a round cannot be unlocked', async () => {
    unlockTrip.mockRejectedValue({ code: 'TRIP_CUT', message: 'x' });
    await render(['trip.read', 'trip.unlock']);
    await openCell('missed');
    await act(async () => { Simulate.click(buttonsNamed('ปลดล็อก').pop()); });
    await flush();
    expect(panelText()).toContain('รอบนี้ถูกตัดเที่ยวแล้ว');
  });

  it('confirms a round for the driver only with a reason', async () => {
    await render(['trip.read', 'trip.unlock', 'trip.confirm']);
    await openCell('missed');
    await act(async () => { Simulate.click(panelButton('ยืนยันแทนคนขับ')); });
    const submit = buttonsNamed('ยืนยันแทน').pop();
    expect(submit.disabled).toBe(true); // no reason yet

    const input = document.querySelector('.MuiDrawer-paper textarea');
    await act(async () => { Simulate.change(input, { target: { value: 'มือถือพัง' } }); });
    expect(buttonsNamed('ยืนยันแทน').pop().disabled).toBe(true); // OP signs first (2026-12-30)
    await act(async () => { Simulate.click(buttonsNamed('ใช้ลายเซ็นของฉัน').pop()); });
    await act(async () => { Simulate.click(buttonsNamed('ยืนยันแทน').pop()); });
    await flush();

    expect(confirmTripForDriver).toHaveBeenCalledWith({
      company: 'SOLSTICE',
      date: '2026-12-10',
      busNo: 'S05',
      roundTime: '17:00',
      direction: 'out',
      reason: 'มือถือพัง',
      signature: { image: 'data:image/png;base64,AAAA', name: 'OP A' }
    }, 'b'.repeat(64));
    expect(container.textContent).toContain('นับเที่ยวให้ Driver A (SUB001)');
  });

  it('cuts a scanned round after the warning, and shows a cut round in grey', async () => {
    await render(['trip.read', 'trip.cut']);
    await openCell('scanned');
    expect(panelText()).toContain('ตัดแล้วยกเลิกไม่ได้'); // the only action is chosen already
    const input = document.querySelector('.MuiDrawer-paper textarea');
    await act(async () => { Simulate.change(input, { target: { value: 'วิ่งซ้ำ' } }); });
    await act(async () => { Simulate.click(buttonsNamed('ตัดเที่ยว').pop()); });
    await flush();
    expect(cutTrip).toHaveBeenCalledWith(expect.objectContaining({ busNo: 'S01', roundTime: '08:00', reason: 'วิ่งซ้ำ' }), 'b'.repeat(64));
    expect(container.textContent).toContain('ตัดเที่ยว รอบ 08:00 ขาเข้า รถ S01 แล้ว');

    fetchTrips.mockResolvedValue({
      company: 'SOLSTICE',
      date: '2026-12-10',
      today: '2026-12-11',
      trips: [{
        ...confirmed, status: 'cut', canCut: false, cut: { at: '2026-12-11T03:00:00Z', by: 'OP Nat', reason: 'วิ่งซ้ำ' }
      }]
    });
    ReactDOM.unmountComponentAtNode(container);
    await render(['trip.read', 'trip.cut']);
    expect(cellOf('cut').textContent).toContain('✂ ตัดเที่ยว');
    expect(cellOf('cut').textContent).toContain('วิ่งซ้ำ');
    expect(container.querySelectorAll('tbody tr')[1].textContent).toContain('0/0'); // a cut round is not counted
    await openCell('cut');
    expect(panelText()).toContain('OP Nat');
  });

  it('moves day by day, never past today', async () => {
    await render(['trip.read']);
    const next = document.querySelector('[aria-label="วันถัดไป"]');
    expect(next.disabled).toBe(false);
    await act(async () => { Simulate.click(next); });
    await flush();
    expect(fetchTrips).toHaveBeenLastCalledWith({ company: 'SOLSTICE', date: '2026-12-11', by: 'shift' });
    expect(document.querySelector('[aria-label="วันถัดไป"]').disabled).toBe(true);
    await act(async () => { Simulate.click(document.querySelector('[aria-label="วันก่อนหน้า"]')); });
    await flush();
    expect(fetchTrips).toHaveBeenLastCalledWith({ company: 'SOLSTICE', date: '2026-12-10', by: 'shift' });
  });

  /** Another browser tab for a while, then back: the page refreshes by itself. */
  let away = 0;
  const comeBackLater = async () => {
    away += 1;
    const later = Date.now() + away * 2 * 60 * 1000;
    const clock = jest.spyOn(Date, 'now').mockImplementation(() => later);
    await act(async () => { document.dispatchEvent(new Event('visibilitychange')); });
    clock.mockRestore();
  };

  it('keeps the chosen day on coming back, and the grid when a refresh by itself fails', async () => {
    await render(['trip.read']);
    await act(async () => { Simulate.click(document.querySelector('[aria-label="วันถัดไป"]')); });
    await flush();
    ReactDOM.unmountComponentAtNode(container);
    await render(['trip.read']);
    expect(fetchTrips).toHaveBeenLastCalledWith({ company: 'SOLSTICE', date: '2026-12-11', by: 'shift' });

    const calls = fetchTrips.mock.calls.length;
    fetchTrips.mockResolvedValueOnce({ company: 'SOLSTICE', date: '2026-12-11', trips: [confirmed] });
    await comeBackLater();
    await flush();
    expect(fetchTrips).toHaveBeenCalledTimes(calls + 1);
    expect(container.textContent).toContain('ยืนยันแล้ว 1 / 1 เที่ยว');

    fetchTrips.mockRejectedValueOnce({ code: 'TRIP_SERVICE_UNAVAILABLE' });
    await comeBackLater();
    await flush();
    expect(fetchTrips).toHaveBeenCalledTimes(calls + 2);
    expect(container.querySelector('.MuiAlert-standardError')).not.toBeNull();
    expect(container.textContent).toContain('ยืนยันแล้ว 1 / 1 เที่ยว');
  });

  it('counts by shift day by default and switches to calendar days (2026-12-18)', async () => {
    fetchTrips.mockImplementation(async ({ company, date, by }) => ({
      company,
      date,
      by,
      today: '2026-12-11',
      trips: by === 'shift' ? [confirmed, {
        ...missed, date: '2026-12-11', shiftDate: '2026-12-10', roundTime: '05:00', direction: 'out'
      }] : [confirmed]
    }));
    await render(['trip.read']);
    expect(fetchTrips).toHaveBeenLastCalledWith(expect.objectContaining({ by: 'shift' }));
    expect(container.textContent).toContain('(นับตามวันกะ)');
    const rows = container.querySelectorAll('tbody tr');
    expect(rows[rows.length - 2].textContent).toContain('ออก 05:00 (11 ธ.ค.)');
    expect(rows[rows.length - 2].textContent).toContain('🌙 กะดึก · นับเป็นของวันนี้');
    await act(async () => { Simulate.click(buttonsNamed('นับตามวันที่ตามเวลา')[0]); });
    await flush();
    expect(fetchTrips).toHaveBeenLastCalledWith({ company: 'SOLSTICE', date: '2026-12-10', by: 'date' });
    expect(container.textContent).not.toContain('(นับตามวันกะ)');
    expect(container.textContent).not.toContain('ออก 05:00');
  });

  it('exports the grid to PDF and Excel', async () => {
    await render(['trip.read']);
    await act(async () => { Simulate.click(buttonsNamed('ส่งออก PDF')[0]); });
    expect(printSheet).toHaveBeenCalledTimes(1);
    const sheet = printSheet.mock.calls[0][0];
    expect(sheet.company).toBe('SOLSTICE');
    expect(sheet.dateText).toBe('วันพฤหัสบดี ที่ 10 ธันวาคม 2026');
    expect(sheet.head.map((cell) => cell.text)).toEqual(['รอบเวลา', 'S01', 'S05', 'ยืนยันแล้ว']);
    expect(sheet.rows[0][1]).toMatchObject({ text: '✓ 08:55 ⚠', background: '#BBF7D0' });

    await act(async () => { Simulate.click(buttonsNamed('ส่งออก Excel')[0]); });
    await flush();
    expect(downloadSheetExcel).toHaveBeenCalledWith(sheet);
  });

  it('shows the service error', async () => {
    fetchTrips.mockRejectedValue({ code: 'TRIP_SERVICE_UNAVAILABLE' });
    await render(['trip.read']);
    expect(container.textContent).toContain('เชื่อมต่อระบบ KPN DRIVER ไม่ได้');
  });
});
