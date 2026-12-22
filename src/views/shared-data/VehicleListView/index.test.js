/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import {
  exportVehicles, fetchVehicleDocument, fetchVehicleFilters, fetchVehicles, VEHICLE_EXPORT_COLUMNS
} from 'src/services/vehicleService';
import { downloadWorkbook, parseCsv, workbookBlob } from 'src/utils/xlsxExport';
import VehicleListView from './index';

jest.mock('notistack', () => ({
  useSnackbar: () => ({
    enqueueSnackbar: (...args) => (global.mockEnqueueSnackbar || (() => {}))(...args)
  })
}));
jest.mock('src/utils/xlsxExport', () => ({
  downloadWorkbook: jest.fn(),
  readBlobText: jest.fn().mockResolvedValue('VH_CODE\nVH001'),
  parseCsv: jest.fn().mockReturnValue([['VH_CODE'], ['VH001']]),
  workbookBlob: jest.fn().mockResolvedValue(new global.Blob(['xlsx']))
}));

jest.mock('src/services/vehicleService', () => ({
  VEHICLE_EXPORT_COLUMNS: [
    'VH_CODE', 'VH_TYPE', 'VH_REGIS_PLATE', 'VH_REGIS_PROVINCE', 'TAX_EXP_DATE',
    'ACT_EXP_DATE', 'INRC_EXP_DATE', 'VH_GPS', 'OWNER_NAME', 'DRIVER_NAME',
    'CUSTOMER_SHORT_NAME', 'UDATE'
  ],
  exportVehicles: jest.fn(),
  fetchVehicleDocument: jest.fn(),
  fetchVehicleFilters: jest.fn(),
  withFullCustomerNames: (options) => options,
  fetchVehicleCustomers: jest.fn(() => Promise.resolve([{ CODE: 'C001', SHORT_NAME: 'Customer Short Name', FULL_NAME: 'Customer Full Name Co., Ltd.' }])),
  fetchVehicles: jest.fn(),
  fetchVehicleDetail: jest.fn(),
  updateVehicle: jest.fn()
}));

jest.mock('src/context/NavigationPreviewContext', () => ({
  __esModule: true,
  useNavigationPreview: () => global.mockVehicleProfile
}));

