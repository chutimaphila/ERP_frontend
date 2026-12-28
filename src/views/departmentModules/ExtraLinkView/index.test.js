/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import LinkOutlinedIcon from '@material-ui/icons/LinkOutlined';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { fetchTripCompanies } from 'src/services/tripService';
import {
  createExtraLink, fetchExtraVehicles, revokeExtraLink, showExtraLink
} from 'src/services/extraLinkService';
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
  revokeExtraLink: jest.fn()
}));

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
    const [name, plate] = dialog.querySelectorAll('input');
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
});
