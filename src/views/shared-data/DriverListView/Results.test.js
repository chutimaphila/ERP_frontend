/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import Results from './Results';

jest.mock('react-router-dom', () => {
  const PropTypesForRouter = jest.requireActual('prop-types');
  const RouterLink = ({ children, to, ...props }) => (
    <a href={to} {...props}>{children}</a>
  );
  RouterLink.propTypes = {
    children: PropTypesForRouter.node,
    to: PropTypesForRouter.string.isRequired
  };
  return { Link: RouterLink };
});
jest.mock('./FilterBar', () => () => null);
jest.mock('src/services/driverService', () => ({
  buildFullName: (driver) => driver.FULL_NAME
}));
jest.mock('src/utils/expiryDate', () => ({
  evaluateLicense: () => ({ code: 'VALID' }),
  ExpiryBadge: () => 'Valid'
}));
jest.mock('react-feather', () => ({ Download: () => null, Eye: () => null }));
jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const element = (tag, attributes = {}) => ({
    children,
    className
  }) => ReactForMaterial.createElement(tag, { ...attributes, className }, children);
  const Checkbox = ({ checked, onChange, inputProps }) => ReactForMaterial.createElement(
    'input',
    {
      type: 'checkbox',
      checked,
      onChange: (event) => onChange({ target: { checked: event.target.checked } }),
      ...inputProps
    }
  );
  const IconButton = ({ children, component, ...props }) => ReactForMaterial.createElement(
    component || 'button',
    props,
    children
  );
  return {
    Box: element('div'),
    Card: element('section'),
    Checkbox,
    CircularProgress: () => null,
    Divider: () => ReactForMaterial.createElement('hr'),
    Hidden: ({ children }) => ReactForMaterial.createElement('div', null, children),
    IconButton,
    Table: element('table'),
    TableBody: element('tbody'),
    TableCell: ({ children, colSpan, align }) => ReactForMaterial.createElement(
      'td',
      { colSpan, align },
      children
    ),
    TableHead: element('thead'),
    TablePagination: () => null,
    TableRow: element('tr'),
    Tooltip: ({ children }) => children,
    Typography: element('span'),
    makeStyles: () => () => ({
      root: 'root',
      mobileDriverCard: 'mobile-driver-card',
      mobileDriverHeader: 'mobile-driver-header',
      mobileDetailLabel: 'mobile-detail-label',
      mobileDetailValue: 'mobile-detail-value',
      mobileDetailRow: 'mobile-detail-row',
      mobileList: 'mobile-list',
      tableWrapper: 'desktop-table',
      vehicleItem: 'vehicle-item',
      vehicleCode: 'vehicle-code',
      vehicleCodeColumn: 'vehicle-code-column',
      registrationPlateColumn: 'registration-plate-column',
      registrationPlate: 'registration-plate',
      registrationPlateText: 'registration-plate-text',
      registrationProvince: 'registration-province',
      mobileVehicleList: 'mobile-vehicle-list',
      mobileVehicleItem: 'mobile-vehicle-item',
      mobileVehicleCode: 'mobile-vehicle-code'
    })
  };
});

