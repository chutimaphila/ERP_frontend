/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import VehicleResults from './Results';

// Menu itself is covered in RecordActionMenu.test.js; here it records what the row click offers.
jest.mock('src/components/RecordActionMenu', () => ({
  ...jest.requireActual('src/components/RecordActionMenu'),
  __esModule: true,
  default: (props) => {
    global.mockRecordMenu = props;
    return null;
  }
}));
jest.mock('./FilterBar', () => ({
  keyword, onKeywordChange, onFilterChange, onClear
}) => {
  const ReactForFilter = jest.requireActual('react');
  return ReactForFilter.createElement('div', null,
    ReactForFilter.createElement('input', {
      'data-testid': 'keyword',
      value: keyword,
      onChange: (event) => onKeywordChange(event.target.value)
    }),
    ReactForFilter.createElement('button', {
      type: 'button',
      'data-testid': 'customer-filter',
      onClick: () => onFilterChange('customer', 'C001')
    }),
    ReactForFilter.createElement('button', { type: 'button', 'data-testid': 'clear', onClick: onClear }));
});

jest.mock('@material-ui/lab', () => ({
  Alert: ({ children }) => jest.requireActual('react').createElement('div', null, children)
}));


jest.mock('react-feather', () => ({
  Edit2: () => jest.requireActual('react').createElement('i', { 'data-testid': 'edit-icon' }),
  Eye: () => jest.requireActual('react').createElement('i', { 'data-testid': 'view-icon' })
}));

jest.mock('@material-ui/icons/DescriptionOutlined', () => () => jest.requireActual('react').createElement('i', { 'data-testid': 'document-icon' }));

jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const wrapper = (tag) => ({
    children, justifyContent, alignItems, display, flexGrow, minWidth, px, mb, mt, hover, ...props
  }) => ReactForMaterial.createElement(tag, props, children);
  const Checkbox = ({
    checked, indeterminate, onChange, inputProps
  }) => ReactForMaterial.createElement('input', {
    type: 'checkbox',
    checked: Boolean(checked),
    'data-indeterminate': Boolean(indeterminate),
    onChange: (event) => onChange({ target: { checked: event.target.checked } }),
    ...inputProps
  });
  const IconButton = ({ children, ...props }) => ReactForMaterial.createElement('button', props, children);
  const Hidden = ({ children }) => ReactForMaterial.createElement('div', null, children);
  const TablePagination = ({ count, page, onChangePage }) => ReactForMaterial.createElement(
    'button', { type: 'button', 'data-testid': 'next-page', onClick: () => onChangePage(null, page + 1) }, String(count)
  );
  return {
    Box: wrapper('div'),
    Card: wrapper('section'),
    Checkbox,
    CircularProgress: () => ReactForMaterial.createElement('i', { 'data-testid': 'document-loading' }),
    Hidden,
    IconButton,
    Table: wrapper('table'),
    TableBody: wrapper('tbody'),
    TableCell: wrapper('td'),
    TableHead: wrapper('thead'),
    TablePagination,
    TableRow: wrapper('tr'),
    Tooltip: ({ children }) => children,
    Typography: wrapper('span'),
    makeStyles: () => () => ({
      root: '', tableWrapper: '', table: '', header: '', plate: '', plateNumber: '', province: '', mobileList: '', mobileCard: '', mobileHeader: '', mobileRow: '', mobileLabel: '', mobileValue: '', actions: ''
    })
  };
});

