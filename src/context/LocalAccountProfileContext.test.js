/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { useMsal } from '@azure/msal-react';
import { subscribeToMsalLoginResult } from 'src/auth/msalLoginResultBridge';
import {
  exchangeAccountIdToken,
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
  const { profile, status } = useLocalAccountProfile();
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
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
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
  });
});
