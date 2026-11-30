/* global describe, expect, it, jest */
/* eslint-disable react/prop-types */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { AuthError } from '@azure/msal-browser';
import { useMsal } from '@azure/msal-react';
import { logout } from 'src/actions/accountActions';
import useLocalMsalAccount from 'src/auth/useLocalMsalAccount';
import Account, {
  createSafeLogoutDiagnostic,
  performLocalMsalLogout
} from './Account';

const mockEnqueueSnackbar = jest.fn();
const mockProfileLogout = jest.fn().mockResolvedValue(undefined);
const mockProfileContext = {
  profile: { fullname: 'Example User', role: 'Admin', posit: 'Staff' },
  status: 'ready',
  error: null,
  logout: mockProfileLogout
};

jest.mock('@azure/msal-react', () => ({ useMsal: jest.fn() }));
jest.mock('src/auth/useLocalMsalAccount', () => jest.fn());
jest.mock('src/context/LocalAccountProfileContext', () => ({
  useLocalAccountProfile: () => mockProfileContext
}));
jest.mock('src/auth/developmentAuth', () => ({ localMsalAuthEnabled: true }));
jest.mock('notistack', () => ({
  useSnackbar: () => ({ enqueueSnackbar: mockEnqueueSnackbar })
}));
jest.mock('@material-ui/core', () => {
  const mockReact = jest.requireActual('react');
  return {
    Avatar: () => null,
    Box: mockReact.forwardRef(({ children, component, onClick }, ref) => mockReact.createElement(
      component || 'div',
      { onClick, ref },
      children
    )),
    ButtonBase: 'button',
    Hidden: ({ children }) => mockReact.createElement('div', null, children),
    Menu: ({ children }) => mockReact.createElement('div', null, children),
    MenuItem: ({ children, onClick }) => mockReact.createElement('button', {
      type: 'button',
      onClick
    }, children),
    Typography: ({ children }) => mockReact.createElement('span', null, children),
    makeStyles: () => () => ({})
  };
});

jest.mock('src/actions/accountActions', () => ({
  logout: jest.fn()
}));

const createMsalInstance = (logoutRedirect = jest.fn().mockResolvedValue(undefined)) => ({
  getConfiguration: () => ({ auth: { redirectUri: 'http://localhost:3000' } }),
  logoutRedirect
});