describe('Vehicle Information results', () => {
  let container;
  const vehicle = {
    ID: 4,
    VH_CODE: 'VH-04',
    VH_TYPE: 'Truck',
    VH_REGIS_PLATE: 'AB 123',
    VH_REGIS_PROVINCE: 'Chonburi',
    VH_GPS: null,
    CUSTOMER_SHORT_NAME: null,
    M_CUSTOMER: 'RAW_CUSTOMER_CODE_MUST_NOT_RENDER',
    OWNER_NAME: 'Example Owner',
    DRIVER_NAME: 'Example Driver',
    UDATE: '2026-12-01 10:20:00',
    ACT_EXP_DATE: '2027-03-26',
    INRC_EXP_DATE: '2027-09-25',
    TAX_EXP_DATE: '2027-01-01'
  };
  const props = {
    vehicles: [vehicle],
    selectedIds: [],
    onToggleOne: jest.fn(),
    onToggleCurrentPage: jest.fn(),
    page: 0,
    rowsPerPage: 25,
    total: 1,
    onPageChange: jest.fn(),
    onRowsPerPageChange: jest.fn(),
    filters: { customer: 'ALL', gps: 'ALL' },
    keyword: '',
    customers: [],
    gpsOptions: [],
    selectedCount: 0,
    onKeywordChange: jest.fn(),
    onFilterChange: jest.fn(),
    onClearFilters: jest.fn(),
    isLoading: false,
    actualUser: { role: 'Safety', permissions: ['vehicle.read'] },
    onViewVehicle: jest.fn(),
    onEditVehicle: jest.fn(),
    profileReady: true
  };

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    if (container) container.remove();
    container = null;
    jest.clearAllMocks();
  });

  it('renders API fields in approved column order and never uses customer code as a display fallback', () => {
    container = document.createElement('div');
    act(() => { ReactDOM.render(<VehicleResults {...props} />, container); });
    const headers = Array.from(container.querySelectorAll('thead tr:first-child td')).map((cell) => cell.textContent.trim());
    expect(headers).toHaveLength(9);
    expect(headers.slice(1, 5)).toEqual([
      'เบอร์รถ /บริษัทที่วิ่งงาน', 'ชื่อ พขร.', 'ทะเบียนรถ / GPS', 'เจ้าของ / ประเภทรถ'
    ]);
    expect(headers).toContain('วันหมดอายุป้ายทะเบียนภาษี');
    expect(headers.slice(-2)).toEqual(['วันหมดอายุประกัน', 'อัปเดตล่าสุด']);
    expect(headers).not.toContain('แก้ไข / รายละเอียด');
    expect(container.textContent).toContain('VH-04');
    expect(container.textContent).toContain('AB 123');
    expect(container.textContent).toContain('Chonburi');
    expect(container.textContent).toContain('01/01/2027');
    expect(container.textContent).toContain('26/03/2027');
    expect(container.textContent).toContain('25/09/2027');
    const cells = container.querySelectorAll('tbody tr:first-child td');
    expect(cells[1].textContent).toContain('VH-04');
    expect(cells[2].textContent).toContain('Example Driver');
    expect(cells[3].textContent).toContain('GPS: -');
    expect(cells[4].textContent).toContain('Example Owner');
    expect(cells[8].textContent).toContain('01/12/2026');
    expect(cells[8].textContent).toContain('10:20:00');
    expect(container.textContent).not.toContain('Read API');
    expect(container.textContent).not.toContain('RAW_CUSTOMER_CODE_MUST_NOT_RENDER');
    expect(container.querySelector('tbody tr').textContent).toContain('-');
  });

  it('selects only loaded records on the current page', () => {
    container = document.createElement('div');
    const onToggleCurrentPage = jest.fn();
    act(() => {
      ReactDOM.render(
        <VehicleResults {...props} onToggleCurrentPage={onToggleCurrentPage} />,
        container
      );
    });
    const selectAll = container.querySelector('input[aria-label="Select vehicles on this page"]');
    act(() => Simulate.change(selectAll, { target: { checked: true } }));
    expect(onToggleCurrentPage).toHaveBeenCalledWith([4], true);
  });

  it('shows Edit only with the effective Backend update permission', () => {
    const roles = ['Account', 'Operation', 'Marketing', 'Maintenance', 'Admin', 'AdminHR', 'Managing Director', 'Safety', 'AdminIT', 'UnlistedRole'];
    roles.forEach((role) => {
      container = document.createElement('div');
      const permissions = ['Admin', 'AdminHR'].includes(role)
        ? ['vehicle.read', 'vehicle.update'] : ['vehicle.read'];
      act(() => {
        ReactDOM.render(
          <VehicleResults {...props} actualUser={{ role, permissions }} />,
          container
        );
      });
      const view = container.querySelector('[aria-label="View vehicle details"]');
      expect(view).toBeTruthy();
      act(() => Simulate.click(view));
      expect(props.onViewVehicle).toHaveBeenCalledWith(vehicle);
      const edit = container.querySelector('[aria-label="Edit vehicle"]');
      expect(Boolean(edit)).toBe(['Admin', 'AdminHR'].includes(role));
      if (edit) {
        act(() => Simulate.click(edit));
        expect(props.onEditVehicle).toHaveBeenCalledWith(vehicle);
      }
      ReactDOM.unmountComponentAtNode(container);
      container.remove();
      container = null;
    });
  });
  it('shows the four document columns only with vehicle.document.read', () => {
    container = document.createElement('div');
    act(() => { ReactDOM.render(<VehicleResults {...props} />, container); });
    expect(container.textContent).not.toContain('เอกสารประกันภัย');
    expect(container.querySelectorAll('[aria-label^="ดูเอกสาร"]')).toHaveLength(0);
    ReactDOM.unmountComponentAtNode(container);

    const onOpenDocument = jest.fn();
    const withDocuments = {
      ...vehicle,
      DOCUMENTS: {
        registration: true, insurance: false, act: true, tax: true
      }
    };
    act(() => {
      ReactDOM.render(
        <VehicleResults
          {...props}
          vehicles={[withDocuments]}
          actualUser={{ role: 'Account', permissions: ['vehicle.read', 'vehicle.document.read'] }}
          onOpenDocument={onOpenDocument}
        />,
        container
      );
    });
    const headers = Array.from(container.querySelectorAll('thead tr:first-child td')).map((cell) => cell.textContent.trim());
    expect(headers).toHaveLength(13);
    // Columns keep a readable width; the wrapper scrolls sideways instead.
    expect(container.querySelector('table').style.minWidth).toBe('1840px');
    expect(headers.slice(8)).toEqual([
      'เอกสารทะเบียนรถ', 'เอกสารประกันภัย', 'เอกสารพ.ร.บ.', 'เอกสารภาษี',
      'อัปเดตล่าสุด'
    ]);
    // Table cells and mobile card rows each render one button per document.
    expect(container.querySelectorAll('[aria-label="ดูเอกสารทะเบียนรถ VH-04"]')).toHaveLength(2);
    const missing = container.querySelector('[aria-label="ไม่มีเอกสารประกันภัยในระบบ VH-04"]');
    expect(missing.disabled).toBe(true);
    act(() => Simulate.click(container.querySelector('[aria-label="ดูเอกสารภาษี VH-04"]')));
    expect(onOpenDocument).toHaveBeenCalledWith(withDocuments, 'tax');
  });

  it('shows a spinner on the loading document and blocks other document clicks', () => {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(
        <VehicleResults
          {...props}
          vehicles={[{ ...vehicle, DOCUMENTS: { registration: true, act: true } }]}
          actualUser={{ role: 'Account', permissions: ['vehicle.read', 'vehicle.document.read'] }}
          documentLoading="4:registration"
        />,
        container
      );
    });
    expect(container.querySelectorAll('[data-testid="document-loading"]')).toHaveLength(2);
    expect(container.querySelector('[aria-label="ดูเอกสาร พ.ร.บ. VH-04"]').disabled).toBe(true);
  });

  it('offers edit and delete in the row menu only with the matching permission', () => {
    container = document.createElement('div');
    const onDeleteVehicle = jest.fn();
    const render = (permissions) => act(() => {
      ReactDOM.render(
        <VehicleResults
          {...props}
          actualUser={{ permissions }}
          onDeleteVehicle={onDeleteVehicle}
        />,
        container
      );
    });
    render(['vehicle.read', 'vehicle.update', 'vehicle.delete']);
    const row = container.querySelector('tbody tr');
    const checkbox = row.querySelector('input[type="checkbox"]');
    act(() => Simulate.click(checkbox, { clientX: 1, clientY: 1 }));
    expect(global.mockRecordMenu.position).toBeFalsy();
    act(() => Simulate.click(row.querySelectorAll('td')[1], { clientX: 30, clientY: 50 }));
    expect(global.mockRecordMenu.position).toEqual({ top: 50, left: 30 });
    global.mockRecordMenu.onDelete();
    expect(onDeleteVehicle).toHaveBeenCalledWith(vehicle);
    render(['vehicle.read']);
    expect(global.mockRecordMenu.onEdit).toBeUndefined();
    expect(global.mockRecordMenu.onDelete).toBeUndefined();
  });

  it('does not show role actions until the actual profile is ready', () => {
    container = document.createElement('div');
    act(() => { ReactDOM.render(<VehicleResults {...props} actualUser={{ role: 'Admin', permissions: ['vehicle.read', 'vehicle.update'] }} profileReady={false} />, container); });
    expect(container.querySelector('[aria-label="View vehicle details"]')).toBeNull();
    expect(container.querySelector('[aria-label="Edit vehicle"]')).toBeNull();
  });
});
