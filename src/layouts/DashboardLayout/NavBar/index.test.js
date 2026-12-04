/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { MemoryRouter } from 'react-router-dom';
import useCurrentAppUser from 'src/auth/useCurrentAppUser';
import NavBar from './index';

jest.mock('src/auth/useCurrentAppUser', () => jest.fn());
jest.mock('src/components/Logo', () => () => null);
jest.mock('./NavItem', () => ({ href, title }) => <a href={href}>{title}</a>);
jest.mock('react-perfect-scrollbar', () => ({ children }) => <div>{children}</div>);
jest.mock('@material-ui/core', () => {
  const mockReact = jest.requireActual('react');
  const passthrough = ({ children }) => mockReact.createElement('div', null, children);
  return {
    Box: passthrough,
    Divider: () => null,
    Drawer: passthrough,
    Hidden: passthrough,
    IconButton: ({ children, onClick }) => mockReact.createElement('button', { onClick }, children),
    List: passthrough,
    ListSubheader: passthrough,
    Typography: passthrough,
    makeStyles: () => () => ({})
  };
});

describe('Driver Information navigation permission rendering', () => {
  let container;

  beforeEach(() => {
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('renders the Driver Information link only when driver.read is granted by Backend profile', () => {
    useCurrentAppUser.mockReturnValue({ permissions: ['driver.read'] });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expect(container.querySelector('a[href="/app/safety/drivers"]')).not.toBeNull();

    useCurrentAppUser.mockReturnValue({ permissions: [] });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expect(container.querySelector('a[href="/app/safety/drivers"]')).toBeNull();
  });

  it('renders Vehicle Inspection only when vehicle.read is granted by Backend profile', () => {
    useCurrentAppUser.mockReturnValue({ permissions: ['vehicle.read'] });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expect(container.querySelector('a[href="/app/vehicle-inspection"]')).not.toBeNull();
    expect(container.querySelector('a[href="/app/vehicle-inspection/history"]')).not.toBeNull();
    expect(container.textContent).toContain('MAINTENANCE');
    expect(container.textContent).toContain('ประวัติการตรวจ');

    useCurrentAppUser.mockReturnValue({ permissions: ['driver.read'] });
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expect(container.querySelector('a[href="/app/vehicle-inspection"]')).toBeNull();
    expect(container.querySelector('a[href="/app/vehicle-inspection/history"]')).toBeNull();
    expect(container.querySelector('a[href="/app/safety/drivers"]')).not.toBeNull();
  });

  it('hides protected navigation while the profile permissions are unresolved', () => {
    useCurrentAppUser.mockReturnValue(null);
    ReactDOM.render(<MemoryRouter><NavBar /></MemoryRouter>, container);
    expect(container.querySelector('a[href="/app/vehicle-inspection"]')).toBeNull();
    expect(container.querySelector('a[href="/app/safety/drivers"]')).toBeNull();
  });
});
