/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import DirectionsBusOutlinedIcon from '@material-ui/icons/DirectionsBusOutlined';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import {
  confirmTripForDriver, cutTrip, fetchTripCompanies, fetchTrips, unlockTrip
} from 'src/services/tripService';
import TripManagementView from './index';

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
  fetchTripCompanies: jest.fn(),
  fetchTrips: jest.fn(),
  unlockTrip: jest.fn(),
  confirmTripForDriver: jest.fn(),
  cutTrip: jest.fn(),
  tripErrorCode: (error) => (error && error.code) || null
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
  status: 'confirmed',
  confirmedAt: '2026-12-10T01:55:00Z',
  confirmedAtThai: '08:55',
  confirmedBy: { name: 'Driver B', employeeCode: 'KPN002' },
  driver: { name: 'Driver B', employeeCode: 'KPN002' },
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
    fetchTrips.mockResolvedValue({
      company: 'SOLSTICE', date: '2026-12-10', today: '2026-12-11', trips: [missed, confirmed]
    });
    unlockTrip.mockResolvedValue({ duplicate: false, until: '2026-12-12T02:00:00Z', driver: missed.driver });
    confirmTripForDriver.mockResolvedValue({ opConfirm: { at: '2026-12-11T03:00:00Z', by: 'OP', reason: 'มือถือพัง' }, driver: missed.driver });
    cutTrip.mockResolvedValue({ cut: { at: '2026-12-11T03:00:00Z', by: 'OP', reason: 'วิ่งซ้ำ' } });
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

  it('shows a warning and calls nothing without trip.read', async () => {
    await render(['driver.read']);
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
    expect(fetchTripCompanies).not.toHaveBeenCalled();
    expect(fetchTrips).not.toHaveBeenCalled();
  });

  it('lists the rounds of the first factory in time order', async () => {
    await render(['trip.read']);
    expect(fetchTrips).toHaveBeenCalledWith(expect.objectContaining({ company: 'SOLSTICE' }));
    const rows = container.querySelectorAll('tbody tr');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('08:00');
    expect(rows[0].textContent).toContain('ยืนยันแล้ว');
    expect(rows[0].textContent).toContain('10 ธ.ค. 08:55 น.');
    expect(rows[0].textContent).toContain('Driver B (KPN002)');
    expect(container.textContent).toContain('สายวิ่ง');
    expect(container.textContent).not.toContain('คนขับ (ตอนเวลารอบ)');
    expect(container.textContent).toContain('ตำแหน่ง ณ ที่สแกน'); // the scan location is not shown (2026-12-14)
    expect(rows[1].textContent).toContain('ไม่ได้สแกน');
  });

  it('hides the unlock button without trip.unlock', async () => {
    await render(['trip.read']);
    expect(buttonsNamed('ปลดล็อก')).toHaveLength(0);
  });

  it('unlocks a missed round after confirming, then reloads', async () => {
    await render(['trip.read', 'trip.unlock']);
    const buttons = buttonsNamed('ปลดล็อก');
    expect(buttons).toHaveLength(1);
    await act(async () => { Simulate.click(buttons[0]); });
    expect(document.body.textContent).toContain('OP ไม่ได้ยืนยันแทน');

    const confirm = buttonsNamed('ปลดล็อก').pop();
    await act(async () => { Simulate.click(confirm); });
    await flush();

    expect(unlockTrip).toHaveBeenCalledWith({
      company: 'SOLSTICE', date: '2026-12-10', busNo: 'S05', roundTime: '17:00', direction: 'out', reason: ''
    }, 'b'.repeat(64));
    expect(fetchTrips).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('ปลดล็อกรอบ 17:00 ขาออก รถ S05 แล้ว');
  });

  it('unlocks a missed round that had no driver at its time', async () => {
    fetchTrips.mockResolvedValue({
      company: 'AFC', date: '2026-12-01', today: '2026-12-14', trips: [{ ...missed, driver: null }]
    });
    await render(['trip.read', 'trip.unlock']);
    await act(async () => { Simulate.click(buttonsNamed('ปลดล็อก')[0]); });
    expect(document.body.textContent).toContain('ยังไม่มีคนขับผูกรถตอนเวลารอบ');
    expect(document.body.textContent).toContain('คนขับที่ผูกรถคันนี้อยู่');
  });

  it('shows the reason a round cannot be unlocked', async () => {
    unlockTrip.mockRejectedValue({ code: 'TRIP_TOO_OLD', message: 'x' });
    await render(['trip.read', 'trip.unlock']);
    await act(async () => { Simulate.click(buttonsNamed('ปลดล็อก')[0]); });
    await act(async () => { Simulate.click(buttonsNamed('ปลดล็อก').pop()); });
    await flush();
    expect(document.body.textContent).toContain('ปลดล็อกได้ย้อนหลังไม่เกิน 7 วัน');
  });

  it('hides confirm and cut without their permissions', async () => {
    await render(['trip.read', 'trip.unlock']);
    expect(buttonsNamed('ยืนยันแทน')).toHaveLength(0);
    expect(buttonsNamed('ตัดเที่ยว')).toHaveLength(0);
  });

  it('confirms a round for the driver only with a reason (2026-12-14)', async () => {
    await render(['trip.read', 'trip.confirm']);
    const buttons = buttonsNamed('ยืนยันแทน');
    expect(buttons).toHaveLength(1); // the missed round only, not the confirmed one
    await act(async () => { Simulate.click(buttons[0]); });
    expect(document.body.textContent).toContain('เที่ยวนี้จะนับให้คนขับคนนี้');
    const submit = buttonsNamed('ยืนยันแทน').pop();
    expect(submit.disabled).toBe(true); // no reason yet

    const input = document.querySelector('[role="dialog"] textarea');
    await act(async () => { Simulate.change(input, { target: { value: 'มือถือพัง' } }); });
    await act(async () => { Simulate.click(buttonsNamed('ยืนยันแทน').pop()); });
    await flush();

    expect(confirmTripForDriver).toHaveBeenCalledWith({
      company: 'SOLSTICE', date: '2026-12-10', busNo: 'S05', roundTime: '17:00', direction: 'out', reason: 'มือถือพัง'
    }, 'b'.repeat(64));
    expect(fetchTrips).toHaveBeenCalledTimes(2);
    expect(container.textContent).toContain('นับเที่ยวให้ Driver A (SUB001)');
  });

  it('cuts a round after the warning and shows a cut round', async () => {
    await render(['trip.read', 'trip.cut']);
    expect(buttonsNamed('ตัดเที่ยว')).toHaveLength(2);
    await act(async () => { Simulate.click(buttonsNamed('ตัดเที่ยว')[0]); });
    expect(document.body.textContent).toContain('ตัดแล้วยกเลิกไม่ได้');
    const input = document.querySelector('[role="dialog"] textarea');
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
    expect(container.textContent).toContain('ตัดเที่ยว · ไม่นับ');
    expect(container.textContent).toContain('ตัดโดย OP Nat');
    expect(container.textContent).toContain('เหตุผล: วิ่งซ้ำ');
    expect(buttonsNamed('ตัดเที่ยว')).toHaveLength(0);
  });

  it('shows the service error', async () => {
    fetchTrips.mockRejectedValue({ code: 'TRIP_SERVICE_UNAVAILABLE' });
    await render(['trip.read']);
    expect(container.textContent).toContain('เชื่อมต่อระบบ KPN DRIVER ไม่ได้');
  });
});
