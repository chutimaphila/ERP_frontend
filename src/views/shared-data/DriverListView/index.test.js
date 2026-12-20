/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import { MemoryRouter } from 'react-router-dom';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import {
  fetchDrivers as fetchDriversApi,
  getDriverEmployeeDocument
} from 'src/services/driverService';
import { exportDriversToExcel } from 'src/utils/exportDriverExcel';
import DriverListView from './index';

let mockPermissions = ['driver.read', 'driver.export'];
let mockProfileReady = true;
let mockProfileRevision = 0;
const mockRefreshPermissions = jest.fn();
const mockGetCurrentProfile = () => ({ permissions: mockPermissions });
const mockGetProfileRevision = () => mockProfileRevision;

jest.mock('notistack', () => ({
  useSnackbar: () => ({
    enqueueSnackbar: (...args) => (global.mockEnqueueSnackbar || (() => {}))(...args)
  })
}));
jest.mock('src/services/driverService', () => ({
  fetchDrivers: jest.fn(),
  getDriverByCode: jest.fn(),
  getDriverEmployeeDocument: jest.fn(),
  getDriverHealthCheckDocument: jest.fn(),
  getDriverProfileImage: jest.fn()
}));
jest.mock('src/auth/useDriverPermissionFreshness', () => () => ({
  user: mockProfileReady ? { permissions: mockPermissions } : null,
  profileReady: mockProfileReady,
  refreshPermissions: (...args) => mockRefreshPermissions(...args),
  getProfileRevision: mockGetProfileRevision,
  getCurrentProfile: mockGetCurrentProfile
}));
jest.mock('src/hooks/useIsMountedRef', () => {
  const ReactForHook = jest.requireActual('react');
  return () => ReactForHook.useRef(true);
});
jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  const PropTypesForPage = jest.requireActual('prop-types');
  const PageMock = ({ children }) => ReactForPage.createElement('div', null, children);
  PageMock.propTypes = { children: PropTypesForPage.node };
  return PageMock;
});
jest.mock('src/utils/exportDriverExcel', () => ({
  exportDriversToExcel: jest.fn()
}));
jest.mock('../../../components/ExportReportModal', () => {
  const ReactForModal = jest.requireActual('react');
  const actual = jest.requireActual('../../../components/ExportReportModal');
  return {
    __esModule: true,
    default: ({ open, onConfirmExport }) => (open
      ? ReactForModal.createElement('button', {
        type: 'button',
        'data-testid': 'confirm-export',
        onClick: () => onConfirmExport({ scope: 'ALL', columns: ['IDENNO', 'FULL_NAME'] })
          .catch(() => {})
      }, 'confirm export')
      : null),
    DRIVER_EXPORT_COLUMNS: actual.DRIVER_EXPORT_COLUMNS,
    DRIVER_EXPORT_PROFILE_COLUMNS: actual.DRIVER_EXPORT_PROFILE_COLUMNS
  };
});
jest.mock('./Header', () => {
  const ReactForHeader = jest.requireActual('react');
  const PropTypesForHeader = jest.requireActual('prop-types');
  const HeaderMock = ({
    onRefresh,
    onOpenExport,
    isSyncing,
    showExport = true
  }) => ReactForHeader.createElement(
    ReactForHeader.Fragment,
    null,
    ReactForHeader.createElement(
      'button',
      {
        type: 'button', onClick: onRefresh, disabled: isSyncing, 'data-testid': 'refresh'
      },
      isSyncing ? 'syncing' : 'refresh'
    ),
    showExport && ReactForHeader.createElement('button', {
      'data-testid': 'export', onClick: onOpenExport
    }, 'export')
  );
  HeaderMock.propTypes = {
    onRefresh: PropTypesForHeader.func.isRequired,
    onOpenExport: PropTypesForHeader.func,
    isSyncing: PropTypesForHeader.bool,
    showExport: PropTypesForHeader.bool
  };
  return HeaderMock;
});
jest.mock('./Results', () => {
  const ReactForResults = jest.requireActual('react');
  const PropTypesForResults = jest.requireActual('prop-types');
  const ResultsMock = ({
    drivers, filteredDrivers, filters, selectedIds, onChangeFilter, onSelectOne, onOpenDocument,
    sortKey, sortDirection, onSort, onResetFilters
  }) => ReactForResults.createElement(
    'section',
    null,
    ReactForResults.createElement('span', { 'data-testid': 'drivers' },
      drivers.map((driver) => driver.EMPLOYEE_CODE).join(',')),
    ReactForResults.createElement('span', { 'data-testid': 'query' }, filters.query),
    ReactForResults.createElement('span', { 'data-testid': 'sort-key' }, String(sortKey)),
    ReactForResults.createElement('span', { 'data-testid': 'sort-direction' }, String(sortDirection)),
    ReactForResults.createElement('span', { 'data-testid': 'filtered' },
      (filteredDrivers || []).map((driver) => driver.EMPLOYEE_CODE).join(',')),
    ReactForResults.createElement('button', {
      type: 'button', 'data-testid': 'toggle-sort', onClick: () => onSort('vehicle')
    }, 'toggle-sort'),
    ReactForResults.createElement('button', {
      type: 'button', 'data-testid': 'sort-employee', onClick: () => onSort('employee')
    }, 'sort-employee'),
    ReactForResults.createElement('button', {
      type: 'button', 'data-testid': 'reset', onClick: onResetFilters
    }, 'reset'),
    ReactForResults.createElement('span', { 'data-testid': 'selected' }, selectedIds.join(',')),
    ReactForResults.createElement('button', {
      type: 'button',
      'data-testid': 'set-filter',
      onClick: () => onChangeFilter('query', 'VH001')
    }, 'set-filter'),
    ReactForResults.createElement('button', {
      type: 'button',
      'data-testid': 'filter-health-none',
      onClick: () => onChangeFilter('healthDocument', 'NONE')
    }, 'filter-health-none'),
    ReactForResults.createElement('button', {
      type: 'button',
      'data-testid': 'filter-idcard-expired',
      onClick: () => onChangeFilter('idCardStatus', 'EXPIRED')
    }, 'filter-idcard-expired'),
    drivers[0] && ReactForResults.createElement('button', {
      type: 'button',
      'data-testid': 'select-first',
      onClick: () => onSelectOne(drivers[0].EMPLOYEE_CODE)
    }, 'select-first'),
    drivers[0] && ReactForResults.createElement('button', {
      type: 'button',
      'data-testid': 'open-idcard',
      onClick: () => onOpenDocument(drivers[0], 'idcard')
    }, 'open-idcard')
  );
  ResultsMock.propTypes = {
    drivers: PropTypesForResults.array.isRequired,
    filters: PropTypesForResults.object.isRequired,
    selectedIds: PropTypesForResults.array.isRequired,
    onChangeFilter: PropTypesForResults.func.isRequired,
    onSelectOne: PropTypesForResults.func.isRequired,
    onOpenDocument: PropTypesForResults.func,
    filteredDrivers: PropTypesForResults.array,
    sortKey: PropTypesForResults.string,
    sortDirection: PropTypesForResults.string,
    onSort: PropTypesForResults.func,
    onResetFilters: PropTypesForResults.func
  };
  return ResultsMock;
});
jest.mock('../DriverDetailView/DriverHistoryDocumentDialog', () => () => null);
jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  return {
    Box: ({ children }) => ReactForMaterial.createElement('div', null, children),
    Container: ({ children }) => ReactForMaterial.createElement('div', null, children),
    Typography: ({ children }) => ReactForMaterial.createElement('span', null, children),
    makeStyles: () => () => ({ alertBox: '' })
  };
});
jest.mock('@material-ui/lab', () => {
  const ReactForLab = jest.requireActual('react');
  const PropTypesForLab = jest.requireActual('prop-types');
  const AlertMock = ({ children, severity }) => ReactForLab.createElement(
    'div',
    { role: 'alert', 'data-severity': severity },
    children
  );
  AlertMock.propTypes = {
    children: PropTypesForLab.node,
    severity: PropTypesForLab.string
  };
  return { Alert: AlertMock };
});

