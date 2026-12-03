/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { MemoryRouter, Route, Switch } from 'react-router-dom';
import { useMsal } from '@azure/msal-react';
import { restoreStandaloneErpProfile } from 'src/services/standaloneErpAuthService';
import { StandaloneErpAuthProvider } from 'src/context/StandaloneErpAuthContext';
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

function renderRoutes() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  ReactDOM.render(
    <MemoryRouter initialEntries={['/app']}>
      <StandaloneErpAuthProvider>
        <Switch>
          <Route path="/app"><AuthGuard><div>protected app</div></AuthGuard></Route>
          <Route path="/login"><GuestGuard><div>normal login page</div></GuestGuard></Route>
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
});
