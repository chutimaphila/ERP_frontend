/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { useMsal } from '@azure/msal-react';
import { subscribeToMsalLoginResult } from 'src/auth/msalLoginResultBridge';
import { subscribeToDriverAuthorizationFailure } from 'src/utils/erpSessionEvents';
import {
  exchangeStandaloneErpIdToken,
  logoutStandaloneErpSession,
  restoreStandaloneErpProfile
} from 'src/services/standaloneErpAuthService';
import {
  StandaloneErpAuthProvider,
  useStandaloneErpAuth
} from './StandaloneErpAuthContext';

jest.mock('@azure/msal-react', () => ({ useMsal: jest.fn() }));
jest.mock('src/auth/msalLoginResultBridge', () => ({
  subscribeToMsalLoginResult: jest.fn(() => () => {})
}));
jest.mock('src/utils/erpSessionEvents', () => ({
  subscribeToDriverAuthorizationFailure: jest.fn(() => () => {})
}));
jest.mock('src/services/standaloneErpAuthService', () => ({
  exchangeStandaloneErpIdToken: jest.fn(),
  logoutStandaloneErpSession: jest.fn(),
  requestStandaloneErpChallenge: jest.fn(),
  restoreStandaloneErpProfile: jest.fn()
}));

function AuthConsumer() {
  AuthConsumer.value = useStandaloneErpAuth();
  const { user, status, error } = AuthConsumer.value;
  return <div>{`${status}:${user ? user.permissions.join(',') : 'anonymous'}:${error || ''}`}</div>;
}

const profile = {
  id: 'user-1',
  fullname: 'Example User',
  role: 'Safety',
  posit: 'Driver',
  csrfToken: 'c'.repeat(64),
  permissions: ['driver.read']
};

describe('Standalone ERP authentication lifecycle', () => {
  let container;
  let instance;
  let activeMessage;
  let authorizationFailure;
  let unsubscribeLogin;
  let unsubscribeFailure;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    window.sessionStorage.clear();
    jest.clearAllMocks();
    instance = {
      addEventCallback: jest.fn(() => 'msal-callback'),
      removeEventCallback: jest.fn(),
      getActiveAccount: jest.fn(() => ({ homeAccountId: 'account-1' })),
      loginRedirect: jest.fn()
    };
    authorizationFailure = null;
    unsubscribeLogin = jest.fn();
    unsubscribeFailure = jest.fn();
    useMsal.mockReturnValue({ instance, inProgress: 'none' });
    subscribeToMsalLoginResult.mockImplementation((callback) => {
      activeMessage = callback;
      return unsubscribeLogin;
    });
    subscribeToDriverAuthorizationFailure.mockImplementation((callback) => {
      authorizationFailure = callback;
      return unsubscribeFailure;
    });
    restoreStandaloneErpProfile.mockResolvedValue(profile);
  });

  afterEach(() => {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
  });

  function renderProvider() {
    ReactDOM.render(
      <MemoryRouter>
        <StandaloneErpAuthProvider><AuthConsumer /></StandaloneErpAuthProvider>
      </MemoryRouter>,
      container
    );
  }

  it('restores the Backend profile and its effective permission on initial mount', async () => {
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    expect(restoreStandaloneErpProfile).toHaveBeenCalledTimes(1);
    expect(container.textContent).toBe('authenticated:driver.read:');
  });

  it('clears a stale pending nonce and ends loading when the Backend profile session is invalid', async () => {
    window.sessionStorage.setItem('erp.standalone.pending-nonce', 'stale-synthetic-nonce');
    restoreStandaloneErpProfile.mockRejectedValueOnce({ status: 401 });
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    expect(restoreStandaloneErpProfile).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBeNull();
    expect(container.textContent).toBe('anonymous:anonymous:');
  });

  it('removes both MSAL and authorization listeners on unmount', () => {
    renderProvider();
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    expect(unsubscribeLogin).toHaveBeenCalledTimes(1);
    expect(unsubscribeFailure).toHaveBeenCalledTimes(1);
    expect(instance.removeEventCallback).toHaveBeenCalledWith('msal-callback');
  });

  it('clears revoked permissions immediately and uses the refreshed Backend profile', async () => {
    restoreStandaloneErpProfile
      .mockResolvedValueOnce(profile)
      .mockResolvedValueOnce({ ...profile, permissions: [] });
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    expect(container.textContent).toBe('authenticated:driver.read:');

    await act(async () => {
      authorizationFailure(403);
      await Promise.resolve();
    });
    expect(restoreStandaloneErpProfile).toHaveBeenCalledTimes(2);
    expect(container.textContent).toBe('authenticated::');
  });

  it('clears the user after an expired Backend session response', async () => {
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    await act(async () => { authorizationFailure(401); });
    expect(container.textContent).toBe('anonymous:anonymous:');
  });

  it('clears the application profile only after Backend logout succeeds', async () => {
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    logoutStandaloneErpSession.mockResolvedValue(undefined);
    await act(async () => { await AuthConsumer.value.logout(); });
    expect(logoutStandaloneErpSession).toHaveBeenCalledWith(profile.csrfToken);
    expect(container.textContent).toBe('anonymous:anonymous:');
  });

  it('keeps the authenticated profile and reports a failed Backend logout', async () => {
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    logoutStandaloneErpSession.mockRejectedValue(new Error('synthetic logout failure'));
    await act(async () => {
      await expect(AuthConsumer.value.logout()).rejects.toThrow('synthetic logout failure');
    });
    expect(container.textContent).toBe(
      'authenticated:driver.read:ERP could not confirm logout. You remain signed in; please try again.'
    );
  });

  it('clears the previous account while a new Microsoft account is exchanged', async () => {
    const nextProfile = {
      ...profile,
      id: 'user-2',
      permissions: []
    };
    let resolveExchange;
    exchangeStandaloneErpIdToken.mockReturnValue(new Promise((resolve) => {
      resolveExchange = resolve;
    }));
    restoreStandaloneErpProfile
      .mockResolvedValueOnce(profile)
      .mockResolvedValueOnce(nextProfile);
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    window.sessionStorage.setItem('erp.standalone.pending-nonce', 'new-nonce');
    await act(async () => {
      activeMessage({
        uniqueId: 'new-account-login',
        account: { homeAccountId: 'account-2' },
        idToken: 'new-account-id-token',
        idTokenClaims: { nonce: 'new-nonce' }
      });
      activeMessage({
        uniqueId: 'new-account-login',
        account: { homeAccountId: 'account-2' },
        idToken: 'new-account-id-token',
        idTokenClaims: { nonce: 'new-nonce' }
      });
    });
    expect(container.textContent).toBe('authenticating:anonymous:');

    await act(async () => {
      resolveExchange();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(exchangeStandaloneErpIdToken).toHaveBeenCalledTimes(1);
    expect(container.textContent).toBe('authenticated::');
  });

  it('ignores a profile restoration response that arrives after unmount', async () => {
    let resolveRestore;
    restoreStandaloneErpProfile.mockReturnValue(new Promise((resolve) => {
      resolveRestore = resolve;
    }));
    act(() => { renderProvider(); });
    act(() => { ReactDOM.unmountComponentAtNode(container); });

    await act(async () => {
      resolveRestore(profile);
      await Promise.resolve();
    });
    expect(container.textContent).toBe('');
  });
});
