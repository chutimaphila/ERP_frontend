/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { useMsal } from '@azure/msal-react';
import { subscribeToMsalLoginResult } from 'src/auth/msalLoginResultBridge';
import {
  beginAccountProfileReauthentication,
  exchangeAccountIdToken,
  logoutAccountProfile,
  restoreAccountProfile
} from 'src/services/localAccountProfileService';
import {
  LocalAccountProfileProvider,
  useLocalAccountProfile
} from './LocalAccountProfileContext';

jest.mock('@azure/msal-react', () => ({ useMsal: jest.fn() }));
jest.mock('src/auth/msalLoginResultBridge', () => ({
  subscribeToMsalLoginResult: jest.fn(() => () => {})
}));
jest.mock('src/services/localAccountProfileService', () => ({
  beginAccountProfileReauthentication: jest.fn(),
  exchangeAccountIdToken: jest.fn(),
  logoutAccountProfile: jest.fn(),
  restoreAccountProfile: jest.fn()
}));

function ProfileConsumer() {
  const context = useLocalAccountProfile();
  const { profile, status } = context;
  ProfileConsumer.context = context;
  return (
    <div>
      {`${status}:`}
      {profile ? `${profile.fullname}|${profile.role}|${profile.posit}` : 'empty'}
    </div>
  );
}

