/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import AssignmentIndOutlinedIcon from '@material-ui/icons/AssignmentIndOutlined';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { fetchReadinessBoard } from 'src/services/driverReadinessService';
import DriverReadinessView from './index';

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
jest.mock('src/services/driverReadinessService', () => ({
  ...jest.requireActual('src/services/driverReadinessService'),
  fetchReadinessBoard: jest.fn()
}));

const moduleInfo = {
  icon: AssignmentIndOutlinedIcon, sectionTitle: 'OPERATION CONTROL', title: 'เช็คความพร้อมคนขับ'
};
const URL = 'https://staging.example.test/kpndriver/opcheck#pass=abc';

describe('DriverReadinessView', () => {
  let container;

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    jest.clearAllMocks();
  });

  const render = async (permissions) => {
    container = document.createElement('div');
    document.body.appendChild(container);
    useNavigationProfile.mockReturnValue({ user: { permissions }, profileReady: true });
    await act(async () => {
      ReactDOM.render(<DriverReadinessView module={moduleInfo} />, container);
    });
  };

  it('shows the board of the factories this OP person is responsible for', async () => {
    fetchReadinessBoard.mockResolvedValue({
      url: URL, expiresAt: null, factories: ['AFT', 'SOLSTICE'], unknown: []
    });
    await render(['driver_readiness.read']);
    expect(fetchReadinessBoard).toHaveBeenCalledWith('b'.repeat(64));
    expect(container.querySelector('iframe').getAttribute('src')).toBe(URL);
    expect(container.textContent).toContain('โรงที่รับผิดชอบ: AFT, SOLSTICE');
    expect(container.querySelector('a[target="_blank"]').getAttribute('href')).toBe(URL);
  });

  it('says why when no factory is assigned', async () => {
    fetchReadinessBoard.mockRejectedValue({
      response: { data: { status: 'error', data: { code: 'NO_FACTORY_ASSIGNED' } } }
    });
    await render(['driver_readiness.read']);
    expect(container.querySelector('iframe')).toBeNull();
    expect(container.textContent).toContain('ยังไม่มีโรงที่รับผิดชอบ');
  });

  it('calls nothing without the permission', async () => {
    await render(['trip.read']);
    expect(fetchReadinessBoard).not.toHaveBeenCalled();
    expect(container.textContent).toContain('ไม่มีสิทธิ์ดูหน้านี้');
  });
});
