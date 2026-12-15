/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import LockOutlinedIcon from '@material-ui/icons/LockOutlined';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { fetchOpAccess, saveOpAccess } from 'src/services/opAccessService';
import OpAccessView from './index';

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
jest.mock('src/services/opAccessService', () => ({ fetchOpAccess: jest.fn(), saveOpAccess: jest.fn() }));

const moduleInfo = { icon: LockOutlinedIcon, sectionTitle: 'MANAGING DIRECTOR' };
const overview = {
  users: [
    {
      id: 11, email: 'one@example.test', posit: 'Staff', fullname: 'User One', customerIds: [1]
    },
    {
      id: 12, email: 'two@example.test', posit: 'Manager', fullname: 'User Two', customerIds: []
    }
  ],
  customers: [
    {
      id: 1, shortName: 'ALPHA', fullName: 'Alpha Co', province: 'Rayong'
    },
    {
      id: 2, shortName: 'BETA', fullName: 'Beta Co', province: 'Chonburi'
    }
  ]
};
let container;
const render = async () => {
  await act(async () => { ReactDOM.render(<OpAccessView module={moduleInfo} />, container); });
};
const button = (label) => Array.from(container.querySelectorAll('button'))
  .find((el) => el.textContent.includes(label));

beforeEach(() => {
  container = document.createElement('div');
  document.body.appendChild(container);
  useNavigationProfile.mockReturnValue({ profileReady: true, user: { permissions: ['op_access.manage'] } });
  fetchOpAccess.mockResolvedValue(overview);
  saveOpAccess.mockResolvedValue();
});
afterEach(() => {
  ReactDOM.unmountComponentAtNode(container);
  container.remove();
  jest.clearAllMocks();
});

describe('OpAccessView', () => {
  it('denies users without op_access.manage and never loads data', async () => {
    useNavigationProfile.mockReturnValue({ profileReady: true, user: { permissions: [] } });
    await render();
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
    expect(fetchOpAccess).not.toHaveBeenCalled();
  });

  it('shows an error with retry when loading fails', async () => {
    fetchOpAccess.mockRejectedValue(new Error('down'));
    await render();
    expect(container.textContent).toContain('ไม่สามารถโหลดข้อมูลสิทธิ์ได้');
  });

  it('lists Operation users and factories with the saved selection', async () => {
    await render();
    expect(container.textContent).toContain('User One');
    expect(container.textContent).toContain('one@example.test | Staff');
    expect(container.textContent).toContain('ALPHA');
    expect(container.textContent).toContain('เลือกแล้ว 1 จาก 2 โรงงาน');
    expect(button('บันทึก').disabled).toBe(true);
  });

  it('saves only the changed user with the full selected set', async () => {
    await render();
    const boxes = container.querySelectorAll('input[type="checkbox"]');
    await act(async () => { Simulate.change(boxes[1], { target: { checked: true } }); });
    await act(async () => { button('บันทึก').click(); });
    expect(saveOpAccess).toHaveBeenCalledTimes(1);
    expect(saveOpAccess).toHaveBeenCalledWith({ userId: 11, customerIds: [1, 2] }, 'b'.repeat(64));
    expect(container.textContent).toContain('บันทึกการเปลี่ยนแปลงเรียบร้อย');
  });

  it('reports a failed save and keeps the change unsaved', async () => {
    saveOpAccess.mockRejectedValue(new Error('no'));
    await render();
    await act(async () => { button('ล้างทั้งหมด').click(); });
    await act(async () => { button('บันทึก').click(); });
    expect(container.textContent).toContain('บันทึกไม่สำเร็จ 1 คน');
    expect(button('บันทึก').disabled).toBe(false);
  });
});
