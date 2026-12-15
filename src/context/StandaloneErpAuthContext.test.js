/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { EventType, InteractionStatus, InteractionType } from '@azure/msal-browser';
import { useMsal } from '@azure/msal-react';
import { subscribeToMsalLoginResult } from 'src/auth/msalLoginResultBridge';
import { subscribeToDriverAuthorizationFailure } from 'src/utils/erpSessionEvents';
import {
  exchangeStandaloneErpIdToken,
  logoutStandaloneErpSession,
  requestStandaloneErpChallenge,
  restoreStandaloneErpProfile
} from 'src/services/standaloneErpAuthService';
import { AUTH_RETURN_PATH_KEY } from 'src/utils/authReturnPath';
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
  const location = useLocation();
  const { user, status, error } = AuthConsumer.value;
  return (
    <div data-path={`${location.pathname}${location.search}${location.hash}`}>
      {`${status}:${user ? user.permissions.join(',') : 'anonymous'}:${error || ''}`}
    </div>
  );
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
  let msalEventCallback;
  let activeMessage;
  let authorizationFailure;
  let unsubscribeLogin;
  let unsubscribeFailure;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    window.sessionStorage.clear();
    jest.clearAllMocks();
    exchangeStandaloneErpIdToken.mockReset().mockResolvedValue(undefined);
    logoutStandaloneErpSession.mockReset();
    requestStandaloneErpChallenge.mockReset();
    restoreStandaloneErpProfile.mockReset();
    instance = {
      addEventCallback: jest.fn((callback) => {
        msalEventCallback = callback;
        return 'msal-callback';
      }),
      removeEventCallback: jest.fn(),
      getActiveAccount: jest.fn(() => ({ homeAccountId: 'account-1' })),
      loginRedirect: jest.fn(),
      ssoSilent: jest.fn()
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

  function renderProvider(initialEntry = '/') {
    ReactDOM.render(
      <MemoryRouter initialEntries={[initialEntry]}>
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

  it('starts silent SSO only after a 401 and exchanges the raw token with a fresh nonce', async () => {
    restoreStandaloneErpProfile.mockRejectedValueOnce({ status: 401 });
    requestStandaloneErpChallenge.mockResolvedValueOnce('fresh-nonce');
    instance.ssoSilent.mockResolvedValueOnce({
      uniqueId: 'silent-account', account: { homeAccountId: 'silent-account' },
      idToken: 'raw-id-token', idTokenClaims: { nonce: 'fresh-nonce' }
    });
    await act(async () => { renderProvider(); await Promise.resolve(); await Promise.resolve(); });
    expect(restoreStandaloneErpProfile).toHaveBeenCalledTimes(2);
    expect(requestStandaloneErpChallenge).toHaveBeenCalledTimes(1);
    expect(instance.ssoSilent).toHaveBeenCalledWith({ scopes: ['openid', 'profile'], nonce: 'fresh-nonce' });
    expect(exchangeStandaloneErpIdToken).toHaveBeenCalledWith('raw-id-token');
  });

  it.each([404, 500, undefined])('does not start silent SSO for profile failure %s', async (status) => {
    restoreStandaloneErpProfile.mockRejectedValueOnce({ status });
    await act(async () => { renderProvider(); await Promise.resolve(); });
    expect(instance.ssoSilent).not.toHaveBeenCalled();
    expect(requestStandaloneErpChallenge).not.toHaveBeenCalled();
    expect(container.textContent).toContain('error:anonymous:');
  });

  it('deduplicates concurrent profile freshness checks and applies the returned permissions', async () => {
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    restoreStandaloneErpProfile.mockClear();
    let resolveRefresh;
    restoreStandaloneErpProfile.mockReturnValue(new Promise((resolve) => {
      resolveRefresh = resolve;
    }));
    let first;
    let second;
    await act(async () => {
      first = AuthConsumer.value.refreshProfile();
      second = AuthConsumer.value.refreshProfile();
      await Promise.resolve();
    });
    expect(restoreStandaloneErpProfile).toHaveBeenCalledTimes(1);
    await act(async () => {
      resolveRefresh({ ...profile, permissions: ['driver.read', 'driver.export'] });
      await Promise.all([first, second]);
    });
    expect(AuthConsumer.value.getCurrentProfile().permissions).toEqual([
      'driver.read', 'driver.export'
    ]);
    expect(AuthConsumer.value.getProfileRevision()).toBeGreaterThan(0);
  });

  it('keeps an authenticated profile after a transient permission refresh failure', async () => {
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    restoreStandaloneErpProfile.mockRejectedValueOnce(new Error('synthetic network failure'));
    let result;
    await act(async () => { result = await AuthConsumer.value.refreshProfile(); });
    expect(result).toBeNull();
    expect(container.textContent).toBe('authenticated:driver.read:');
    expect(AuthConsumer.value.getCurrentProfile()).toEqual(profile);
  });

  it('does not restore an outdated profile when logout completes during a pending refresh', async () => {
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    let resolveRefresh;
    restoreStandaloneErpProfile.mockReturnValueOnce(new Promise((resolve) => {
      resolveRefresh = resolve;
    }));
    let refresh;
    await act(async () => {
      refresh = AuthConsumer.value.refreshProfile();
      await Promise.resolve();
    });
    logoutStandaloneErpSession.mockResolvedValueOnce(undefined);
    await act(async () => { await AuthConsumer.value.logout(); });
    await act(async () => {
      resolveRefresh({ ...profile, permissions: ['driver.read', 'driver.sensitive.read'] });
      await refresh;
    });
    expect(AuthConsumer.value.getCurrentProfile()).toBeNull();
    expect(container.textContent).toBe('anonymous:anonymous:');
  });
  it('replaces a stale nonce after 401 and exposes interactive fallback when silent SSO requires it', async () => {
    window.sessionStorage.setItem('erp.standalone.pending-nonce', 'stale-synthetic-nonce');
    restoreStandaloneErpProfile.mockRejectedValueOnce({ status: 401 });
    requestStandaloneErpChallenge.mockResolvedValueOnce('new-synthetic-nonce');
    instance.ssoSilent.mockRejectedValueOnce({ errorCode: 'interaction_required' });
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    expect(restoreStandaloneErpProfile).toHaveBeenCalledTimes(1);
    expect(requestStandaloneErpChallenge).toHaveBeenCalledTimes(1);
    expect(instance.ssoSilent).toHaveBeenCalledWith({ scopes: ['openid', 'profile'], nonce: 'new-synthetic-nonce' });
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBeNull();
    expect(container.textContent).toContain('Microsoft sign-in requires interaction.');
  });

  it('waits for the MSAL redirect result during Startup and does not race profile restoration', async () => {
    let resolveExchange;
    exchangeStandaloneErpIdToken.mockReturnValue(new Promise((resolve) => {
      resolveExchange = resolve;
    }));
    useMsal.mockReturnValue({ instance, inProgress: InteractionStatus.Startup });

    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    expect(restoreStandaloneErpProfile).not.toHaveBeenCalled();

    window.sessionStorage.setItem('erp.standalone.pending-nonce', 'synthetic-nonce');
    let loginResultPromise;
    act(() => {
      loginResultPromise = activeMessage({
        uniqueId: 'synthetic-login-result',
        account: { homeAccountId: 'synthetic-account' },
        idToken: 'synthetic-id-token',
        idTokenClaims: { nonce: 'synthetic-nonce' }
      });
    });

    useMsal.mockReturnValue({ instance, inProgress: InteractionStatus.None });
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    expect(restoreStandaloneErpProfile).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBe('synthetic-nonce');

    await act(async () => {
      resolveExchange();
      await loginResultPromise;
    });
    expect(exchangeStandaloneErpIdToken).toHaveBeenCalledTimes(1);
    expect(restoreStandaloneErpProfile).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBeNull();
    expect(container.textContent).toBe('authenticated:driver.read:');
  });

  it('rejects a redirect result whose nonce does not match the pending challenge', async () => {
    useMsal.mockReturnValue({ instance, inProgress: InteractionStatus.Startup });
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    window.sessionStorage.setItem('erp.standalone.pending-nonce', 'expected-nonce');

    await act(async () => {
      activeMessage({
        uniqueId: 'nonce-mismatch-result',
        account: { homeAccountId: 'account-1' },
        idToken: 'synthetic-id-token',
        idTokenClaims: { nonce: 'different-nonce' }
      });
      await Promise.resolve();
    });

    expect(exchangeStandaloneErpIdToken).not.toHaveBeenCalled();
    expect(restoreStandaloneErpProfile).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBeNull();
    expect(container.textContent).toContain('Microsoft sign-in could not be verified.');
  });

  it('clears the challenge and remains anonymous when Microsoft login is cancelled', async () => {
    useMsal.mockReturnValue({ instance, inProgress: InteractionStatus.Startup });
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    restoreStandaloneErpProfile.mockClear();
    window.sessionStorage.setItem('erp.standalone.pending-nonce', 'synthetic-nonce');

    await act(async () => {
      msalEventCallback({ eventType: EventType.LOGIN_FAILURE, payload: { errorCode: 'user_cancelled' } });
      await Promise.resolve();
    });

    expect(exchangeStandaloneErpIdToken).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBeNull();
    expect(container.textContent).toContain('Microsoft sign-in was cancelled or could not be completed.');
  });

  it('does not start Microsoft redirect when the Backend challenge request fails', async () => {
    requestStandaloneErpChallenge.mockRejectedValueOnce({ status: 503, code: 'HTTP_503' });
    useMsal.mockReturnValue({ instance, inProgress: InteractionStatus.Startup });
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });

    await act(async () => { await AuthConsumer.value.startLogin(); });

    expect(requestStandaloneErpChallenge).toHaveBeenCalledTimes(1);
    expect(instance.loginRedirect).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBeNull();
    expect(container.textContent).toContain('Unable to connect to ERP authentication.');
  });

  it.each([
    [401, 'Microsoft sign-in was not accepted for an eligible ERP account.'],
    [503, 'Unable to connect to ERP authentication. Please try again later.']
  ])('keeps the user anonymous when Backend ID-token exchange returns HTTP %s and no Backend session exists', async (status, message) => {
    let rejectInitialRestore;
    restoreStandaloneErpProfile.mockReturnValueOnce(new Promise((resolve, reject) => {
      rejectInitialRestore = reject;
    }));
    exchangeStandaloneErpIdToken.mockRejectedValueOnce({ status, code: `HTTP_${status}` });
    useMsal.mockReturnValue({ instance, inProgress: InteractionStatus.None });
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    expect(restoreStandaloneErpProfile).toHaveBeenCalledTimes(1);
    window.sessionStorage.setItem('erp.standalone.pending-nonce', 'synthetic-nonce');

    await act(async () => {
      await activeMessage({
        uniqueId: `backend-failure-${status}`,
        account: { homeAccountId: 'account-1' },
        idToken: 'synthetic-id-token',
        idTokenClaims: { nonce: 'synthetic-nonce' }
      });
    });

    await act(async () => {
      rejectInitialRestore({ status: 401, code: 'HTTP_401' });
      await Promise.resolve();
    });

    expect(exchangeStandaloneErpIdToken).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBeNull();
    expect(container.textContent).toContain(message);
    expect(container.textContent).toContain('anonymous:anonymous:');
  });

  it('does not allow a stale profile response to override a failed token exchange', async () => {
    let resolveInitialRestore;
    restoreStandaloneErpProfile.mockReturnValueOnce(new Promise((resolve) => {
      resolveInitialRestore = resolve;
    }));
    exchangeStandaloneErpIdToken.mockRejectedValueOnce({ status: 401, code: 'HTTP_401' });
    useMsal.mockReturnValue({ instance, inProgress: InteractionStatus.None });
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    window.sessionStorage.setItem('erp.standalone.pending-nonce', 'synthetic-nonce');

    await act(async () => {
      await activeMessage({
        uniqueId: 'failed-exchange-with-existing-session',
        account: { homeAccountId: 'account-1' },
        idToken: 'synthetic-id-token',
        idTokenClaims: { nonce: 'synthetic-nonce' }
      });
    });
    await act(async () => {
      resolveInitialRestore(profile);
      await Promise.resolve();
    });

    expect(exchangeStandaloneErpIdToken).toHaveBeenCalledTimes(1);
    expect(container.textContent).toContain('Microsoft sign-in was not accepted for an eligible ERP account.');
    expect(container.textContent).toContain('anonymous:anonymous:');
  });

  it('handles a redirect result reported as ACQUIRE_TOKEN_SUCCESS when its pending nonce matches', async () => {
    let resolveExchange;
    let resolveProfile;
    exchangeStandaloneErpIdToken.mockReturnValue(new Promise((resolve) => {
      resolveExchange = resolve;
    }));
    restoreStandaloneErpProfile.mockReturnValue(new Promise((resolve) => {
      resolveProfile = resolve;
    }));
    useMsal.mockReturnValue({ instance, inProgress: InteractionStatus.Startup });
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    expect(restoreStandaloneErpProfile).not.toHaveBeenCalled();

    window.sessionStorage.setItem('erp.standalone.pending-nonce', 'synthetic-nonce');
    await act(async () => {
      msalEventCallback({
        eventType: EventType.ACQUIRE_TOKEN_SUCCESS,
        interactionType: InteractionType.Redirect,
        payload: {
          uniqueId: 'cached-account-login-result',
          account: { homeAccountId: 'cached-account' },
          idToken: 'synthetic-id-token',
          idTokenClaims: { nonce: 'synthetic-nonce' }
        }
      });
      await Promise.resolve();
    });

    expect(exchangeStandaloneErpIdToken).toHaveBeenCalledTimes(1);
    expect(restoreStandaloneErpProfile).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBe('synthetic-nonce');

    await act(async () => {
      msalEventCallback({
        eventType: EventType.ACQUIRE_TOKEN_SUCCESS,
        interactionType: InteractionType.Redirect,
        payload: {
          uniqueId: 'duplicate-cached-account-login-result',
          account: { homeAccountId: 'cached-account' },
          idToken: 'synthetic-id-token',
          idTokenClaims: { nonce: 'synthetic-nonce' }
        }
      });
      await Promise.resolve();
    });
    expect(exchangeStandaloneErpIdToken).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveExchange();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(restoreStandaloneErpProfile).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBe('synthetic-nonce');

    await act(async () => {
      resolveProfile(profile);
      await Promise.resolve();
    });
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBeNull();
    expect(container.textContent).toBe('authenticated:driver.read:');

    await act(async () => {
      activeMessage({
        uniqueId: 'late-duplicate-redirect-result',
        account: { homeAccountId: 'cached-account' },
        idToken: 'synthetic-id-token',
        idTokenClaims: { nonce: 'synthetic-nonce' }
      });
      await Promise.resolve();
    });
    expect(exchangeStandaloneErpIdToken).toHaveBeenCalledTimes(1);
    expect(restoreStandaloneErpProfile).toHaveBeenCalledTimes(1);
    expect(container.textContent).toBe('authenticated:driver.read:');
  });

  it('restores the validated protected destination after Backend profile restoration', async () => {
    useMsal.mockReturnValue({ instance, inProgress: InteractionStatus.Startup });
    window.sessionStorage.setItem(AUTH_RETURN_PATH_KEY, '/app/master-data/drivers?view=active#results');
    await act(async () => {
      renderProvider('/app/master-data/drivers?view=active#results');
      await Promise.resolve();
    });
    window.sessionStorage.setItem('erp.standalone.pending-nonce', 'synthetic-nonce');
    await act(async () => {
      activeMessage({
        uniqueId: 'deep-link-login-result',
        account: { homeAccountId: 'account-1' },
        idToken: 'synthetic-id-token',
        idTokenClaims: { nonce: 'synthetic-nonce' }
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(exchangeStandaloneErpIdToken).toHaveBeenCalledTimes(1);
    expect(restoreStandaloneErpProfile).toHaveBeenCalledTimes(1);
    expect(container.firstChild.getAttribute('data-path'))
      .toBe('/app/master-data/drivers?view=active#results');
    expect(window.sessionStorage.getItem(AUTH_RETURN_PATH_KEY)).toBeNull();
  });

  it('ignores a silent ACQUIRE_TOKEN_SUCCESS even if its nonce matches a pending redirect', async () => {
    useMsal.mockReturnValue({ instance, inProgress: InteractionStatus.Startup });
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    window.sessionStorage.setItem('erp.standalone.pending-nonce', 'synthetic-nonce');

    await act(async () => {
      msalEventCallback({
        eventType: EventType.ACQUIRE_TOKEN_SUCCESS,
        interactionType: InteractionType.Silent,
        payload: {
          uniqueId: 'synthetic-silent-result',
          account: { homeAccountId: 'cached-account' },
          idToken: 'synthetic-id-token',
          idTokenClaims: { nonce: 'synthetic-nonce' }
        }
      });
      await Promise.resolve();
    });

    expect(exchangeStandaloneErpIdToken).not.toHaveBeenCalled();
    expect(restoreStandaloneErpProfile).not.toHaveBeenCalled();
    expect(window.sessionStorage.getItem('erp.standalone.pending-nonce')).toBe('synthetic-nonce');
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

  it('renews an expired authenticated session once without an interactive login', async () => {
    await act(async () => { renderProvider(); });
    requestStandaloneErpChallenge.mockResolvedValueOnce('renew-nonce');
    instance.ssoSilent.mockResolvedValueOnce({
      uniqueId: 'account-1', account: { homeAccountId: 'account-1' },
      idToken: 'renewed-token', idTokenClaims: { nonce: 'renew-nonce' }
    });
    await act(async () => { authorizationFailure(401); authorizationFailure(401); });
    expect(instance.ssoSilent).toHaveBeenCalledTimes(1);
    expect(exchangeStandaloneErpIdToken).toHaveBeenCalledWith('renewed-token');
    expect(container.textContent).toBe('authenticated:driver.read:');
  });

  it('clears the application profile only after Backend logout succeeds', async () => {
    await act(async () => {
      renderProvider();
      await Promise.resolve();
    });
    logoutStandaloneErpSession.mockResolvedValue(undefined);
    window.sessionStorage.setItem(AUTH_RETURN_PATH_KEY, '/app/master-data/drivers');
    await act(async () => { await AuthConsumer.value.logout(); });
    expect(logoutStandaloneErpSession).toHaveBeenCalledWith(profile.csrfToken);
    expect(window.sessionStorage.getItem(AUTH_RETURN_PATH_KEY)).toBeNull();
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
