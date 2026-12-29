/* global afterEach, beforeEach, describe, expect, it, jest */
/* eslint-disable react/prop-types */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { KNOWN_OFFICE_ROLES } from 'src/config/navigation/menuVisibilityPolicy';
import { NavigationPreviewProvider } from 'src/context/NavigationPreviewContext';
import useNavigationProfile from 'src/hooks/useNavigationProfile';
import { listMenuPreviews } from 'src/services/paymentRequestService';
import RolePreviewBanner from './RolePreviewBanner';
import RolePreviewControl from './RolePreviewControl';

jest.mock('src/hooks/useNavigationProfile', () => jest.fn());
jest.mock('src/services/paymentRequestService', () => ({ listMenuPreviews: jest.fn() }));
jest.mock('@material-ui/core', () => {
  const mockReact = jest.requireActual('react');
  const passthrough = ({ children }) => mockReact.createElement('div', null, children);
  return {
    Button: ({ children, onClick, ...props }) => mockReact.createElement(
      'button',
      { onClick, 'aria-label': props['aria-label'], type: 'button' },
      children
    ),
    Dialog: ({ children, open }) => (open
      ? mockReact.createElement('div', { role: 'dialog' }, children)
      : null),
    DialogActions: passthrough,
    DialogContent: passthrough,
    DialogTitle: ({ children, id }) => mockReact.createElement('h2', { id }, children),
    FormControl: passthrough,
    Hidden: passthrough,
    IconButton: ({ children, onClick, ...props }) => mockReact.createElement(
      'button',
      { onClick, 'aria-label': props['aria-label'], type: 'button' },
      children
    ),
    MenuItem: ({ children, value }) => mockReact.createElement('option', { value }, children),
    Select: ({
      children,
      onChange,
      value,
      ...props
    }) => mockReact.createElement(
      'select',
      { onChange, value, 'aria-labelledby': props['aria-labelledby'] },
      children
    ),
    Tooltip: passthrough,
    Typography: ({ children, component }) => mockReact.createElement(component || 'span', null, children),
    Box: ({ children, ...props }) => mockReact.createElement(
      'div',
      {
        role: props.role,
        'aria-live': props['aria-live']
      },
      children
    ),
    makeStyles: () => () => ({})
  };
});

const PREVIEWS = [
  { role: 'Account', position: 'Staff', permissions: ['payee.read'] },
  { role: 'Safety', position: 'Manager', permissions: [] },
  { role: 'Safety', position: 'Senoir', permissions: ['driver.read'] }
];
const openDialog = (container) => act(async () => {
  container.querySelector('[aria-label="Role Preview"]').click();
});

function renderPreviewApp(container) {
  act(() => {
    ReactDOM.render(
      <NavigationPreviewProvider>
        <RolePreviewControl />
        <RolePreviewBanner />
      </NavigationPreviewProvider>,
      container
    );
  });
}

describe('RolePreviewControl', () => {
  let container;

  beforeEach(() => {
    listMenuPreviews.mockReset().mockResolvedValue(PREVIEWS);
    useNavigationProfile.mockReturnValue({
      user: { id: 'actual-admin', role: 'AdminIT', posit: 'Manager' },
      profileReady: true
    });
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    act(() => ReactDOM.unmountComponentAtNode(container));
    container.remove();
  });

  it('shows the control only to a ready actual AdminIT profile', () => {
    KNOWN_OFFICE_ROLES.filter((role) => role !== 'AdminIT').forEach((role) => {
      useNavigationProfile.mockReturnValue({
        user: { role, posit: 'Staff' },
        profileReady: true
      });
      renderPreviewApp(container);
      expect(container.querySelector('[aria-label="Role Preview"]')).toBeNull();
      act(() => ReactDOM.unmountComponentAtNode(container));
    });

    useNavigationProfile.mockReturnValue({
      user: { role: 'AdminIT', posit: 'Manager' },
      profileReady: false
    });
    renderPreviewApp(container);
    expect(container.querySelector('[aria-label="Role Preview"]')).toBeNull();

    useNavigationProfile.mockReturnValue({ user: null, profileReady: false });
    renderPreviewApp(container);
    expect(container.querySelector('[aria-label="Role Preview"]')).toBeNull();
  });

  it('offers the roles and positions in use and applies preview without changing actual profile', async () => {
    const actualUser = { id: 'actual-admin', role: 'AdminIT', posit: 'Manager' };
    useNavigationProfile.mockReturnValue({ user: actualUser, profileReady: true });
    renderPreviewApp(container);
    const controlButton = container.querySelector('[aria-label="Role Preview"]');
    expect(controlButton).not.toBeNull();

    await openDialog(container);
    let selects = Array.from(container.querySelectorAll('select'));
    expect(Array.from(selects[0].options).map(({ value }) => value)).toEqual(['Account', 'Safety']);
    expect(Array.from(selects[1].options).map(({ value }) => value)).toEqual(['Staff']);

    act(() => Simulate.change(selects[0], { target: { value: 'Safety' } }));
    selects = Array.from(container.querySelectorAll('select'));
    expect(Array.from(selects[1].options).map(({ value }) => value)).toEqual(['Manager', 'Senoir']);
    act(() => Simulate.change(selects[1], { target: { value: 'Senoir' } }));
    const applyButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Apply Preview');
    act(() => applyButton.click());

    expect(container.textContent).toContain('Preview Mode: Safety / Senoir');
    expect(container.textContent).toContain('Actual Role: AdminIT');
    expect(container.querySelector('[aria-label="Role Preview"]')).not.toBeNull();
    expect(actualUser).toEqual({ id: 'actual-admin', role: 'AdminIT', posit: 'Manager' });

    const exitButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Exit Preview');
    act(() => exitButton.click());
    expect(container.textContent).not.toContain('Preview Mode:');
    expect(container.querySelector('[aria-label="Role Preview"]')).not.toBeNull();
  });

  it('can try again when the list cannot be loaded', async () => {
    listMenuPreviews.mockRejectedValueOnce(new Error('offline'));
    renderPreviewApp(container);
    await openDialog(container);
    expect(container.querySelector('select')).toBeNull();
    const retry = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'ลองอีกครั้ง');
    await act(async () => { retry.click(); });
    expect(container.querySelectorAll('select')).toHaveLength(2);
  });

  it('does not apply selections when Cancel is chosen', async () => {
    renderPreviewApp(container);
    await openDialog(container);
    const roleSelect = container.querySelector('select[aria-labelledby="role-preview-role-label"]');
    act(() => Simulate.change(roleSelect, { target: { value: 'Safety' } }));
    const cancelButton = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'Cancel');
    act(() => cancelButton.click());

    expect(container.textContent).not.toContain('Preview Mode:');
    await openDialog(container);
    expect(container.querySelector('select[aria-labelledby="role-preview-role-label"]').value)
      .toBe('Account');
    expect(container.textContent).not.toContain('Preview Mode:');
  });
});