describe('local MSAL logout diagnostics', () => {
  it('does not show profile restore errors or reauthentication action in the account menu', async () => {
    const container = document.createElement('div');
    mockProfileContext.status = 'expired';
    mockProfileContext.error = 'ไม่สามารถโหลดข้อมูลบัญชีได้ กรุณาลองเข้าสู่ระบบใหม่';
    useMsal.mockReturnValue({
      instance: createMsalInstance(),
      inProgress: 'none'
    });
    useLocalMsalAccount.mockReturnValue({
      account: { homeAccountId: 'selected-account' },
      status: 'authenticated'
    });

    await act(async () => {
      ReactDOM.render(<Account />, container);
    });

    expect(container.textContent).not.toContain(mockProfileContext.error);
    expect(container.textContent).not.toContain('ยืนยันตัวตนใหม่');
    expect(container.textContent).toContain('Logout');

    ReactDOM.unmountComponentAtNode(container);
    mockProfileContext.status = 'ready';
    mockProfileContext.error = null;
  });

  it('passes the MsalProvider instance and selected account through the component boundary', async () => {
    const account = { homeAccountId: 'selected-account' };
    const logoutRedirect = jest.fn().mockResolvedValue(undefined);
    const instance = createMsalInstance(logoutRedirect);
    const container = document.createElement('div');

    useMsal.mockReturnValue({ instance, inProgress: 'none' });
    useLocalMsalAccount.mockReturnValue({ account, status: 'authenticated' });
    mockProfileLogout.mockClear();

    await act(async () => {
      ReactDOM.render(<Account />, container);
    });

    const logoutButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Logout');

    await act(async () => {
      Simulate.click(logoutButton);
      await Promise.resolve();
    });

    expect(useMsal).toHaveBeenCalled();
    expect(mockProfileLogout).toHaveBeenCalledTimes(1);
    expect(logoutRedirect).toHaveBeenCalledTimes(1);
    expect(logoutRedirect).toHaveBeenCalledWith({
      account,
      postLogoutRedirectUri: 'http://localhost:3000'
    });
    expect(mockEnqueueSnackbar).not.toHaveBeenCalled();

    ReactDOM.unmountComponentAtNode(container);
  });

  it('passes the selected account and configured post-logout URI to logoutRedirect', async () => {
    const account = { homeAccountId: 'account-id', username: 'user@example.test' };
    const logoutRedirect = jest.fn().mockResolvedValue(undefined);
    const instance = createMsalInstance(logoutRedirect);

    await performLocalMsalLogout({
      instance,
      account,
      interactionStatus: 'none',
      enqueueSnackbar: jest.fn(),
      isDevelopment: true,
      logger: { warn: jest.fn() }
    });

    expect(logoutRedirect).toHaveBeenCalledWith({
      account,
      postLogoutRedirectUri: 'http://localhost:3000'
    });
  });

  it('shows the existing generic snackbar and only sanitized diagnostics on rejection', async () => {
    const snackbar = jest.fn();
    const warn = jest.fn();
    const instance = createMsalInstance(
      jest.fn().mockRejectedValue(new AuthError('interaction_in_progress', 'private error text'))
    );

    await performLocalMsalLogout({
      instance,
      account: { username: 'private@example.test' },
      interactionStatus: 'none',
      enqueueSnackbar: snackbar,
      isDevelopment: true,
      logger: { warn }
    });

    expect(snackbar).toHaveBeenCalledWith('Unable to logout', { variant: 'error' });
    expect(warn).toHaveBeenCalledWith('[SAFE-OP] Local MSAL logout failed', {
      errorType: 'msal-auth-error',
      errorCode: 'interaction_in_progress',
      interactionStatus: 'none',
      hasSelectedAccount: true,
      hasRedirectUri: true,
      hasMsalInstance: true
    });
    expect(JSON.stringify(warn.mock.calls)).not.toMatch(/private|example|token|message/i);
  });

  it('classifies standard JavaScript errors without exposing their messages', () => {
    expect(createSafeLogoutDiagnostic(new Error('private error text'), {
      interactionStatus: 'startup',
      hasSelectedAccount: false,
      hasRedirectUri: true,
      hasMsalInstance: true
    })).toEqual({
      errorType: 'javascript-error',
      errorCode: 'unavailable',
      interactionStatus: 'startup',
      hasSelectedAccount: false,
      hasRedirectUri: true,
      hasMsalInstance: true
    });
  });

  it('uses safe fallback categories for unknown values and unexpected error codes', () => {
    const diagnostic = createSafeLogoutDiagnostic({
      name: 'private type',
      errorCode: 'private@example.test',
      message: 'private message',
      accessToken: 'private token'
    }, { interactionStatus: 'private status' });

    expect(diagnostic).toEqual({
      errorType: 'unknown-object',
      errorCode: 'unrecognized-msal-error-code',
      interactionStatus: 'other-or-unavailable',
      hasSelectedAccount: false,
      hasRedirectUri: false,
      hasMsalInstance: false
    });
    expect(JSON.stringify(diagnostic)).not.toMatch(/private|example|token|message/i);
  });

  it.each([
    [null, 'null-error'],
    [undefined, 'undefined-error']
  ])('handles a %s rejection without throwing', async (thrownValue, expectedType) => {
    const warn = jest.fn();
    const instance = createMsalInstance(jest.fn().mockRejectedValue(thrownValue));

    await expect(performLocalMsalLogout({
      instance,
      account: null,
      interactionStatus: 'logout',
      enqueueSnackbar: jest.fn(),
      isDevelopment: true,
      logger: { warn }
    })).resolves.toBeUndefined();

    expect(warn.mock.calls[0][1].errorType).toBe(expectedType);
  });

  it('does not emit diagnostics when development logging is disabled', async () => {
    const warn = jest.fn();
    const snackbar = jest.fn();
    const instance = createMsalInstance(jest.fn().mockRejectedValue(new Error('private')));

    await performLocalMsalLogout({
      instance,
      account: null,
      interactionStatus: 'none',
      enqueueSnackbar: snackbar,
      isDevelopment: false,
      logger: { warn }
    });

    expect(warn).not.toHaveBeenCalled();
    expect(snackbar).toHaveBeenCalledWith('Unable to logout', { variant: 'error' });
  });

  it('handles a missing MSAL instance and reports only its absence', async () => {
    const warn = jest.fn();
    const snackbar = jest.fn();

    await expect(performLocalMsalLogout({
      instance: undefined,
      account: { homeAccountId: 'selected-account' },
      interactionStatus: 'none',
      enqueueSnackbar: snackbar,
      isDevelopment: true,
      logger: { warn }
    })).resolves.toBeUndefined();

    expect(snackbar).toHaveBeenCalledWith('Unable to logout', { variant: 'error' });
    expect(warn.mock.calls[0][1]).toEqual({
      errorType: 'javascript-error',
      errorCode: 'unavailable',
      interactionStatus: 'none',
      hasSelectedAccount: true,
      hasRedirectUri: false,
      hasMsalInstance: false
    });
  });

  it('does not invoke the legacy ERP logout action', async () => {
    const instance = createMsalInstance();

    await performLocalMsalLogout({
      instance,
      account: { homeAccountId: 'account-id' },
      interactionStatus: 'none',
      enqueueSnackbar: jest.fn(),
      isDevelopment: true,
      logger: { warn: jest.fn() }
    });

    expect(logout).not.toHaveBeenCalled();
  });

  it('does not trust an errorCode getter or diagnostic logger that throws', async () => {
    const unsafeError = Object.defineProperty({}, 'errorCode', {
      get() {
        throw new Error('private getter failure');
      }
    });
    const diagnostic = createSafeLogoutDiagnostic(unsafeError);
    const instance = createMsalInstance(jest.fn().mockRejectedValue(unsafeError));

    await expect(performLocalMsalLogout({
      instance,
      account: null,
      interactionStatus: 'none',
      enqueueSnackbar: jest.fn(),
      isDevelopment: true,
      logger: { warn: () => { throw new Error('private logger failure'); } }
    })).resolves.toBeUndefined();

    expect(diagnostic.errorCode).toBe('unavailable');
  });
});
