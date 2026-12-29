/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { MemoryRouter, Route, useLocation } from 'react-router-dom';
import {
  fetchVehicleDetail, fetchVehicleCustomers, fetchVehicleFilters, fetchVehicleTypes, updateVehicle
} from 'src/services/vehicleService';
import { COMPANY_OWNER, VehicleForm } from './index';
import { fetchDrivers } from 'src/services/driverService';

jest.mock('src/services/vehicleService', () => ({
  fetchVehicleDetail: jest.fn(),
  fetchVehicleCustomers: jest.fn(),
  fetchVehicleFilters: jest.fn().mockResolvedValue({ gps: [] }),
  fetchVehicleTypes: jest.fn().mockResolvedValue(['BUS']),
  updateVehicle: jest.fn()
}));
jest.mock('src/services/driverService', () => ({ fetchDrivers: jest.fn().mockResolvedValue({ drivers: [] }) }));
jest.mock('src/context/NavigationPreviewContext', () => ({
  useNavigationPreview: () => global.mockVehicleEditProfile
}));
jest.mock('src/components/Page', () => ({ children }) => (
  jest.requireActual('react').createElement('main', null, children)
));
jest.mock('@material-ui/lab', () => ({
  Autocomplete: (props) => {
    if (props.options && props.options.some((item) => item.CODE)) {
      global.mockVehicleCustomerSelect = props;
    } else if (props.renderInput({}).props.label === 'บริษัทที่วิ่งประจำ') {
      global.mockVehicleCustomerSelect = props;
    } else if (props.renderInput({}).props.label === 'ชื่อพขร.') {
      global.mockVehicleDriverSelect = props;
    }
    return jest.requireActual('react').createElement('div', null, props.renderInput({}).props.label);
  },
  Alert: ({ children }) => jest.requireActual('react').createElement('div', null, children)
}));
jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const layout = (tag) => ({ children }) => ReactForMaterial.createElement(tag, null, children);
  return {
    Avatar: layout('div'),
    Box: layout('div'),
    Button: ({ children, startIcon, ...props }) => ReactForMaterial.createElement('button', props, children),
    Card: layout('section'),
    CardContent: layout('div'),
    CardHeader: ({ title }) => ReactForMaterial.createElement('header', null, title),
    Checkbox: ({ color, size, ...props }) => ReactForMaterial.createElement('input', { type: 'checkbox', ...props }),
    CircularProgress: () => ReactForMaterial.createElement('span', null, 'loading'),
    FormControlLabel: ({ label, control }) => ReactForMaterial.createElement('label', null, control, label),
    Container: layout('div'),
    Dialog: layout('div'),
    DialogActions: layout('div'),
    DialogContent: layout('div'),
    Divider: () => ReactForMaterial.createElement('hr'),
    Grid: layout('div'),
    MenuItem: layout('option'),
    Popper: layout('div'),
    TextField: ({
      label, inputProps, InputProps, InputLabelProps, fullWidth, variant, size, className, select, error, helperText, children, ...props
    }) => ReactForMaterial.createElement('label', null,
      label,
      ReactForMaterial.createElement(select ? 'select' : 'input', { ...props, ...InputProps, ...inputProps }, select ? children : undefined)),
    Typography: layout('span'),
    makeStyles: () => () => ({
      root: '',
      breadcrumb: '',
      breadcrumbButton: '',
      breadcrumbCurrent: '',
      card: '',
      cardHeader: '',
      profileContent: '',
      profileMain: '',
      avatarColumn: '',
      avatar: '',
      profileInfo: '',
      profileFooter: '',
      groups: '',
      groupCard: '',
      field: '',
      formActions: '',
      error: ''
    })
  };
});
jest.mock('src/components/DocumentUploadButton', () => () => null);
jest.mock('src/components/FormStepDialog', () => (props) => {
  const ReactForDialog = jest.requireActual('react');
  return ReactForDialog.createElement('form', { onSubmit: props.onSubmit },
    props.title,
    props.error,
    props.steps.map((step) => ReactForDialog.createElement('section', { key: step.label }, step.content)),
    ReactForDialog.createElement('button', { type: 'button', onClick: props.onClose }, 'ยกเลิก'));
});

jest.mock('@material-ui/icons/DirectionsCarOutlined', () => () => null);
jest.mock('@material-ui/icons/DescriptionOutlined', () => () => null);
jest.mock('@material-ui/icons/LocalTaxiOutlined', () => () => null);
jest.mock('react-feather', () => ({ ArrowLeft: () => null, Save: () => null }));

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location">{location.pathname}</output>;
}

