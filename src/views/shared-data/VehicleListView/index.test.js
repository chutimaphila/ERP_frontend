/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import {
  exportVehicles, fetchVehicleFilters, fetchVehicles, VEHICLE_EXPORT_COLUMNS
} from 'src/services/vehicleService';
import VehicleListView from './index';

jest.mock('src/services/vehicleService', () => ({
  VEHICLE_EXPORT_COLUMNS: ['VH_CODE', 'VH_TYPE', 'VH_REGIS_PLATE', 'TAX_EXP_DATE', 'VH_GPS', 'OWNER_NAME', 'DRIVER_NAME', 'CUSTOMER_SHORT_NAME'],
  exportVehicles: jest.fn(),
  fetchVehicleFilters: jest.fn(),
  fetchVehicles: jest.fn()
}));

jest.mock('src/context/NavigationPreviewContext', () => ({
  __esModule: true,
  useNavigationPreview: () => global.mockVehicleProfile
}));

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  return ({ children }) => ReactForPage.createElement('div', null, children);
});

jest.mock('./Header', () => ({
  onRefresh, onOpenExport, canExport, isRefreshing
}) => {
  const ReactForHeader = jest.requireActual('react');
  return ReactForHeader.createElement(ReactForHeader.Fragment, null,
    ReactForHeader.createElement('button', {
      type: 'button', 'data-testid': 'refresh', disabled: isRefreshing, onClick: onRefresh
    }, 'refresh'),
    canExport && ReactForHeader.createElement('button', { type: 'button', 'data-testid': 'open-export', onClick: onOpenExport }, 'export'));
});

jest.mock('./Results', () => ({
  vehicles, selectedIds, page, onToggleOne, onPageChange, onFilterChange,
  onClearFilters, onKeywordChange, keyword, selectedCount, profileReady
}) => {
  const ReactForResults = jest.requireActual('react');
  return ReactForResults.createElement('section', null,
    ReactForResults.createElement('span', { 'data-testid': 'selected-count' }, String(selectedCount)),
    ReactForResults.createElement('span', { 'data-testid': 'profile-ready' }, String(profileReady)),
    ReactForResults.createElement('input', { 'data-testid': 'keyword', value: keyword, onChange: (event) => onKeywordChange(event.target.value) }),
    ReactForResults.createElement('button', { type: 'button', 'data-testid': 'filter-customer', onClick: () => onFilterChange('customer', 'C001') }, 'customer'),
    ReactForResults.createElement('button', { type: 'button', 'data-testid': 'clear', onClick: onClearFilters }, 'clear'),
    ReactForResults.createElement('button', { type: 'button', 'data-testid': 'next', onClick: () => onPageChange(null, page + 1) }, 'next'),
    vehicles.map((vehicle) => ReactForResults.createElement('button', {
      type: 'button',
      key: vehicle.ID,
      'data-testid': `vehicle-${vehicle.ID}`,
      onClick: () => onToggleOne(vehicle.ID),
      'aria-pressed': selectedIds.includes(vehicle.ID)
    }, vehicle.VH_CODE)));
});

jest.mock('./ExportDialog', () => ({ open, onExport, isExporting }) => {
  const ReactForDialog = jest.requireActual('react');
  return open ? ReactForDialog.createElement('button', {
    type: 'button',
    'data-testid': 'confirm-export',
    disabled: isExporting,
    onClick: () => onExport({ scope: 'SELECTED', columns: global.mockVehicleExportColumns })
  }, 'confirm') : null;
});

jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const wrapper = (tag) => ({
    children, maxWidth, disableGutters, mt, ...props
  }) => ReactForMaterial.createElement(tag, props, children);
  return {
    Box: wrapper('div'),
    Container: wrapper('main'),
    Snackbar: ({ children }) => children,
    makeStyles: () => () => ({ root: '', alert: '' })
  };
});

jest.mock('@material-ui/lab', () => ({
  Alert: ({ children }) => jest.requireActual('react').createElement('div', null, children)
}));

