/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import DriverHeader from './Header';
import VehicleHeader from '../VehicleListView/Header';

jest.mock('@material-ui/icons/AssignmentIndOutlined', () => {
  const ReactForIcon = jest.requireActual('react');
  return () => ReactForIcon.createElement('svg', { 'data-testid': 'driver-header-icon' });
});
jest.mock('@material-ui/icons/AirportShuttleOutlined', () => {
  const ReactForIcon = jest.requireActual('react');
  return () => ReactForIcon.createElement('svg', { 'data-testid': 'vehicle-header-icon' });
});
jest.mock('react-feather', () => {
  const ReactForFeather = jest.requireActual('react');
  return {
    Grid: () => ReactForFeather.createElement('i'),
    RefreshCw: () => ReactForFeather.createElement('i')
  };
});
jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const wrapper = (tag) => ({
    children, className, display, alignItems, justifyContent, spacing, item, xs, md,
    container, minWidth, ...props
  }) => (
    ReactForMaterial.createElement(tag, { className, ...props }, children)
  );
  return {
    Box: wrapper('div'),
    Button: ({ children, startIcon, ...props }) => ReactForMaterial.createElement('button', { type: 'button', ...props }, children),
    CircularProgress: () => ReactForMaterial.createElement('i'),
    Grid: wrapper('div'),
    Typography: wrapper('span'),
    makeStyles: () => () => ({
      root: '',
      content: '',
      identity: '',
      iconWrap: '',
      eyebrow: '',
      title: '',
      description: '',
      actions: '',
      refreshGroup: 'vehicle-refresh-group',
      actionButton: '',
      refreshButton: '',
      exportButton: '',
      button: 'vehicle-button',
      refresh: '',
      export: 'vehicle-export',
      syncHint: 'vehicle-sync-hint'
    })
  };
});

describe('Master Data page headers', () => {
  let container;
  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    if (container) container.remove();
    container = null;
  });

  it('uses the approved Driver icon and removes the descriptive subtitle', () => {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(<DriverHeader onRefresh={() => {}} onOpenExport={() => {}} />, container);
    });
    expect(container.querySelector('[data-testid="driver-header-icon"]')).toBeTruthy();
    expect(container.querySelector('.description')).toBeNull();
    expect(container.textContent).toContain('MASTER DATA / DRIVER INFORMATION');
  });

  it('renders Vehicle header and actions with the approved icon and no title subtitle', () => {
    container = document.createElement('div');
    const onRefresh = jest.fn();
    const onOpenExport = jest.fn();
    act(() => {
      ReactDOM.render(
        <VehicleHeader onRefresh={onRefresh} onOpenExport={onOpenExport} canExport />,
        container
      );
    });
    expect(container.querySelector('[data-testid="vehicle-header-icon"]')).toBeTruthy();
    expect(container.textContent).toContain('MASTER DATA / VEHICLES INFORMATION');
    expect(container.querySelector('.description')).toBeNull();
    const refreshGroup = container.querySelector('[data-testid="vehicle-refresh-group"]');
    const exportButton = container.querySelector('[data-testid="vehicle-export-button"]');
    expect(refreshGroup.querySelector('button')).toBeTruthy();
    expect(refreshGroup.querySelector('.vehicle-sync-hint')).toBeTruthy();
    expect(exportButton.className).toContain('vehicle-export');
    const buttons = container.querySelectorAll('button');
    act(() => { Simulate.click(buttons[0]); });
    act(() => { Simulate.click(buttons[1]); });
    expect(onRefresh).toHaveBeenCalledTimes(1);
    expect(onOpenExport).toHaveBeenCalledTimes(1);
  });
});
