/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import {
  MemoryRouter,
  Route,
  Switch,
  useLocation
} from 'react-router-dom';
import { useMsal } from '@azure/msal-react';
import { restoreStandaloneErpProfile } from 'src/services/standaloneErpAuthService';
import { StandaloneErpAuthProvider } from 'src/context/StandaloneErpAuthContext';
import { AUTH_RETURN_PATH_KEY } from 'src/utils/authReturnPath';
import AuthGuard from './AuthGuard';
import GuestGuard from './GuestGuard';

jest.mock('src/auth/developmentAuth', () => ({
  developmentAuthEnabled: false,
  localMsalAuthEnabled: false,
  productionErpAuthEnabled: true
}));
jest.mock('@azure/msal-react', () => ({ useMsal: jest.fn() }));
jest.mock('src/auth/msalLoginResultBridge', () => ({ subscribeToMsalLoginResult: jest.fn(() => () => {}) }));
jest.mock('src/utils/erpSessionEvents', () => ({ subscribeToDriverAuthorizationFailure: jest.fn(() => () => {}) }));
jest.mock('src/services/standaloneErpAuthService', () => ({
  restoreStandaloneErpProfile: jest.fn(),
  exchangeStandaloneErpIdToken: jest.fn(),
  logoutStandaloneErpSession: jest.fn(),
  requestStandaloneErpChallenge: jest.fn()
}));

function LoginProbe() {
  const location = useLocation();
  return (
    <div data-return-to={(location.state && location.state.returnTo) || ''}>
      normal login page
    </div>
  );
}

function renderRoutes(initialEntry = '/app') {
  const container = document.createElement('div');
  document.body.appendChild(container);
  ReactDOM.render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <StandaloneErpAuthProvider>
        <Switch>
          <Route path="/app"><AuthGuard><div>protected app</div></AuthGuard></Route>
          <Route path="/login"><GuestGuard><LoginProbe /></GuestGuard></Route>
        </Switch>
      </StandaloneErpAuthProvider>
    </MemoryRouter>,
    container
  );
  return container;
}

describe('Standalone ERP authentication routes', () => {
  let container;
  beforeEach(() => {
    jest.clearAllMocks();
    window.sessionStorage.clear();
    const instance = {
      addEventCallback: jest.fn(() => 'callback-id'),
      removeEventCallback: jest.fn(),
      getActiveAccount: jest.fn(() => ({ homeAccountId: 'microsoft-account' })),
      loginRedirect: jest.fn()
    };
    useMsal.mockReturnValue({ instance, inProgress: 'none' });
  });
  afterEach(() => {
    if (container) {
      act(() => { ReactDOM.unmountComponentAtNode(container); });
      container.remove();
    }
    container = null;
  });

  it('routes an invalid Backend profile session to the normal Login page after one 401', async () => {
    window.sessionStorage.setItem('erp.standalone.pending-nonce', 'stale-synthetic-nonce');
    restoreStandaloneErpProfile.mockRejectedValueOnce({ status: 401 });
    await act(async () => {
      container = renderRoutes();
      await Promise.resolve();
    });
    expect(restoreStandaloneErpProfile).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBeNull();
    expect(container.textContent).toBe('normal login page');
  });

  it('preserves a protected deep link, query and hash through the Login redirect', async () => {
    restoreStandaloneErpProfile.mockRejectedValueOnce({ status: 401 });
    await act(async () => {
      container = renderRoutes('/app/master-data/drivers?search=active#results');
      await Promise.resolve();
    });
    const loginPage = container.querySelector('[data-return-to]');
    expect(loginPage.getAttribute('data-return-to'))
      .toBe('/app/master-data/drivers?search=active#results');
    expect(window.sessionStorage.getItem(AUTH_RETURN_PATH_KEY))
      .toBe('/app/master-data/drivers?search=active#results');
  });

  it('uses /app for a direct Login page without a protected destination', async () => {
    restoreStandaloneErpProfile.mockResolvedValueOnce({
      id: 'user-1',
      fullname: 'Example',
      role: 'Safety',
      posit: 'Driver',
      csrfToken: 'c'.repeat(64),
      permissions: ['driver.read']
    });
    await act(async () => {
      container = renderRoutes('/login');
      await Promise.resolve();
    });
    expect(container.textContent).toBe('protected app');
    expect(window.sessionStorage.getItem(AUTH_RETURN_PATH_KEY)).toBeNull();
  });
});
