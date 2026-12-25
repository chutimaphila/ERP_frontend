/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import StarBorderOutlinedIcon from '@material-ui/icons/StarBorderOutlined';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import {
  cancelConduct, fetchConductDrivers, fetchConductFactories, fetchConductHistory, recordConduct
} from 'src/services/conductService';
import ConductScoreView from './index';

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
jest.mock('src/services/conductService', () => ({
  ...jest.requireActual('src/services/conductService'),
  fetchConductFactories: jest.fn(),
  fetchConductDrivers: jest.fn(),
  fetchConductHistory: jest.fn(),
  recordConduct: jest.fn(),
  cancelConduct: jest.fn(),
  newRequestId: () => 'c'.repeat(32)
}));

const moduleInfo = { icon: StarBorderOutlinedIcon, sectionTitle: 'OPERATION CONTROL', title: 'คะแนนความประพฤติ' };
const CSRF = 'b'.repeat(64);
const drivers = [
  {
    employeeCode: 'SUB901', name: 'สมชาย ใจดี', score: 62, deducted: 3, added: 0, lastDate: '2026-12-17'
  },
  {
    employeeCode: 'KPN030', name: 'มานพ ศรีสุข', score: 100, deducted: 0, added: 0, lastDate: null
  }
];

const flush = async () => {
  await act(async () => {
    await Promise.resolve();
    await Promise.resolve();
    await Promise.resolve();
  });
};

describe('ConductScoreView', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    fetchConductFactories.mockResolvedValue({
      today: '2026-12-18',
      factories: [{ company: 'SOLSTICE', drivers: 2 }],
      cases: [{
        key: 'speeding', label: 'ขับเร็ว', kind: 'deduct', min: 10, max: 14
      }]
    });
    fetchConductDrivers.mockResolvedValue(drivers);
    fetchConductHistory.mockResolvedValue({
      employeeCode: 'SUB901',
      name: 'สมชาย ใจดี',
      score: 62,
      entries: [{
        ref: 'erp-1', kind: 'deduct', score: 10, reason: 'ขับเร็ว · GPS 112', date: '2026-12-10', givenBy: 'OP สุพล', createdAt: '2026-12-10T02:12:00Z'
      }]
    });
    recordConduct.mockResolvedValue({ duplicate: false, score: 50, entry: null });
    cancelConduct.mockResolvedValue({ score: 72 });
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    jest.clearAllMocks();
  });

  const render = async (permissions) => {
    useNavigationProfile.mockReturnValue({ user: { permissions }, profileReady: true });
    await act(async () => {
      ReactDOM.render(<ConductScoreView module={moduleInfo} />, container);
    });
    await flush();
  };
  const button = (name, root = document) => Array.from(root.querySelectorAll('button'))
    .find((item) => item.textContent.trim() === name);
  const click = async (element) => {
    await act(async () => { Simulate.click(element); });
    await flush();
  };

  it('shows a warning and calls nothing without conduct.read', async () => {
    await render(['trip.read']);
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
    expect(fetchConductFactories).not.toHaveBeenCalled();
  });

  it('lists the factory\'s drivers, lowest first, read-only without conduct.write', async () => {
    await render(['conduct.read']);
    expect(fetchConductDrivers).toHaveBeenCalledWith('SOLSTICE');
    const rows = container.querySelectorAll('[data-testid="driver-row"]');
    expect(rows).toHaveLength(2);
    expect(rows[0].textContent).toContain('SUB901');
    expect(rows[0].textContent).toContain('62');
    expect(rows[0].textContent).toContain('หัก 3');
    expect(rows[1].textContent).toContain('100');
    expect(container.textContent).toContain('คนขับทั้งหมด (SOLSTICE)');
    expect(button('หัก', container)).toBeUndefined();
    expect(button('ประวัติ', container)).toBeDefined();

    await click(button('ต่ำกว่า 70', container));
    expect(container.querySelectorAll('[data-testid="driver-row"]')).toHaveLength(1);
  });

  it('deducts with a suggested case and a required detail, then reloads', async () => {
    await render(['conduct.read', 'conduct.write']);
    await click(button('หัก', container.querySelectorAll('[data-testid="driver-row"]')[0]));
    const dialog = document.querySelector('.MuiDialog-root');
    expect(dialog.textContent).toContain('สมชาย ใจดี');

    const speeding = Array.from(dialog.querySelectorAll('button')).find((item) => item.textContent.startsWith('ขับเร็ว'));
    await click(speeding);
    const amount = dialog.querySelector('input[aria-label="กี่คะแนน"]');
    expect(amount.value).toBe('10');
    await click(dialog.querySelector('button[aria-label="เพิ่มจำนวน"]'));
    expect(amount.value).toBe('11');

    // outside the case's range: said so, nothing sent
    await act(async () => { Simulate.change(amount, { target: { value: '15' } }); });
    expect(dialog.textContent).toContain('ใส่ได้ 10–14');
    await click(button('ยืนยันหัก', dialog));
    expect(recordConduct).not.toHaveBeenCalled();

    await act(async () => { Simulate.change(amount, { target: { value: '12' } }); });
    expect(dialog.textContent).toContain('50 / 100'); // 62 − 12
    await click(button('ยืนยันหัก 12 คะแนน', dialog));
    expect(dialog.textContent).toContain('กรุณาใส่รายละเอียด');
    expect(recordConduct).not.toHaveBeenCalled();

    const detail = dialog.querySelector('textarea[aria-label="รายละเอียด"]');
    await act(async () => { Simulate.change(detail, { target: { value: 'GPS 108 กม./ชม.' } }); });
    await click(button('ยืนยันหัก 12 คะแนน', dialog));
    expect(recordConduct).toHaveBeenCalledWith({
      employeeCode: 'SUB901', kind: 'deduct', score: 12, reason: 'ขับเร็ว · GPS 108 กม./ชม.', date: '2026-12-18', requestId: 'c'.repeat(32)
    }, CSRF);
    expect(container.textContent).toContain('หักคะแนน สมชาย ใจดี (SUB901) −12 แล้ว');
    expect(fetchConductDrivers).toHaveBeenCalledTimes(2);
  });

  it('cannot add to a driver at the full score', async () => {
    await render(['conduct.read', 'conduct.write']);
    const full = container.querySelectorAll('[data-testid="driver-row"]')[1];
    expect(button('เพิ่ม', full).disabled).toBe(true);
  });

  it('shows the history with who recorded it and cancels an entry after a second tap', async () => {
    await render(['conduct.read', 'conduct.write']);
    await click(button('ประวัติ', container.querySelectorAll('[data-testid="driver-row"]')[0]));
    expect(fetchConductHistory).toHaveBeenCalledWith('SUB901');
    const panel = document.querySelector('.MuiDrawer-paper');
    expect(panel.textContent).toContain('ขับเร็ว · GPS 112');
    expect(panel.textContent).toContain('โดย OP สุพล');
    expect(panel.textContent).toContain('−10');

    await click(button('ยกเลิก', panel));
    expect(cancelConduct).not.toHaveBeenCalled();
    await click(button('ยืนยันยกเลิก', panel));
    expect(cancelConduct).toHaveBeenCalledWith({ employeeCode: 'SUB901', ref: 'erp-1' }, CSRF);
    expect(container.textContent).toContain('ยกเลิกรายการของ สมชาย ใจดี แล้ว');
  });
});
