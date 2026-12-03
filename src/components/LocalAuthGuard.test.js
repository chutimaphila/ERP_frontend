/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { MemoryRouter, Route, Switch } from 'react-router-dom';
import useLocalMsalAccount from 'src/auth/useLocalMsalAccount';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import AuthGuard from './AuthGuard';
import GuestGuard from './GuestGuard';

jest.mock('src/auth/developmentAuth', () => ({
  developmentAuthEnabled: false,
  localMsalAuthEnabled: true,
  productionErpAuthEnabled: false
}));
jest.mock('src/auth/useLocalMsalAccount', () => ({ __esModule: true, default: jest.fn() }));
jest.mock('src/context/LocalAccountProfileContext', () => ({ useLocalAccountProfile: jest.fn() }));

function renderRoutes() {
  const container = document.createElement('div');
  document.body.appendChild(container);
  act(() => {
    ReactDOM.render(
      <MemoryRouter initialEntries={['/app']}>
        <Switch>
          <Route path="/app"><AuthGuard><div>protected app</div></AuthGuard></Route>
          <Route path="/login"><GuestGuard><div>normal login page</div></GuestGuard></Route>
        </Switch>
      </MemoryRouter>,
      container
    );
  });
  return container;
}

describe('Local profile authentication guards', () => {
  let container;
  beforeEach(() => {
    jest.clearAllMocks();
    useLocalMsalAccount.mockReturnValue({ status: 'authenticated' });
    useLocalAccountProfile.mockReturnValue({ status: 'ready' });
  });
  afterEach(() => {
    if (container) {
      act(() => { ReactDOM.unmountComponentAtNode(container); });
      container.remove();
    }
    container = null;
  });

  it('routes an existing Microsoft account with an expired Backend session to Login without a loop', () => {
    useLocalAccountProfile.mockReturnValue({ status: 'expired' });
    container = renderRoutes();
    expect(container.textContent).toBe('normal login page');
  });

  it('restores a valid Backend profile on refresh and keeps the protected route', () => {
    container = renderRoutes();
    expect(container.textContent).toBe('protected app');
  });

  it('ends the loading state on profile service errors without treating them as expired sessions', () => {
    useLocalAccountProfile.mockReturnValue({ status: 'error' });
    container = renderRoutes();
    expect(container.textContent).toContain('Unable to verify the account profile.');
    expect(container.textContent).not.toContain('normal login page');
  });
});