describe('Driver Registry responsive results', () => {
  let container;
  const driver = {
    CODE: 'driver-route-code',
    EMPLOYEE_CODE: '000123',
    FULL_NAME: 'Synthetic Driver',
    POSIT: 'Driver',
    DRIVER_LC_NO: '00004567',
    DRIVER_LC_TYPE: 'Type 2',
    DRIVER_LC_EXP: '2099-12-31',
    HEALTHCHECKUP_DATE: '2026-11-20',
    M_CUSTOMER: 'C001',
    CUSTOMER_SHORT_NAME: 'EXAMPLE',
    UDATE: '2026-11-21',
    vehicles: [
      { VH_CODE: 'VH001', VH_REGIS_PLATE: '70-1234', VH_REGIS_PROVINCE: 'Chonburi' },
      { VH_CODE: 'VH002', VH_REGIS_PLATE: '80-5678', VH_REGIS_PROVINCE: 'Rayong' }
    ]
  };
  const props = {
    className: '',
    drivers: [driver],
    filteredDrivers: [driver],
    factories: [],
    filters: {
      query: '', factory: 'ALL', posit: 'ALL', licenseStatus: 'ALL'
    },
    onChangeFilter: jest.fn(),
    onResetFilters: jest.fn(),
    selectedIds: [],
    onSelectOne: jest.fn(),
    onSelectAll: jest.fn()
  };

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    jest.clearAllMocks();
    jest.restoreAllMocks();
  });

  it('renders mobile driver cards with registration, customer and detail navigation', () => {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(<Results {...props} />, container);
    });

    const mobileCard = container.querySelector('.mobile-driver-card');
    expect(mobileCard.textContent).toContain('70-1234 Chonburi');
    expect(mobileCard.textContent).toContain('80-5678 Rayong');
    expect(mobileCard.textContent).toContain('VH001');
    expect(mobileCard.textContent).toContain('VH002');
    expect(mobileCard.textContent).toContain('EXAMPLE');
    expect(mobileCard.textContent).toContain('000123');
    expect(mobileCard.querySelector('a').getAttribute('href'))
      .toBe('/app/master-data/drivers/driver-route-code');
  });

  it(
    'adds the vehicle code column after the driver name and renders plates in vehicle order',
    () => {
      container = document.createElement('div');
      act(() => {
        ReactDOM.render(<Results {...props} />, container);
      });

      const headers = Array.from(container.querySelectorAll('thead tr td'))
        .map((cell) => cell.textContent.trim());
      expect(headers.indexOf('เบอร์รถ')).toBe(headers.indexOf('รหัส / ชื่อพขร.') + 1);

      const cells = container.querySelector('tbody tr').querySelectorAll('td');
      expect(Array.from(cells[2].querySelectorAll('.vehicle-item'))
        .map((item) => item.textContent.trim())).toEqual(['VH001', 'VH002']);
      expect(Array.from(cells[3].querySelectorAll('.registration-plate-text'))
        .map((item) => item.textContent.trim())).toEqual(['70-1234', '80-5678']);
      expect(Array.from(cells[3].querySelectorAll('.registration-province'))
        .map((item) => item.textContent.trim())).toEqual(['Chonburi', 'Rayong']);
    }
  );

  it('keeps duplicate or missing vehicle codes aligned without using them as React keys', () => {
    const duplicateCodeDriver = {
      ...driver,
      vehicles: [
        { VH_CODE: 'VH001', VH_REGIS_PLATE: '70-1234', VH_REGIS_PROVINCE: 'Chonburi' },
        { VH_CODE: 'VH001', VH_REGIS_PLATE: '80-5678', VH_REGIS_PROVINCE: 'Rayong' },
        { VH_CODE: null, VH_REGIS_PLATE: '90-1111', VH_REGIS_PROVINCE: null }
      ]
    };
    const consoleError = jest.spyOn(console, 'error').mockImplementation(() => {});
    container = document.createElement('div');
    const duplicateCodeProps = {
      ...props,
      drivers: [duplicateCodeDriver],
      filteredDrivers: [duplicateCodeDriver]
    };
    act(() => {
      ReactDOM.render(<Results {...duplicateCodeProps} />, container);
    });

    const cells = container.querySelector('tbody tr').querySelectorAll('td');
    expect(Array.from(cells[2].querySelectorAll('.vehicle-item'))
      .map((item) => item.textContent.trim())).toEqual(['VH001', 'VH001', '-']);
    expect(Array.from(cells[3].querySelectorAll('.registration-plate-text'))
      .map((item) => item.textContent.trim())).toEqual(['70-1234', '80-5678', '90-1111']);
    expect(cells[3].querySelectorAll('.registration-province')).toHaveLength(2);
    expect(consoleError.mock.calls.flat().join(' ')).not.toMatch(/same key/i);
    consoleError.mockRestore();
  });

  it('shows missing markers without drawing a plate when the driver has no vehicles', () => {
    const driverWithoutVehicles = { ...driver, vehicles: [] };
    container = document.createElement('div');
    const noVehicleProps = {
      ...props,
      drivers: [driverWithoutVehicles],
      filteredDrivers: [driverWithoutVehicles]
    };
    act(() => {
      ReactDOM.render(<Results {...noVehicleProps} />, container);
    });

    const cells = container.querySelector('tbody tr').querySelectorAll('td');
    expect(cells[2].textContent).toBe('-');
    expect(cells[3].textContent).toBe('-');
    expect(container.querySelector('.mobile-driver-card .registration-plate')).toBeNull();
  });

  it('updates the desktop empty-state column span for the added column', () => {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(<Results {...props} drivers={[]} filteredDrivers={[]} />, container);
    });

    expect(container.querySelector('tbody td').getAttribute('colspan')).toBe('10');
  });

  it('hides document columns without driver.sensitive.read', () => {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(<Results {...props} />, container);
    });

    const headers = Array.from(container.querySelectorAll('thead tr td'))
      .map((cell) => cell.textContent.trim());
    expect(headers).not.toContain('เอกสารพนักงาน');
    expect(container.querySelector('button[aria-label^="ดูบัตรประชาชน"]')).toBeNull();
  });

  it('shows document icons with sensitive access and disables missing documents', () => {
    const onOpenDocument = jest.fn();
    const onOpenHistory = jest.fn();
    const documentDriver = { ...driver, IDCARD_NAME: 'id.pdf', HEALTHCHECKUP_NAME: '' };
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(
        <Results
          {...props}
          drivers={[documentDriver]}
          filteredDrivers={[documentDriver]}
          canReadSensitive
          documentLoading=""
          onOpenDocument={onOpenDocument}
          onOpenHistory={onOpenHistory}
        />,
        container
      );
    });

    const headers = Array.from(container.querySelectorAll('thead tr td'))
      .map((cell) => cell.textContent.trim());
    expect(headers.slice(-6)).toEqual([
      'เอกสารพนักงาน', 'เอกสารบัตรปชช.', 'เอกสารใบขับขี่', 'เอกสารใบตรวจสุขภาพ',
      'เอกสารประวัติอาชญากรรม', 'จัดการ'
    ]);
    const table = container.querySelector('.desktop-table');
    act(() => Simulate.click(table.querySelector('button[aria-label="ดูบัตรประชาชน 000123"]')));
    act(() => Simulate.click(
      table.querySelector('button[aria-label="ออกเอกสารประวัติผู้ประจำรถ 000123"]')
    ));
    expect(onOpenDocument).toHaveBeenCalledWith(documentDriver, 'idcard');
    expect(onOpenHistory).toHaveBeenCalledWith(documentDriver);
    expect(table.querySelector('button[aria-label="ไม่มีใบตรวจสุขภาพในระบบ 000123"]').disabled)
      .toBe(true);
    const mobileLabels = Array.from(container.querySelectorAll('.mobile-driver-card .mobile-detail-label'))
      .map((label) => label.textContent);
    expect(mobileLabels).toEqual(expect.arrayContaining([
      'เอกสารพนักงาน', 'เอกสารบัตรปชช.', 'เอกสารใบขับขี่', 'เอกสารใบตรวจสุขภาพ', 'เอกสารประวัติอาชญากรรม'
    ]));
    expect(container.querySelector('.mobile-driver-card button[aria-label="ดูบัตรประชาชน 000123"]'))
      .toBeTruthy();
  });

  it('preserves employee selection behavior in the mobile card', () => {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(<Results {...props} />, container);
    });
    const checkbox = container.querySelector(
      'input[aria-label="เลือกพนักงาน 000123"]'
    );

    act(() => Simulate.change(checkbox, { target: { checked: true } }));

    expect(props.onSelectOne).toHaveBeenCalledWith('000123');
  });
});
