/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import { useLocalAccountProfile } from 'src/context/LocalAccountProfileContext';
import { useStandaloneErpAuth } from 'src/context/StandaloneErpAuthContext';
import VehiclePermissionGuard from './VehiclePermissionGuard';

jest.mock('src/auth/developmentAuth', () => ({
  localMsalAuthEnabled: true,
  productionErpAuthEnabled: false
}));
jest.mock('src/auth/useCurrentAppUser', () => jest.fn());
jest.mock('src/context/LocalAccountProfileContext', () => ({
  useLocalAccountProfile: jest.fn()
}));
jest.mock('src/context/StandaloneErpAuthContext', () => ({
  useStandaloneErpAuth: jest.fn()
}));
jest.mock('src/components/SplashScreen', () => () => <div>Loading profile</div>);
jest.mock('src/views/pages/AccessDeniedView', () => ({ message }) => <div>{message}</div>);
jest.mock('react-router-dom', () => {
  const ReactForRouter = jest.requireActual('react');
  return {
    Redirect: ({ to }) => ReactForRouter.createElement('div', null, `Redirecting to ${to}`)
  };
});

describe('VehiclePermissionGuard', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
    useCurrentAppUser.mockReturnValue({ permissions: ['vehicle_inspection.read'] });
    useLocalAccountProfile.mockReturnValue({ status: 'ready' });
    useStandaloneErpAuth.mockReturnValue({ status: 'authenticated' });
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    jest.clearAllMocks();
  });

  const renderGuard = () => {
    ReactDOM.render(
      <VehiclePermissionGuard><div>Protected vehicle lookup</div></VehiclePermissionGuard>,
      container
    );
  };

  it('renders the protected lookup only when the trusted profile grants vehicle_inspection.read', () => {
    renderGuard();
    expect(container.textContent).toContain('Protected vehicle lookup');

    useCurrentAppUser.mockReturnValue({ permissions: ['driver.read'] });
    renderGuard();
    expect(container.textContent).toContain('does not have permission to open Vehicle Inspection');
    expect(container.textContent).not.toContain('Protected vehicle lookup');
  });

  it('waits for profile restoration and fails closed after a profile error or expiration', () => {
    useLocalAccountProfile.mockReturnValue({ status: 'loading' });
    renderGuard();
    expect(container.textContent).toContain('Loading profile');
    expect(container.textContent).not.toContain('Protected vehicle lookup');

    useLocalAccountProfile.mockReturnValue({ status: 'expired' });
    useCurrentAppUser.mockReturnValue(null);
    renderGuard();
    expect(container.textContent).toContain('permissions could not be verified');
    expect(container.textContent).not.toContain('Protected vehicle lookup');

    ['missing', 'error'].forEach((status) => {
      useLocalAccountProfile.mockReturnValue({ status });
      renderGuard();
      expect(container.textContent).toContain('permissions could not be verified');
      expect(container.textContent).not.toContain('Protected vehicle lookup');
    });
  });

  it('does not retain access after logout or account switching removes vehicle_inspection.read', () => {
    renderGuard();
    expect(container.textContent).toContain('Protected vehicle lookup');

    useLocalAccountProfile.mockReturnValue({ status: 'logging-out' });
    renderGuard();
    expect(container.textContent).toContain('Redirecting to /login');
    expect(container.textContent).not.toContain('Protected vehicle lookup');

    useLocalAccountProfile.mockReturnValue({ status: 'ready' });
    useCurrentAppUser.mockReturnValue({ permissions: [] });
    renderGuard();
    expect(container.textContent).toContain('does not have permission to open Vehicle Inspection');
    expect(container.textContent).not.toContain('Protected vehicle lookup');
  });

  it('redirects an anonymous local profile session to login', () => {
    useLocalAccountProfile.mockReturnValue({ status: 'anonymous' });
    renderGuard();
    expect(container.textContent).toContain('Redirecting to /login');
    expect(container.textContent).not.toContain('Protected vehicle lookup');
  });
});
