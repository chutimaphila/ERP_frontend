/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import Results from './Results';

// Menu itself is covered in RecordActionMenu.test.js; here it records what the row click offers.
jest.mock('src/components/RecordActionMenu', () => ({
  ...jest.requireActual('src/components/RecordActionMenu'),
  __esModule: true,
  default: (props) => {
    global.mockRecordMenu = props;
    return null;
  }
}));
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
jest.mock('./DriverPhoto', () => ({ reference }) => (
  <img className="driver-photo" alt="" data-reference={reference || ''} />
));
jest.mock('./DriverRfidDialog', () => ({ driver }) => (
  driver ? <div className="rfid-dialog">{`RFID ${driver.RFID}`}</div> : null
));
jest.mock('./DriverQrDialog', () => ({ code }) => (
  code ? <div className="qr-dialog">{`QR ${code}`}</div> : null
));
jest.mock('src/services/driverService', () => ({
  buildFullName: (driver) => driver.FULL_NAME
}));
jest.mock('src/utils/expiryDate', () => ({
  // Only the synthetic past date counts as expired.
  evaluateExpiryDate: (value) => ({
    alertLevel: value === '2000-01-01' ? 'EXPIRED' : 'NONE', dateText: value
  }),
  ExpiryBadge: ({ status }) => status.dateText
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
    TableRow: ({ children, className, onClick }) => ReactForMaterial.createElement('tr', { className, onClick }, children),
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
    TEL: '080-000-0000',
    RFID: '0001234567',
    PROFILEIMAGE_NAME: 'synthetic-profile.jpg',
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
      expect(Array.from(cells[3].querySelectorAll('.vehicle-item'))
        .map((item) => item.textContent.trim())).toEqual(['VH001', 'VH002']);
      expect(Array.from(cells[4].querySelectorAll('.registration-plate-text'))
        .map((item) => item.textContent.trim())).toEqual(['70-1234', '80-5678']);
      expect(Array.from(cells[4].querySelectorAll('.registration-province'))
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
    expect(Array.from(cells[3].querySelectorAll('.vehicle-item'))
      .map((item) => item.textContent.trim())).toEqual(['VH001', 'VH001', '-']);
    expect(Array.from(cells[4].querySelectorAll('.registration-plate-text'))
      .map((item) => item.textContent.trim())).toEqual(['70-1234', '80-5678', '90-1111']);
    expect(cells[4].querySelectorAll('.registration-province')).toHaveLength(2);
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
    expect(cells[3].textContent).toBe('-');
    expect(cells[4].textContent).toBe('-');
    expect(container.querySelector('.mobile-driver-card .registration-plate')).toBeNull();
  });

  it('opens the view/edit/delete menu on a row click but not on controls inside the row', () => {
    container = document.createElement('div');
    const onView = jest.fn();
    const onEdit = jest.fn();
    const onDelete = jest.fn();
    act(() => {
      ReactDOM.render(
        <Results
          {...props}
          canEdit
          canDelete
          onView={onView}
          onEdit={onEdit}
          onDelete={onDelete}
        />,
        container
      );
    });
    const row = container.querySelector('tbody tr');
    act(() => Simulate.click(row.querySelector('input[type="checkbox"]'), { clientX: 5, clientY: 5 }));
    expect(global.mockRecordMenu.position).toBeFalsy();
    const updatedCell = Array.from(row.querySelectorAll('td')).pop();
    act(() => Simulate.click(updatedCell, { clientX: 40, clientY: 60 }));
    expect(global.mockRecordMenu.position).toEqual({ top: 60, left: 40 });
    global.mockRecordMenu.onView();
    global.mockRecordMenu.onEdit();
    global.mockRecordMenu.onDelete();
    expect(onView).toHaveBeenCalledWith(driver);
    expect(onEdit).toHaveBeenCalledWith(driver);
    expect(onDelete).toHaveBeenCalledWith(driver);
  });

  it('offers only view without edit or delete permission', () => {
    container = document.createElement('div');
    act(() => { ReactDOM.render(<Results {...props} />, container); });
    const lastCell = Array.from(container.querySelectorAll('tbody tr td')).pop();
    act(() => Simulate.click(lastCell, { clientX: 1, clientY: 1 }));
    expect(global.mockRecordMenu.onEdit).toBeUndefined();
    expect(global.mockRecordMenu.onDelete).toBeUndefined();
  });

  it('updates the desktop empty-state column span for the added column', () => {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(<Results {...props} drivers={[]} filteredDrivers={[]} />, container);
    });

    expect(container.querySelector('tbody td').getAttribute('colspan')).toBe('10');
  });

  it('shows company employee columns and links to the employee detail page', () => {
    const employee = {
      ...driver, POSIT: 'Accountant', DEPT: 'Finance', REGISTOR: '2020-01-15', vehicles: []
    };
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(
        <Results
          {...props}
          registry="employee"
          canReadSensitive
          drivers={[employee]}
          filteredDrivers={[employee]}
        />,
        container
      );
    });

    const headers = Array.from(container.querySelectorAll('thead tr td'))
      .map((cell) => cell.textContent.trim());
    expect(headers.slice(1, 9)).toEqual([
      'รูป', 'รหัส / ชื่อพนง.', 'QRCode', 'RFID', 'แผนก', 'ตำแหน่ง', 'เบอร์ติดต่อ', 'วันที่เริ่มงาน'
    ]);
    expect(headers.slice(-2)).toEqual(['เอกสารประวัติอาชญากรรม', 'อัปเดตล่าสุด']);
    expect(headers).not.toContain('รายละเอียด');
    expect(headers).toHaveLength(15);
    expect(headers).not.toContain('เบอร์รถ');
    expect(headers).not.toContain('บริษัทวิ่งงาน');
    const row = container.querySelector('tbody tr').textContent;
    expect(row).toContain('Finance');
    expect(row).toContain('Accountant');
    expect(row).toContain('15/01/2020');
    expect(container.querySelector('tbody a')).toBeNull();
    expect(container.querySelector('.mobile-driver-card a').getAttribute('href'))
      .toBe('/app/master-data/employees/driver-route-code');
    expect(container.querySelector('.mobile-driver-card').textContent).toContain('Finance');
  });

  it('hides document columns without driver.sensitive.read', () => {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(<Results {...props} />, container);
    });

    const headers = Array.from(container.querySelectorAll('thead tr td'))
      .map((cell) => cell.textContent.trim());
    expect(headers).not.toContain('เอกสารพนักงาน');
    expect(headers).not.toContain('QRCode');
    expect(headers).not.toContain('RFID');
    expect(headers).toEqual(expect.arrayContaining(['รูป', 'เอกสารใกล้หมดอายุ']));
    expect(container.querySelector('button[aria-label^="QR Code"]')).toBeNull();
    expect(container.querySelector('.mobile-driver-card').textContent).not.toContain('0001234567');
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

    const table = container.querySelector('.desktop-table');
    const headers = Array.from(container.querySelectorAll('thead tr td'))
      .map((cell) => cell.textContent.trim());
    expect(headers.slice(1)).toEqual([
      'รูป', 'รหัส / ชื่อพขร.', 'QRCode', 'RFID', 'เบอร์รถ', 'ทะเบียนรถ', 'บริษัทวิ่งงาน',
      'เบอร์ติดต่อ', 'เอกสารใกล้หมดอายุ', 'ตรวจสุขภาพล่าสุด',
      'เอกสารพนักงาน', 'เอกสารบัตรปชช.', 'เอกสารใบขับขี่', 'เอกสารใบตรวจสุขภาพ',
      'เอกสารประวัติอาชญากรรม', 'อัปเดตล่าสุด'
    ]);
    act(() => Simulate.click(table.querySelector('button[aria-label="RFID 0001234567"]')));
    expect(container.querySelector('.rfid-dialog').textContent).toBe('RFID 0001234567');
    act(() => Simulate.click(
      table.querySelector('button[aria-label="QR Code รหัสพนักงาน 000123"]')
    ));
    expect(container.querySelector('.qr-dialog').textContent).toBe('QR 000123');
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

  it('lists expiring documents with their names, or shows normal in green', () => {
    const expiringDriver = { ...driver, DRIVER_LC_EXP: '2000-01-01', IDCARD_EXP: '2000-01-01' };
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(
        <Results {...props} drivers={[expiringDriver, { ...driver, CODE: 'second' }]} filteredDrivers={[expiringDriver, { ...driver, CODE: 'second' }]} />,
        container
      );
    });
    const rows = container.querySelectorAll('tbody tr');
    expect(rows[0].querySelectorAll('td')[7].textContent)
      .toBe('ใบขับขี่2000-01-01บัตรประชาชน2000-01-01');
    expect(rows[1].querySelectorAll('td')[7].textContent).toBe('ปกติ');
    expect(rows[0].querySelector('.driver-photo').dataset.reference).toBe('synthetic-profile.jpg');
  });
});