describe('Driver Registry refresh behavior', () => {
  let container;
  const driver = (code, plate = '70-1234') => ({
    CODE: code,
    EMPLOYEE_CODE: code,
    FULL_NAME: 'Synthetic Driver',
    DRIVER_LC_EXP: '2099-12-31',
    M_CUSTOMER: 'C001',
    vehicles: [{ VH_CODE: 'VH001', VH_REGIS_PLATE: plate }]
  });

  beforeEach(() => {
    mockPermissions = ['driver.read', 'driver.export'];
    mockProfileReady = true;
    mockProfileRevision = 0;
    mockRefreshPermissions.mockReset();
    mockRefreshPermissions.mockImplementation(async () => {
      mockProfileRevision += 1;
      return mockProfileReady ? { permissions: mockPermissions } : null;
    });
    container = document.createElement('div');
    fetchDriversApi.mockReset();
    exportDriversToExcel.mockReset();
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
  });

  async function renderWithInitialDriver() {
    fetchDriversApi.mockResolvedValueOnce({
      drivers: [driver('000123')],
      pagination: { total: 1 }
    });
    await act(async () => {
      ReactDOM.render(<MemoryRouter><DriverListView /></MemoryRouter>, container);
      await Promise.resolve();
    });
  }

  it('re-fetches data, keeps the active query and reconciles selected employees', async () => {
    await renderWithInitialDriver();
    await act(async () => Simulate.click(container.querySelector('[data-testid="set-filter"]')));
    await act(async () => Simulate.click(container.querySelector('[data-testid="select-first"]')));
    expect(container.querySelector('[data-testid="selected"]').textContent).toBe('000123');

    fetchDriversApi.mockResolvedValueOnce({
      drivers: [driver('000123', '80-5678')],
      pagination: { total: 1 }
    });
    const refresh = container.querySelector('[data-testid="refresh"]');
    await act(async () => {
      Simulate.click(refresh);
      await new Promise((resolve) => setTimeout(resolve, 3050));
    });

    expect(fetchDriversApi).toHaveBeenCalledTimes(2);
    expect(fetchDriversApi).toHaveBeenLastCalledWith({
      keyword: '', page: 1, limit: 1000, includeDocumentReferences: true, registry: 'driver'
    });
    expect(container.querySelector('[data-testid="drivers"]').textContent).toBe('000123');
    expect(container.querySelector('[data-testid="query"]').textContent).toBe('VH001');
    expect(container.querySelector('[data-testid="selected"]').textContent).toBe('000123');
  });

  it('preserves loaded data and selection when refresh fails', async () => {
    await renderWithInitialDriver();
    await act(async () => Simulate.click(container.querySelector('[data-testid="select-first"]')));
    fetchDriversApi.mockRejectedValueOnce(new Error('synthetic refresh failure'));

    await act(async () => Simulate.click(container.querySelector('[data-testid="refresh"]')));

    expect(container.querySelector('[data-testid="drivers"]').textContent).toBe('000123');
    expect(container.querySelector('[data-testid="selected"]').textContent).toBe('000123');
    expect(container.querySelector('[role="alert"]').textContent).toContain('synthetic refresh failure');
  });

  it('removes selected employees that no longer exist after a successful refresh', async () => {
    await renderWithInitialDriver();
    await act(async () => Simulate.click(container.querySelector('[data-testid="select-first"]')));
    fetchDriversApi.mockResolvedValueOnce({
      drivers: [driver('000456')],
      pagination: { total: 1 }
    });

    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="refresh"]'));
      await new Promise((resolve) => setTimeout(resolve, 3050));
    });

    expect(container.querySelector('[data-testid="drivers"]').textContent).toBe('000456');
    expect(container.querySelector('[data-testid="selected"]').textContent).toBe('');
  });

  describe('document tabs', () => {
    let tab;
    const originalOpen = window.open;
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;

    beforeEach(async () => {
      mockPermissions = ['driver.read', 'driver.sensitive.read'];
      tab = {
        opener: 'parent', closed: false, location: { href: '' }, close: jest.fn()
      };
      window.open = jest.fn(() => tab);
      URL.createObjectURL = jest.fn(() => 'blob:synthetic');
      URL.revokeObjectURL = jest.fn();
      getDriverEmployeeDocument.mockReset();
      getDriverEmployeeDocument.mockResolvedValue(new Blob(['x'], { type: 'application/pdf' }));
      fetchDriversApi.mockResolvedValueOnce({
        drivers: [{ ...driver('000123'), IDCARD_NAME: 'synthetic-id.pdf' }],
        pagination: { total: 1 }
      });
      await act(async () => {
        ReactDOM.render(<MemoryRouter><DriverListView /></MemoryRouter>, container);
        await Promise.resolve();
      });
    });

    afterEach(() => {
      ReactDOM.unmountComponentAtNode(container);
      window.open = originalOpen;
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    });

    const clickOpen = () => act(async () => {
      Simulate.click(container.querySelector('[data-testid="open-idcard"]'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });

    it('opens the document in a new tab after a fresh sensitive check', async () => {
      expect(fetchDriversApi).toHaveBeenCalledWith({
        keyword: '', page: 1, limit: 1000, includeDocumentReferences: true, registry: 'driver'
      });
      await clickOpen();
      expect(window.open).toHaveBeenCalledWith('', '_blank');
      expect(tab.opener).toBeNull();
      expect(getDriverEmployeeDocument).toHaveBeenCalledWith('synthetic-id.pdf', 'idcard', 'driver');
      expect(tab.location.href).toBe('blob:synthetic');
      expect(tab.close).not.toHaveBeenCalled();

      ReactDOM.unmountComponentAtNode(container);
      expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:synthetic');
    });

    it('closes the tab without loading when sensitive access was revoked', async () => {
      mockRefreshPermissions.mockImplementationOnce(async () => ({ permissions: ['driver.read'] }));
      await clickOpen();
      expect(getDriverEmployeeDocument).not.toHaveBeenCalled();
      expect(tab.close).toHaveBeenCalled();
      expect(tab.location.href).toBe('');
      expect(container.textContent).toContain('ไม่มีสิทธิ์เข้าถึงเอกสารนี้');
    });

    it('closes the tab and shows an error when the document request fails', async () => {
      getDriverEmployeeDocument.mockRejectedValueOnce({ status: 404 });
      await clickOpen();
      expect(tab.close).toHaveBeenCalled();
      expect(container.textContent).toContain('ไม่พบหรือไม่สามารถเรียกเอกสารได้');
    });

    it('explains when the browser blocks the new tab', async () => {
      window.open = jest.fn(() => null);
      await clickOpen();
      expect(getDriverEmployeeDocument).not.toHaveBeenCalled();
      expect(container.textContent).toContain('เบราว์เซอร์บล็อกการเปิดแท็บใหม่');
    });
  });

  it('sorts by vehicle number ascending by default and resets back to it', async () => {
    fetchDriversApi.mockResolvedValueOnce({
      drivers: [driver('000002', '70-2'), driver('000001', '70-1')].map((item, index) => ({
        ...item, vehicles: [{ VH_CODE: index === 0 ? 'VH010' : 'VH002', VH_REGIS_PLATE: 'x' }]
      })),
      pagination: { total: 2 }
    });
    await act(async () => {
      ReactDOM.render(<MemoryRouter><DriverListView /></MemoryRouter>, container);
      await Promise.resolve();
    });
    const filtered = () => container.querySelector('[data-testid="filtered"]').textContent;
    expect(container.querySelector('[data-testid="sort-direction"]').textContent).toBe('asc');
    expect(filtered()).toBe('000001,000002');

    act(() => Simulate.click(container.querySelector('[data-testid="toggle-sort"]')));
    expect(filtered()).toBe('000002,000001');

    act(() => Simulate.click(container.querySelector('[data-testid="sort-employee"]')));
    expect(container.querySelector('[data-testid="sort-key"]').textContent).toBe('employee');
    expect(filtered()).toBe('000001,000002');
    act(() => Simulate.click(container.querySelector('[data-testid="sort-employee"]')));
    expect(filtered()).toBe('000002,000001');

    act(() => Simulate.click(container.querySelector('[data-testid="reset"]')));
    expect(container.querySelector('[data-testid="sort-key"]').textContent).toBe('vehicle');
    expect(container.querySelector('[data-testid="sort-direction"]').textContent).toBe('asc');
    expect(filtered()).toBe('000001,000002');
  });

  it('defaults to employee code order for driver.sensitive.read holders', async () => {
    mockPermissions = ['driver.read', 'driver.sensitive.read'];
    fetchDriversApi.mockResolvedValueOnce({
      drivers: [driver('000002', '70-2'), driver('000001', '70-1')].map((item, index) => ({
        ...item, vehicles: [{ VH_CODE: index === 0 ? 'VH001' : 'VH009', VH_REGIS_PLATE: 'x' }]
      })),
      pagination: { total: 2 }
    });
    await act(async () => {
      ReactDOM.render(<MemoryRouter><DriverListView /></MemoryRouter>, container);
      await Promise.resolve();
    });
    expect(container.querySelector('[data-testid="sort-key"]').textContent).toBe('employee');
    expect(container.querySelector('[data-testid="filtered"]').textContent).toBe('000001,000002');
    act(() => Simulate.click(container.querySelector('[data-testid="toggle-sort"]')));
    expect(container.querySelector('[data-testid="sort-key"]').textContent).toBe('vehicle');
    expect(container.querySelector('[data-testid="filtered"]').textContent).toBe('000002,000001');
  });

  describe('ID card and document filters', () => {
    const load = async (permissions) => {
      mockPermissions = permissions;
      fetchDriversApi.mockResolvedValueOnce({
        drivers: [
          { ...driver('000001'), HEALTHCHECKUP_NAME: 'health.pdf', IDCARD_EXP: '2000-01-01' },
          { ...driver('000002'), HEALTHCHECKUP_NAME: '', IDCARD_EXP: '2099-12-31' }
        ],
        pagination: { total: 2 }
      });
      await act(async () => {
        ReactDOM.render(<MemoryRouter><DriverListView /></MemoryRouter>, container);
        await Promise.resolve();
      });
    };
    const filtered = () => container.querySelector('[data-testid="filtered"]').textContent;
    const click = (id) => act(() => Simulate.click(container.querySelector(`[data-testid="${id}"]`)));

    it('filters by missing health document and expired ID card', async () => {
      await load(['driver.read', 'driver.sensitive.read']);
      click('filter-health-none');
      expect(filtered()).toBe('000002');
      click('reset');
      click('filter-idcard-expired');
      expect(filtered()).toBe('000001');
    });

    it('ignores those filters without driver.sensitive.read', async () => {
      await load(['driver.read']);
      click('filter-health-none');
      expect(filtered()).toBe('000001,000002');
    });
  });

  it('does not expose export controls without driver.export permission', async () => {
    mockPermissions = [];
    await renderWithInitialDriver();
    expect(container.querySelector('[data-testid="export"]')).toBeNull();
  });

  it('refreshes permissions before opening export and aborts if sensitive access is revoked during detail loading', async () => {
    mockPermissions = ['driver.read', 'driver.export', 'driver.sensitive.read'];
    await renderWithInitialDriver();
    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="export"]'));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(container.querySelector('[data-testid="confirm-export"]')).toBeTruthy();

    let resolveExportDetails;
    fetchDriversApi.mockReturnValueOnce(new Promise((resolve) => {
      resolveExportDetails = resolve;
    }));
    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="confirm-export"]'));
      await Promise.resolve();
    });
    expect(fetchDriversApi).toHaveBeenCalledWith({
      keyword: '', page: 1, limit: 1000, includeExportDetails: true, registry: 'driver'
    });

    mockPermissions = ['driver.read', 'driver.export'];
    await act(async () => {
      resolveExportDetails({
        drivers: [{
          EMPLOYEE_CODE: '000123',
          IDENNO: 'SYNTHETIC_SENSITIVE_SENTINEL'
        }]
      });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    expect(exportDriversToExcel).not.toHaveBeenCalled();
  });

  it('does not generate an export if driver.export is revoked during detail loading', async () => {
    mockPermissions = ['driver.read', 'driver.export', 'driver.sensitive.read'];
    await renderWithInitialDriver();
    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="export"]'));
      await Promise.resolve();
    });
    let resolveExportDetails;
    fetchDriversApi.mockReturnValueOnce(new Promise((resolve) => { resolveExportDetails = resolve; }));
    await act(async () => {
      Simulate.click(container.querySelector('[data-testid="confirm-export"]'));
      await Promise.resolve();
    });
    mockPermissions = ['driver.read', 'driver.sensitive.read'];
    await act(async () => {
      resolveExportDetails({ drivers: [{ EMPLOYEE_CODE: '000123', FULL_NAME: 'Synthetic Driver' }] });
      await Promise.resolve();
    });
    expect(exportDriversToExcel).not.toHaveBeenCalled();
  });
});