describe('VehicleEditView', () => {
  let container;
  const vehicle = {
    ID: 17,
    VH_CODE: 'VH-17',
    VH_TYPE: 'Truck',
    VH_REGIS_PLATE: 'AB 123',
    VH_REGIS_PROVINCE: 'Chonburi',
    VH_GPS: 'GPS-X',
    DRIVER_CODE_OLD: 'D-1',
    DRIVER_NAME: 'Synthetic Driver',
    OWNER_NAME: 'Synthetic Owner',
    OWNER_TEL: '000-0000',
    M_CUSTOMER: 'C001',
    TAX_EXP_DATE: '2027-01-01',
    ACT_EXP_DATE: '2027-03-26',
    INRC_EXP_DATE: '2027-09-25'
  };

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    if (container) container.remove();
    container = null;
    delete global.mockVehicleEditProfile;
    delete global.mockVehicleDriverSelect;
    delete global.mockVehicleCustomerSelect;
    jest.clearAllMocks();
  });

  async function renderEditor(profile) {
    global.mockVehicleEditProfile = profile;
    fetchVehicleDetail.mockResolvedValue(vehicle);
    fetchVehicleCustomers.mockResolvedValue([]);
    updateVehicle.mockResolvedValue({ id: 17 });
    container = document.createElement('div');
    await act(async () => {
      ReactDOM.render(
        <MemoryRouter initialEntries={['/app/master-data/vehicles/17/edit']}>
          <Route path="/app/master-data/vehicles/:id/edit" component={VehicleForm} />
          <LocationProbe />
        </MemoryRouter>,
        container
      );
      await Promise.resolve();
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  it('renders the vehicle editor in grouped detail-page cards for an authorized Admin', async () => {
    await renderEditor({
      actualUser: { role: 'Admin', permissions: ['vehicle.read', 'vehicle.update'], csrfToken: 'c'.repeat(64) },
      profileReady: true
    });
    expect(fetchVehicleDetail).toHaveBeenCalledWith('17');
    expect(container.querySelector('[data-testid="vehicle-field-VH_CODE"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="vehicle-field-ACT_EXP_DATE"]')).toBeTruthy();
    expect(container.querySelector('[data-testid="vehicle-field-INRC_EXP_DATE"]')).toBeTruthy();
    expect(container.textContent).toContain('แก้ไขข้อมูล');
    expect(container.textContent).toContain('เบอร์รถ');
    expect(container.textContent).toContain('วันต่ออายุภาษี');
  });

  it('saves only changed editable fields with the profile CSRF token and returns to detail', async () => {
    await renderEditor({
      actualUser: { role: 'Admin', permissions: ['vehicle.read', 'vehicle.update'], csrfToken: 'c'.repeat(64) },
      profileReady: true
    });
    const code = container.querySelector('[data-testid="vehicle-field-VH_CODE"]');
    act(() => Simulate.change(code, { target: { value: 'VH-17A' } }));
    await act(async () => {
      Simulate.submit(container.querySelector('form'), { preventDefault: jest.fn() });
      await Promise.resolve();
    });
    expect(updateVehicle).toHaveBeenCalledWith({
      id: 17,
      fields: { VH_CODE: 'VH-17A' },
      csrfToken: 'c'.repeat(64)
    });
    expect(container.querySelector('[data-testid="location"]').textContent)
      .toBe('/app/master-data/vehicles');
  });

  it('allows AdminHR with the effective update permission', async () => {
    await renderEditor({
      actualUser: { role: 'AdminHR', permissions: ['vehicle.read', 'vehicle.update'] },
      profileReady: true
    });
    expect(fetchVehicleDetail).toHaveBeenCalled();
    expect(fetchVehicleFilters).toHaveBeenCalled();
    expect(fetchVehicleTypes).toHaveBeenCalled();
    expect(container.querySelector('[data-testid="vehicle-field-VH_CODE"]')).not.toBeNull();
  });

  it('saves an ISO date, customer and owner change without resubmitting unchanged fields', async () => {
    await renderEditor({
      actualUser: { role: 'Admin', permissions: ['vehicle.read', 'vehicle.update'], csrfToken: 'c'.repeat(64) },
      profileReady: true
    });
    expect(container.querySelector('#ACT_EXP_DATE').value).toBe('26/03/2027');
    act(() => {
      const actDate = container.querySelector('#ACT_EXP_DATE');
      actDate.value = '03/04/2028';
      Simulate.change(actDate);
      Simulate.change(container.querySelector('#OWNER_TEL'), { target: { value: '111-1111' } });
      global.mockVehicleCustomerSelect.onChange(null, { CODE: 'C002', FULL_NAME: 'Customer Two' });
    });
    await act(async () => {
      Simulate.submit(container.querySelector('form'), { preventDefault: jest.fn() });
      await Promise.resolve();
    });
    expect(updateVehicle).toHaveBeenCalledWith({
      id: 17,
      fields: { ACT_EXP_DATE: '2028-04-03', OWNER_TEL: '111-1111', M_CUSTOMER: 'C002' },
      csrfToken: 'c'.repeat(64)
    });
  });

  it('fills the company as owner when ticked and clears it when unticked', async () => {
    await renderEditor({
      actualUser: { role: 'Admin', permissions: ['vehicle.read', 'vehicle.update'], csrfToken: 'c'.repeat(64) },
      profileReady: true
    });
    const box = () => [...container.querySelectorAll('input[type="checkbox"]')]
      .find((input) => input.closest('label').textContent.includes('เจ้าของคือ'));
    act(() => { Simulate.change(box(), { target: { checked: true } }); });
    expect(container.querySelector('#OWNER_NAME').value).toBe(COMPANY_OWNER.OWNER_NAME);
    expect(container.querySelector('#OWNER_ZIPCODE').value).toBe('20130');
    expect(box().checked).toBe(true);
    act(() => { Simulate.change(container.querySelector('#OWNER_TEL'), { target: { value: '111-1111' } }); });
    expect(box().checked).toBe(false);
    act(() => { Simulate.change(box(), { target: { checked: false } }); });
    expect(container.querySelector('#OWNER_NAME').value).toBe('');
  });

  it('keeps edits and displays an expired-session error when saving fails', async () => {
    await renderEditor({
      actualUser: { role: 'Admin', permissions: ['vehicle.read', 'vehicle.update'], csrfToken: 'c'.repeat(64) },
      profileReady: true
    });
    updateVehicle.mockRejectedValue({ response: { status: 401 } });
    act(() => Simulate.change(container.querySelector('#OWNER_TEL'), { target: { value: '111-1111' } }));
    await act(async () => {
      Simulate.submit(container.querySelector('form'), { preventDefault: jest.fn() });
      await Promise.resolve();
    });
    expect(container.querySelector('#OWNER_TEL').value).toBe('111-1111');
    expect(container.textContent).toContain('เซสชันหมดอายุ');
    expect(container.querySelector('[data-testid="location"]').textContent)
      .toBe('/app/master-data/vehicles/17/edit');
  });

  it('cancels editing without sending an update', async () => {
    await renderEditor({
      actualUser: { role: 'Admin', permissions: ['vehicle.read', 'vehicle.update'] },
      profileReady: true
    });
    const cancel = Array.from(container.querySelectorAll('button'))
      .find((button) => button.textContent === 'ยกเลิก');
    act(() => Simulate.click(cancel));
    expect(updateVehicle).not.toHaveBeenCalled();
    // Opened from the list (no fromDetail state): cancel returns to the list.
    expect(container.querySelector('[data-testid="location"]').textContent)
      .toBe('/app/master-data/vehicles');
  });

  it('shows only the current employee record of the assigned driver code', async () => {
    const admin = {
      actualUser: { role: 'Admin', permissions: ['vehicle.read', 'vehicle.update', 'driver.read'] },
      profileReady: true
    };
    const current = {
      EMPLOYEE_CODE: 'EMP-1', FNAME: 'Current', LNAME: 'Name', FULL_NAME: 'Mr. Current Name'
    };
    fetchDrivers.mockResolvedValueOnce({ drivers: [current] });
    vehicle.DRIVER_CODE = 'EMP-1';
    await renderEditor(admin);
    expect(global.mockVehicleDriverSelect.value).toEqual(current);
    expect(global.mockVehicleDriverSelect.getOptionLabel(current)).toBe('Current Name · EMP-1');

    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    // A resigned driver is not returned by the driver list: nothing stale is shown or offered.
    await renderEditor(admin);
    expect(global.mockVehicleDriverSelect.value).toBeNull();
    expect(global.mockVehicleDriverSelect.options).toEqual([]);
    expect(global.mockVehicleDriverSelect.renderInput({}).props.helperText).toContain('Synthetic Driver');
    delete vehicle.DRIVER_CODE;
  });

  it('removes the title from a stored driver name on the next save', async () => {
    vehicle.DRIVER_NAME = 'นาย  สมมติ  ทดสอบ';
    await renderEditor({
      actualUser: { role: 'Admin', permissions: ['vehicle.read', 'vehicle.update'], csrfToken: 'c'.repeat(64) },
      profileReady: true
    });
    await act(async () => {
      Simulate.submit(container.querySelector('form'), { preventDefault: jest.fn() });
      await Promise.resolve();
    });
    expect(updateVehicle).toHaveBeenCalledWith({
      id: 17, fields: { DRIVER_NAME: 'สมมติ ทดสอบ' }, csrfToken: 'c'.repeat(64)
    });
    vehicle.DRIVER_NAME = 'Synthetic Driver';
  });

  it('maps a selected employee to the existing editable driver fields', async () => {
    await renderEditor({
      actualUser: {
        role: 'Admin', permissions: ['vehicle.read', 'vehicle.update', 'driver.read'],
        csrfToken: 'c'.repeat(64)
      },
      profileReady: true
    });
    act(() => global.mockVehicleDriverSelect.onChange(null, {
      CODE: 'internal-code', EMPLOYEE_CODE: 'EMP-2', FNAME: 'Synthetic', LNAME: 'Two', FULL_NAME: 'Mr. Synthetic Two'
    }));
    await act(async () => {
      Simulate.submit(container.querySelector('form'), { preventDefault: jest.fn() });
      await Promise.resolve();
    });
    expect(updateVehicle).toHaveBeenCalledWith({
      id: 17,
      fields: { DRIVER_CODE: 'EMP-2', DRIVER_NAME: 'Synthetic Two' },
      csrfToken: 'c'.repeat(64)
    });
  });
});
