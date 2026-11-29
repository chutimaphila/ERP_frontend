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
jest.mock('react-feather', () => ({ Eye: () => null }));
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
    Divider: () => ReactForMaterial.createElement('hr'),
    Hidden: ({ children }) => ReactForMaterial.createElement('div', null, children),
    IconButton,
    Table: element('table'),
    TableBody: element('tbody'),
    TableCell: element('td'),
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
      tableWrapper: 'desktop-table'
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
      { VH_REGIS_PLATE: '70-1234', VH_REGIS_PROVINCE: 'Chonburi' },
      { VH_REGIS_PLATE: '80-5678', VH_REGIS_PROVINCE: 'Rayong' }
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
  });

  it('renders mobile driver cards with registration, customer and detail navigation', () => {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(<Results {...props} />, container);
    });

    const mobileCard = container.querySelector('.mobile-driver-card');
    expect(mobileCard.textContent).toContain('70-1234 Chonburi');
    expect(mobileCard.textContent).toContain('80-5678 Rayong');
    expect(mobileCard.textContent).toContain('EXAMPLE');
    expect(mobileCard.textContent).toContain('000123');
    expect(mobileCard.querySelector('a').getAttribute('href'))
      .toBe('/app/safety/drivers/driver-route-code');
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