describe('Vehicle Information page orchestration', () => {
  let container;
  const record = (ID) => ({
    ID,
    VH_CODE: `VH-${ID}`,
    VH_TYPE: 'Truck',
    VH_REGIS_PLATE: null,
    VH_REGIS_PROVINCE: null,
    VH_GPS: null,
    CUSTOMER_SHORT_NAME: 'Example',
    OWNER_NAME: null,
    DRIVER_NAME: null,
    UDATE: null,
    TAX_EXP_DATE: null
  });

  beforeEach(() => {
    global.mockVehicleProfile = {
      actualUser: { role: 'Admin', permissions: ['vehicle.read', 'vehicle.export'], csrfToken: 'a'.repeat(64) },
      profileReady: true
    };
    global.mockVehicleExportColumns = VEHICLE_EXPORT_COLUMNS;
    fetchVehicleFilters.mockResolvedValue({ customer: [{ value: 'C001', label: 'Example' }], gps: [] });
    fetchVehicles.mockResolvedValue({
      vehicles: [record(1)],
      pagination: {
        total: 2, page: 1, limit: 25, totalPages: 1
      }
    });
    exportVehicles.mockResolvedValue({ data: new Blob(['csv']), headers: {} });
    URL.createObjectURL = jest.fn(() => 'blob:vehicle-export');
    URL.revokeObjectURL = jest.fn();
    jest.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {});
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    if (container) container.remove();
    container = null;
    delete global.mockVehicleProfile;
    delete global.mockVehicleExportColumns;
    jest.restoreAllMocks();
    jest.clearAllMocks();
  });

  async function renderPage() {
    await act(async () => {
      ReactDOM.render(<VehicleListView />, container);
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  it('loads API filters and the first server-paginated dataset without mock records', async () => {
    await renderPage();
    expect(fetchVehicleFilters).toHaveBeenCalledTimes(1);
    expect(fetchVehicles).toHaveBeenCalledWith({
      keyword: '', customer: 'ALL', gps: 'ALL', page: 1, limit: 25
    });
    expect(container.querySelector('[data-testid="vehicle-1"]')).toBeTruthy();
  });

  it('resets to page one on filter changes and preserves selection only for loaded rows', async () => {
    await renderPage();
    act(() => Simulate.click(container.querySelector('[data-testid="vehicle-1"]')));
    expect(container.querySelector('[data-testid="selected-count"]').textContent).toBe('1');

    fetchVehicles.mockResolvedValueOnce({
      vehicles: [record(2)],
      pagination: {
        total: 2, page: 2, limit: 25, totalPages: 1
      }
    });
    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="next"]'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(fetchVehicles).toHaveBeenLastCalledWith({
      keyword: '', customer: 'ALL', gps: 'ALL', page: 2, limit: 25
    });
    expect(container.querySelector('[data-testid="selected-count"]').textContent).toBe('1');

    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="filter-customer"]'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(fetchVehicles).toHaveBeenLastCalledWith({
      keyword: '', customer: 'C001', gps: 'ALL', page: 1, limit: 25
    });
    expect(container.querySelector('[data-testid="selected-count"]').textContent).toBe('0');
  });

  it('refreshes using Vehicle Read API and hides export without effective Backend permission', async () => {
    await renderPage();
    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="refresh"]'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(fetchVehicles).toHaveBeenCalledTimes(2);

    global.mockVehicleProfile = { actualUser: { role: 'Admin', permissions: [] }, profileReady: true };
    await act(async () => { ReactDOM.render(<VehicleListView />, container); });
    expect(container.querySelector('[data-testid="open-export"]')).toBeNull();
  });

  it('uses the existing export API with selected loaded IDs, exact columns and verified CSRF', async () => {
    await renderPage();
    act(() => Simulate.click(container.querySelector('[data-testid="vehicle-1"]')));
    act(() => Simulate.click(container.querySelector('[data-testid="open-export"]')));
    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="confirm-export"]'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(exportVehicles).toHaveBeenCalledWith({
      scope: 'SELECTED',
      ids: [1],
      columns: VEHICLE_EXPORT_COLUMNS,
      filters: { keyword: '', customer: 'ALL', gps: 'ALL' },
      csrfToken: 'a'.repeat(64)
    });
    expect(URL.createObjectURL).toHaveBeenCalled();
  });

  it('reports API failures and can recover using the explicit refresh button', async () => {
    fetchVehicles.mockRejectedValueOnce(new Error('Vehicle API unavailable'));
    await renderPage();
    expect(container.textContent).toContain('Vehicle API unavailable');
    fetchVehicles.mockResolvedValueOnce({
      vehicles: [record(3)],
      pagination: {
        total: 1, page: 1, limit: 25, totalPages: 1
      }
    });
    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="refresh"]'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(container.querySelector('[data-testid="vehicle-3"]')).toBeTruthy();
  });
});