jest.mock('react-router-dom', () => ({
  useHistory: () => ({ push: global.mockVehicleHistoryPush })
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
  onClearFilters, onKeywordChange, keyword, selectedCount, profileReady,
  onViewVehicle, onEditVehicle, onOpenDocument, statusCounts
}) => {
  const ReactForResults = jest.requireActual('react');
  return ReactForResults.createElement('section', null,
    ReactForResults.createElement('span', { 'data-testid': 'selected-count' }, String(selectedCount)),
    ReactForResults.createElement('span', { 'data-testid': 'profile-ready' }, String(profileReady)),
    ReactForResults.createElement('span', { 'data-testid': 'status-counts' }, JSON.stringify(statusCounts)),
    ReactForResults.createElement('input', { 'data-testid': 'keyword', value: keyword, onChange: (event) => onKeywordChange(event.target.value) }),
    ReactForResults.createElement('button', { type: 'button', 'data-testid': 'sort', onClick: () => onFilterChange('sort', 'asc') }, 'sort'),
    ReactForResults.createElement('button', { type: 'button', 'data-testid': 'filter-act', onClick: () => onFilterChange('actStatus', 'EXPIRED') }, 'act'),
    ReactForResults.createElement('button', { type: 'button', 'data-testid': 'filter-customer', onClick: () => onFilterChange('customer', 'C001') }, 'customer'),
    ReactForResults.createElement('button', { type: 'button', 'data-testid': 'filter-tax-status', onClick: () => onFilterChange('taxStatus', 'EXPIRED') }, 'tax status'),
    ReactForResults.createElement('button', { type: 'button', 'data-testid': 'clear', onClick: onClearFilters }, 'clear'),
    ReactForResults.createElement('button', { type: 'button', 'data-testid': 'next', onClick: () => onPageChange(null, page + 1) }, 'next'),
    vehicles.map((vehicle) => ReactForResults.createElement('button', {
      type: 'button',
      key: vehicle.ID,
      'data-testid': `vehicle-${vehicle.ID}`,
      onClick: () => onToggleOne(vehicle.ID),
      'aria-pressed': selectedIds.includes(vehicle.ID)
    }, vehicle.VH_CODE)),
    vehicles.map((vehicle) => ReactForResults.createElement('button', {
      type: 'button',
      key: `view-${vehicle.ID}`,
      'data-testid': `view-${vehicle.ID}`,
      onClick: () => onViewVehicle(vehicle)
    }, 'view')),
    vehicles.map((vehicle) => ReactForResults.createElement('button', {
      type: 'button',
      key: `edit-${vehicle.ID}`,
      'data-testid': `edit-${vehicle.ID}`,
      onClick: () => onEditVehicle(vehicle)
    }, 'edit')),
    vehicles.map((vehicle) => ReactForResults.createElement('button', {
      type: 'button',
      key: `document-${vehicle.ID}`,
      'data-testid': `document-${vehicle.ID}`,
      onClick: () => onOpenDocument(vehicle, 'insurance')
    }, 'document')));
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

jest.mock('./VehicleRecordDialog', () => () => null);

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
    global.mockVehicleHistoryPush = jest.fn();
    global.mockVehicleExportColumns = VEHICLE_EXPORT_COLUMNS;
    fetchVehicleFilters.mockResolvedValue({
      customer: [{ value: 'C001', label: 'Example' }],
      gps: [],
      taxStatus: [{ value: 'EXPIRED', label: 'Expired' }]
    });
    fetchVehicles.mockResolvedValue({
      vehicles: [record(1)],
      pagination: {
        total: 1, page: 1, limit: 1000, totalPages: 1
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
    delete global.mockVehicleHistoryPush;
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
      keyword: '', customer: 'ALL', gps: 'ALL', taxStatus: 'ALL', page: 1, limit: 1000
    });
    expect(container.querySelector('[data-testid="vehicle-1"]')).toBeTruthy();
  });

  it('sorts by vehicle number across API pages by default and filters expiry across the same records', async () => {
    const first = Array.from({ length: 25 }, (_, i) => ({ ...record(i + 2), ACT_EXP_DATE: '2099-01-01' }));
    fetchVehicles.mockResolvedValueOnce({
      vehicles: first, pagination: { total: 26, totalPages: 2 }
    }).mockResolvedValueOnce({
      vehicles: [{ ...record(1), ACT_EXP_DATE: '2000-01-01' }], pagination: { total: 26, totalPages: 2 }
    });
    await renderPage();
    // VH-1 arrives on the second API page but leads the default ascending view.
    expect(container.querySelector('[data-testid^="vehicle-"]').textContent).toBe('VH-1');
    act(() => Simulate.click(container.querySelector('[data-testid="filter-act"]')));
    expect(container.querySelectorAll('[data-testid^="vehicle-"]')).toHaveLength(1);
    expect(container.querySelector('[data-testid="vehicle-1"]')).toBeTruthy();
  });

  it('opens the vehicle detail route when View is selected', async () => {
    await renderPage();
    act(() => Simulate.click(container.querySelector('[data-testid="view-1"]')));
    expect(global.mockVehicleHistoryPush).toHaveBeenCalledWith('/app/master-data/vehicles/1');
  });

  it('opens the full-page vehicle editor when Edit is selected', async () => {
    await renderPage();
    act(() => Simulate.click(container.querySelector('[data-testid="edit-1"]')));
    expect(global.mockVehicleHistoryPush).toHaveBeenCalledWith('/app/master-data/vehicles/1/edit');
  });

  it('resets to page one on filter changes and preserves selection only for loaded rows', async () => {
    await renderPage();
    act(() => Simulate.click(container.querySelector('[data-testid="vehicle-1"]')));
    expect(container.querySelector('[data-testid="selected-count"]').textContent).toBe('1');

    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="next"]'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(fetchVehicles).toHaveBeenCalledTimes(1);
    expect(container.querySelector('[data-testid="selected-count"]').textContent).toBe('1');

    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="filter-customer"]'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(fetchVehicles).toHaveBeenLastCalledWith({
      keyword: '', customer: 'C001', gps: 'ALL', taxStatus: 'ALL', page: 1, limit: 1000
    });
    expect(container.querySelector('[data-testid="selected-count"]').textContent).toBe('0');
  });

  it('filters tax status in the browser and counts each expiry dropdown under the other filters', async () => {
    fetchVehicles.mockResolvedValueOnce({
      vehicles: [
        { ...record(1), TAX_EXP_DATE: '2000-01-01', ACT_EXP_DATE: '2000-01-01' },
        { ...record(2), TAX_EXP_DATE: '2099-01-01', ACT_EXP_DATE: '2000-01-01' }
      ],
      pagination: { total: 2, totalPages: 1 }
    });
    await renderPage();
    const counts = () => JSON.parse(container.querySelector('[data-testid="status-counts"]').textContent);
    expect(counts().taxStatus).toEqual({ EXPIRED: 1, VALID: 1 });
    expect(counts().actStatus).toEqual({ EXPIRED: 2 });
    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="filter-tax-status"]'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(fetchVehicles).toHaveBeenCalledTimes(1);
    expect(container.querySelectorAll('[data-testid^="vehicle-"]')).toHaveLength(1);
    // A dropdown ignores its own choice when counting, so both tax options stay visible.
    expect(counts().taxStatus).toEqual({ EXPIRED: 1, VALID: 1 });
    expect(counts().actStatus).toEqual({ EXPIRED: 1 });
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
    parseCsv.mockReturnValueOnce([['เบอร์รถ'], ['VH001']]);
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
      filters: {
        keyword: '', customer: 'ALL', gps: 'ALL', taxStatus: 'ALL'
      },
      csrfToken: 'a'.repeat(64)
    });
    expect(downloadWorkbook).toHaveBeenCalledWith(expect.any(Blob), 'vehicle_information.xlsx');
  });

  it('sorts selected vehicle rows naturally while keeping an unchecked code out of the workbook', async () => {
    await renderPage();
    global.mockVehicleExportColumns = ['VH_TYPE'];
    parseCsv.mockReturnValueOnce([['เบอร์รถ', 'ประเภทรถ'], ['V10', 'Bus'], ['V2', 'Truck']]);
    act(() => Simulate.click(container.querySelector('[data-testid="vehicle-1"]')));
    act(() => Simulate.click(container.querySelector('[data-testid="open-export"]')));
    await act(async () => { Simulate.click(container.querySelector('[data-testid="confirm-export"]')); });
    expect(workbookBlob).toHaveBeenCalledWith([['ประเภทรถ'], ['Truck'], ['Bus']], 'ยานพาหนะ');
  });

  it('reports API failures and can recover using the explicit refresh button', async () => {
    fetchVehicles.mockRejectedValueOnce(new Error('Vehicle API unavailable'));
    await renderPage();
    expect(container.textContent).toContain('Vehicle API unavailable');
    fetchVehicles.mockResolvedValueOnce({
      vehicles: [record(3)],
      pagination: {
        total: 1, page: 1, limit: 1000, totalPages: 1
      }
    });
    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="refresh"]'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(container.querySelector('[data-testid="vehicle-3"]')).toBeTruthy();
  });

  describe('document tabs', () => {
    const allowDocuments = () => {
      global.mockVehicleProfile = {
        actualUser: { role: 'Account', permissions: ['vehicle.read', 'vehicle.document.read'] },
        profileReady: true
      };
    };
    const fakeTab = () => ({ closed: false, close: jest.fn(), location: { href: '' } });

    it('opens the vehicle document in a new tab', async () => {
      allowDocuments();
      const tab = fakeTab();
      jest.spyOn(window, 'open').mockReturnValue(tab);
      fetchVehicleDocument.mockResolvedValue(new Blob(['pdf'], { type: 'application/pdf' }));
      URL.createObjectURL = jest.fn(() => 'blob:vehicle-document');
      await renderPage();
      await act(async () => { Simulate.click(container.querySelector('[data-testid="document-1"]')); });
      expect(window.open).toHaveBeenCalledWith('', '_blank');
      expect(fetchVehicleDocument).toHaveBeenCalledWith(1, 'insurance');
      expect(tab.opener).toBeNull();
      expect(tab.location.href).toBe('blob:vehicle-document');
      act(() => { ReactDOM.unmountComponentAtNode(container); });
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:vehicle-document');
    });

    it('closes the tab and explains when the file cannot be loaded', async () => {
      allowDocuments();
      const tab = fakeTab();
      jest.spyOn(window, 'open').mockReturnValue(tab);
      fetchVehicleDocument.mockRejectedValue({ response: { status: 404 } });
      await renderPage();
      await act(async () => { Simulate.click(container.querySelector('[data-testid="document-1"]')); });
      expect(tab.close).toHaveBeenCalled();
      expect(container.textContent).toContain('ไม่พบไฟล์เอกสารในระบบ');
    });

    it('reports a blocked popup without requesting the file', async () => {
      allowDocuments();
      jest.spyOn(window, 'open').mockReturnValue(null);
      await renderPage();
      await act(async () => { Simulate.click(container.querySelector('[data-testid="document-1"]')); });
      expect(fetchVehicleDocument).not.toHaveBeenCalled();
      expect(container.textContent).toContain('เบราว์เซอร์บล็อกการเปิดแท็บใหม่');
    });

    it('does nothing without vehicle.document.read', async () => {
      jest.spyOn(window, 'open');
      await renderPage();
      await act(async () => { Simulate.click(container.querySelector('[data-testid="document-1"]')); });
      expect(window.open).not.toHaveBeenCalled();
      expect(fetchVehicleDocument).not.toHaveBeenCalled();
    });
  });
});