describe('LocalAccountProfileProvider refresh restore', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    window.sessionStorage.clear();
    jest.clearAllMocks();
    restoreAccountProfile.mockResolvedValue({
      fullname: 'Example User',
      role: 'Safety',
      posit: 'Driver',
      permissions: ['driver.read']
    });
    exchangeAccountIdToken.mockResolvedValue({
      fullname: 'Example User',
      role: 'Safety',
      posit: 'Driver',
      permissions: ['driver.read']
    });
  });

  afterEach(() => {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
  });

  it('restores fullname, role, and position for the MSAL account restored after refresh', async () => {
    const account = {
      homeAccountId: 'home-account',
      localAccountId: 'local-account',
      tenantId: 'tenant'
    };
    const profile = {
      fullname: 'Example User', role: 'Admin', posit: 'Staff', permissions: ['driver.read']
    };
    const instance = { getActiveAccount: jest.fn(() => account) };
    useMsal.mockReturnValue({ instance, accounts: [account], inProgress: 'none' });
    restoreAccountProfile.mockResolvedValue(profile);

    await act(async () => {
      ReactDOM.render(
        <LocalAccountProfileProvider>
          <ProfileConsumer />
        </LocalAccountProfileProvider>,
        container
      );
      await Promise.resolve();
    });

    expect(restoreAccountProfile).toHaveBeenCalledTimes(1);
    expect(container.textContent).toBe('ready:Example User|Admin|Staff');
    expect(ProfileConsumer.context.getCurrentIdentity()).toBe('home-account:local-account:tenant');
  });

  it('deduplicates permission refresh requests and keeps the profile on transient failure', async () => {
    const account = {
      homeAccountId: 'home-account',
      localAccountId: 'local-account',
      tenantId: 'tenant'
    };
    const instance = { getActiveAccount: jest.fn(() => account) };
    const profile = {
      fullname: 'Example User', role: 'Safety', posit: 'Driver', permissions: ['driver.read']
    };
    useMsal.mockReturnValue({ instance, accounts: [account], inProgress: 'none' });
    restoreAccountProfile.mockResolvedValueOnce(profile);
    await act(async () => {
      ReactDOM.render(
        <LocalAccountProfileProvider><ProfileConsumer /></LocalAccountProfileProvider>,
        container
      );
      await Promise.resolve();
    });
    restoreAccountProfile.mockClear();
    let rejectRefresh;
    restoreAccountProfile.mockReturnValue(new Promise((resolve, reject) => {
      rejectRefresh = reject;
    }));
    let first;
    let second;
    await act(async () => {
      first = ProfileConsumer.context.refreshProfile();
      second = ProfileConsumer.context.refreshProfile();
      await Promise.resolve();
    });
    expect(restoreAccountProfile).toHaveBeenCalledTimes(1);
    await act(async () => {
      rejectRefresh(new Error('synthetic network failure'));
      expect(await first).toBeNull();
      expect(await second).toBeNull();
    });
    expect(container.textContent).toBe('ready:Example User|Safety|Driver');
    expect(ProfileConsumer.context.getCurrentProfile()).toEqual(profile);
  });

  it('waits for the initial profile exchange instead of restoring before the session exists', async () => {
    const account = {
      homeAccountId: 'home-account',
      localAccountId: 'local-account',
      tenantId: 'tenant'
    };
    const profile = {
      fullname: 'Example User', role: 'Admin', posit: 'Staff', permissions: ['driver.read']
    };
    const instance = { getActiveAccount: jest.fn(() => account) };
    const loginResult = {
      uniqueId: 'login-result',
      account,
      idToken: 'fresh-id-token',
      idTokenClaims: { nonce: 'expected-nonce', email: 'example@example.test' }
    };
    let resolveExchange;
    window.sessionStorage.setItem('safeop.local-profile.pending-nonce', 'expected-nonce');
    useMsal.mockReturnValue({ instance, accounts: [account], inProgress: 'none' });
    exchangeAccountIdToken.mockReturnValue(new Promise((resolve) => {
      resolveExchange = resolve;
    }));
    restoreAccountProfile.mockResolvedValue(profile);
    subscribeToMsalLoginResult.mockImplementation((listener) => {
      listener(loginResult);
      return () => {};
    });

    await act(async () => {
      ReactDOM.render(
        <LocalAccountProfileProvider>
          <ProfileConsumer />
        </LocalAccountProfileProvider>,
        container
      );
      await Promise.resolve();
    });

    expect(exchangeAccountIdToken).toHaveBeenCalledTimes(1);
    expect(restoreAccountProfile).not.toHaveBeenCalled();

    await act(async () => {
      resolveExchange(profile);
      await Promise.resolve();
    });

    expect(restoreAccountProfile).not.toHaveBeenCalled();
    expect(container.textContent).toBe('ready:Example User|Admin|Staff');
    expect(ProfileConsumer.context.getCurrentIdentity()).toBe('home-account:local-account:tenant');
  });

  it('unsubscribes the MSAL login result listener when the provider unmounts', () => {
    const unsubscribe = jest.fn();
    const instance = { getActiveAccount: jest.fn(() => null) };
    useMsal.mockReturnValue({ instance, accounts: [], inProgress: 'none' });
    subscribeToMsalLoginResult.mockReturnValue(unsubscribe);

    act(() => {
      ReactDOM.render(
        <LocalAccountProfileProvider><ProfileConsumer /></LocalAccountProfileProvider>,
        container
      );
    });
    ReactDOM.unmountComponentAtNode(container);

    expect(subscribeToMsalLoginResult).toHaveBeenCalledTimes(1);
    expect(unsubscribe).toHaveBeenCalledTimes(1);
  });

  it('exchanges one ID token when MSAL delivers the same LOGIN_SUCCESS more than once', async () => {
    const account = {
      homeAccountId: 'home-account',
      localAccountId: 'local-account',
      tenantId: 'tenant'
    };
    const instance = { getActiveAccount: jest.fn(() => account) };
    const listenerResult = {
      uniqueId: 'login-result',
      account,
      idToken: 'fresh-id-token',
      idTokenClaims: { nonce: 'expected-nonce', email: 'example@example.test' }
    };
    let listener;
    subscribeToMsalLoginResult.mockImplementation((callback) => {
      listener = callback;
      return () => {};
    });
    window.sessionStorage.setItem('safeop.local-profile.pending-nonce', 'expected-nonce');
    useMsal.mockReturnValue({ instance, accounts: [account], inProgress: 'login' });

    act(() => {
      ReactDOM.render(
        <LocalAccountProfileProvider><ProfileConsumer /></LocalAccountProfileProvider>,
        container
      );
    });
    await act(async () => {
      listener(listenerResult);
      listener(listenerResult);
      await Promise.resolve();
    });

    expect(exchangeAccountIdToken).toHaveBeenCalledTimes(1);
    expect(exchangeAccountIdToken).toHaveBeenCalledWith('fresh-id-token');
    expect(container.textContent).toBe('ready:Example User|Safety|Driver');
  });

  it('lets the backend validate an ID token when the optional email claim is absent', async () => {
    const account = {
      homeAccountId: 'home-account',
      localAccountId: 'local-account',
      tenantId: 'tenant'
    };
    const instance = { getActiveAccount: jest.fn(() => account) };
    const listenerResult = {
      uniqueId: 'login-result-without-email',
      account,
      idToken: 'fresh-id-token',
      idTokenClaims: { nonce: 'expected-nonce' }
    };
    let listener;
    subscribeToMsalLoginResult.mockImplementation((callback) => {
      listener = callback;
      return () => {};
    });
    window.sessionStorage.setItem('safeop.local-profile.pending-nonce', 'expected-nonce');
    useMsal.mockReturnValue({ instance, accounts: [account], inProgress: 'login' });

    act(() => {
      ReactDOM.render(
        <LocalAccountProfileProvider><ProfileConsumer /></LocalAccountProfileProvider>,
        container
      );
    });
    await act(async () => {
      listener(listenerResult);
      await Promise.resolve();
    });

    expect(exchangeAccountIdToken).toHaveBeenCalledTimes(1);
    expect(exchangeAccountIdToken).toHaveBeenCalledWith('fresh-id-token');
    expect(container.textContent).toBe('ready:Example User|Safety|Driver');
  });

  it('does not restore the previous account profile after switching accounts during a request', async () => {
    const firstAccount = {
      homeAccountId: 'first',
      localAccountId: 'first',
      tenantId: 'tenant'
    };
    const secondAccount = {
      homeAccountId: 'second',
      localAccountId: 'second',
      tenantId: 'tenant'
    };
    let activeAccount = firstAccount;
    const instance = { getActiveAccount: jest.fn(() => activeAccount) };
    let resolveFirst;
    restoreAccountProfile
      .mockReturnValueOnce(new Promise((resolve) => { resolveFirst = resolve; }))
      .mockResolvedValueOnce({
        fullname: 'Second User', role: 'Safety', posit: 'Driver'
      });
    useMsal.mockImplementation(() => ({ instance, accounts: [activeAccount], inProgress: 'none' }));

    await act(async () => {
      ReactDOM.render(
        <LocalAccountProfileProvider><ProfileConsumer /></LocalAccountProfileProvider>,
        container
      );
      await Promise.resolve();
    });
    activeAccount = secondAccount;
    await act(async () => {
      ReactDOM.render(
        <LocalAccountProfileProvider><ProfileConsumer /></LocalAccountProfileProvider>,
        container
      );
      await Promise.resolve();
    });
    await act(async () => {
      resolveFirst({ fullname: 'First User', role: 'Admin', posit: 'Staff' });
      await Promise.resolve();
    });

    expect(restoreAccountProfile).toHaveBeenCalledTimes(2);
    expect(container.textContent).toBe('ready:Second User|Safety|Driver');
  });

  it('keeps a late exchange response from updating state after provider unmount', async () => {
    const account = {
      homeAccountId: 'home-account',
      localAccountId: 'local-account',
      tenantId: 'tenant'
    };
    const instance = { getActiveAccount: jest.fn(() => account) };
    const result = {
      uniqueId: 'late-result',
      account,
      idToken: 'fresh-id-token',
      idTokenClaims: { nonce: 'late-nonce', email: 'example@example.test' }
    };
    let listener;
    let resolveExchange;
    subscribeToMsalLoginResult.mockImplementation((callback) => {
      listener = callback;
      return () => {};
    });
    exchangeAccountIdToken.mockReturnValue(new Promise((resolve) => {
      resolveExchange = resolve;
    }));
    window.sessionStorage.setItem('safeop.local-profile.pending-nonce', 'late-nonce');
    useMsal.mockReturnValue({ instance, accounts: [account], inProgress: 'login' });

    act(() => {
      ReactDOM.render(
        <LocalAccountProfileProvider><ProfileConsumer /></LocalAccountProfileProvider>,
        container
      );
    });
    act(() => {
      listener(result);
    });
    act(() => { ReactDOM.unmountComponentAtNode(container); });

    await act(async () => {
      resolveExchange({ fullname: 'Example User', role: 'Safety', posit: 'Driver' });
      await Promise.resolve();
    });
    expect(exchangeAccountIdToken).toHaveBeenCalledTimes(1);
  });

  it('marks a 401 restored profile session expired and offers nonce-based recovery', async () => {
    const account = {
      homeAccountId: 'home-account',
      localAccountId: 'local-account',
      tenantId: 'tenant'
    };
    const instance = { getActiveAccount: jest.fn(() => account), loginRedirect: jest.fn() };
    restoreAccountProfile.mockRejectedValue({ response: { status: 401 } });
    beginAccountProfileReauthentication.mockResolvedValue(undefined);
    useMsal.mockReturnValue({ instance, accounts: [account], inProgress: 'none' });

    await act(async () => {
      ReactDOM.render(
        <LocalAccountProfileProvider><ProfileConsumer /></LocalAccountProfileProvider>,
        container
      );
      await Promise.resolve();
    });
    expect(container.textContent).toBe('expired:empty');

    await act(async () => {
      await ProfileConsumer.context.recoverSession();
    });
    expect(beginAccountProfileReauthentication).toHaveBeenCalledTimes(1);
    expect(beginAccountProfileReauthentication).toHaveBeenCalledWith(instance);
  });

  it('clears a stale nonce, restores once, and resolves an invalid backend profile to expired', async () => {
    const account = { homeAccountId: 'home-account', localAccountId: 'local-account', tenantId: 'tenant' };
    const instance = { getActiveAccount: jest.fn(() => account) };
    window.sessionStorage.setItem('safeop.local-profile.pending-nonce', 'stale-synthetic-nonce');
    restoreAccountProfile.mockRejectedValueOnce({ response: { status: 401 } });
    useMsal.mockReturnValue({ instance, accounts: [account], inProgress: 'none' });
    await act(async () => {
      ReactDOM.render(
        <LocalAccountProfileProvider><ProfileConsumer /></LocalAccountProfileProvider>,
        container
      );
      await Promise.resolve();
    });
    expect(restoreAccountProfile).toHaveBeenCalledTimes(1);
    expect(window.sessionStorage.getItem('safeop.local-profile.pending-nonce')).toBeNull();
    expect(container.textContent).toBe('expired:empty');
  });

  it('clears profile state on logout and reports backend logout failures', async () => {
    const account = {
      homeAccountId: 'home-account',
      localAccountId: 'local-account',
      tenantId: 'tenant'
    };
    const instance = { getActiveAccount: jest.fn(() => account) };
    useMsal.mockReturnValue({ instance, accounts: [account], inProgress: 'none' });
    await act(async () => {
      ReactDOM.render(
        <LocalAccountProfileProvider><ProfileConsumer /></LocalAccountProfileProvider>,
        container
      );
      await Promise.resolve();
    });

    logoutAccountProfile.mockResolvedValue(undefined);
    await act(async () => { await ProfileConsumer.context.logout(); });
    expect(container.textContent).toBe('anonymous:empty');

    logoutAccountProfile.mockRejectedValue(new Error('synthetic logout failure'));
    await act(async () => {
      await expect(ProfileConsumer.context.logout()).rejects.toThrow('synthetic logout failure');
    });
    expect(container.textContent).toBe('error:empty');
    expect(ProfileConsumer.context.error).toBe('Unable to end the account profile session.');
  });
});
