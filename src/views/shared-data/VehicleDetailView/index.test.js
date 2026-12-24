/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { MemoryRouter, Route } from 'react-router-dom';
import { deleteVehicle, fetchVehicleDetail, fetchVehicleDocument } from 'src/services/vehicleService';
import VehicleDetailView, { formatVehicleAddress } from './index';

jest.mock('notistack', () => ({
  useSnackbar: () => ({
    enqueueSnackbar: (...args) => (global.mockEnqueueSnackbar || (() => {}))(...args)
  })
}));
jest.mock('src/services/vehicleService', () => ({
  deleteVehicle: jest.fn(), fetchVehicleDetail: jest.fn(), fetchVehicleDocument: jest.fn()
}));
jest.mock('src/context/NavigationPreviewContext', () => ({
  useNavigationPreview: () => global.mockVehicleDetailProfile
}));
jest.mock('src/components/Page', () => ({ children }) => (
  jest.requireActual('react').createElement('main', null, children)
));
jest.mock('@material-ui/lab', () => ({
  Alert: ({ children }) => jest.requireActual('react').createElement('div', null, children)
}));
jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const layout = (tag) => ({ children }) => ReactForMaterial.createElement(tag, null, children);
  const button = ({
    children, startIcon, color, variant, ...props
  }) => (
    ReactForMaterial.createElement('button', props, children)
  );
  return {
    Box: layout('div'),
    Button: button,
    ButtonBase: button,
    Card: layout('section'),
    CardContent: layout('div'),
    CardHeader: ({ title, action }) => ReactForMaterial.createElement('header', null, title, action),
    Chip: ({ label }) => ReactForMaterial.createElement('span', null, label),
    CircularProgress: () => ReactForMaterial.createElement('span', null, 'loading'),
    Container: layout('div'),
    Dialog: ({ open, children }) => (open ? ReactForMaterial.createElement('div', { role: 'dialog' }, children) : null),
    DialogActions: layout('div'),
    DialogContent: layout('div'),
    DialogContentText: layout('p'),
    DialogTitle: layout('h2'),
    Divider: () => ReactForMaterial.createElement('hr'),
    Grid: layout('div'),
    Typography: layout('span'),
    makeStyles: () => () => ({})
  };
});

describe('VehicleDetailView', () => {
  let container;
  const vehicle = {
    ID: 17,
    VH_CODE: 'VH-17',
    VH_TYPE: 'Truck',
    VH_REGIS_PLATE: 'AB 123',
    VH_REGIS_PROVINCE: 'Chonburi',
    VH_REGIS_DATE: '2020-01-02',
    VH_GPS: 'GPS-X',
    CUSTOMER_SHORT_NAME: 'EX',
    CUSTOMER_FULL_NAME: 'Example Factory Full Name',
    M_CUSTOMER: 'C001',
    OWNER_NAME: 'Synthetic Owner',
    OWNER_TEL: '000-000-0000',
    OWNER_ADDRESS: '123/45 Moo 6',
    OWNER_DISTRICTS: 'Nong Kham',
    OWNER_AMPHURES: 'Si Racha',
    OWNER_PROVINCES: 'Chonburi',
    OWNER_ZIPCODE: '20230',
    DRIVER_CODE: null,
    DRIVER_CODE_OLD: 'OLD-17',
    DRIVER_NAME: 'Synthetic Driver',
    VH_CHECKUP_DATE: null,
    VH_MIDYEAR_CHECKUP_DATE: null,
    TAX_PAY_DATE: '2026-10-01',
    TAX_REF_NO: 'TAX-REF-17',
    TAX_EXP_DATE: '2027-01-01',
    ACT_NAME: 'Example Compulsory Insurer',
    ACT_POLICY_NO: 'ACT-17',
    ACT_EXP_DATE: '2027-03-26',
    INRC_NAME: 'Example Insurer',
    INRC_POLICY_NO: 'INS-17',
    INRC_EXP_DATE: '2027-09-25',
    DOCUMENTS: {
      registration: true,
      checkup: false,
      insurance: true,
      act: false,
      tax: true
    }
  };

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    if (container) container.remove();
    container = null;
    delete global.mockVehicleDetailProfile;
    jest.clearAllMocks();
  });

  async function renderDetail(profile, record = vehicle) {
    global.mockVehicleDetailProfile = profile;
    fetchVehicleDetail.mockResolvedValue(record);
    container = document.createElement('div');
    document.body.appendChild(container);
    await act(async () => {
      ReactDOM.render(
        <MemoryRouter initialEntries={['/app/master-data/vehicles/17']}>
          <Route exact path="/app/master-data/vehicles" render={() => 'VEHICLE LIST'} />
          <Route path="/app/master-data/vehicles/:id" component={VehicleDetailView} />
        </MemoryRouter>,
        container
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  it('renders mapped fields in the header and grouped detail cards', async () => {
    await renderDetail({
      actualUser: { permissions: ['vehicle.read'] },
      profileReady: true
    });
    expect(fetchVehicleDetail).toHaveBeenCalledWith('17');
    [
      'VH-17', 'AB 123', 'Chonburi', '02/01/2020', 'GPS-X', 'Example Factory Full Name',
      'ภาษีรถประจำปี', 'การตรวจสภาพรถกลางปี',
      'ข้อมูลเจ้าของรถ', 'Example Insurer', 'ACT-17', 'TAX-REF-17',
      'Synthetic Driver', 'Synthetic Owner', '000-000-0000',
      'ยังไม่มีข้อมูล'
    ].forEach((text) => expect(container.textContent).toContain(text));
    expect(container.textContent).not.toContain('บันทึกเอกสารแล้ว');
    const headings = Array.from(container.querySelectorAll('header'), (header) => header.textContent);
    expect(headings).toContain('ประกันภัยรถ');
    expect(headings).toContain('ประกันภัยภาคบังคับ (พ.ร.บ.)');
    expect(container.textContent).not.toContain('C001');
    expect(container.textContent).not.toContain('ข้อมูลการปฏิบัติงาน');
    expect(container.querySelector('[aria-label="Edit vehicle"]')).toBeNull();
  });

  it('shows Edit only when the effective vehicle.update permission is present', async () => {
    await renderDetail({
      actualUser: { role: 'Admin', permissions: ['vehicle.read', 'vehicle.update'] },
      profileReady: true
    });
    expect(container.querySelector('[aria-label="Edit vehicle"]')).toBeTruthy();
  });

  const deleter = {
    actualUser: { permissions: ['vehicle.read', 'vehicle.delete'], csrfToken: 'a'.repeat(64) },
    profileReady: true
  };

  async function click(selector) {
    await act(async () => {
      container.querySelector(selector).dispatchEvent(new MouseEvent('click', { bubbles: true }));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  }

  it('shows Delete only when the effective vehicle.delete permission is present', async () => {
    await renderDetail({ actualUser: { permissions: ['vehicle.read', 'vehicle.update'] }, profileReady: true });
    expect(container.querySelector('[aria-label="Delete vehicle"]')).toBeNull();
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
    await renderDetail(deleter);
    expect(container.querySelector('[aria-label="Delete vehicle"]')).toBeTruthy();
  });

  it('deletes only after confirmation, then returns to the vehicle list', async () => {
    deleteVehicle.mockResolvedValue(17);
    await renderDetail(deleter);
    await click('[aria-label="Delete vehicle"]');
    expect(deleteVehicle).not.toHaveBeenCalled();
    expect(container.textContent).toContain('ยืนยันการลบยานพาหนะ');
    await click('[aria-label="Confirm delete vehicle"]');
    expect(deleteVehicle).toHaveBeenCalledWith({ id: 17, csrfToken: 'a'.repeat(64) });
    expect(container.textContent).toContain('VEHICLE LIST');
  });

  it('keeps the dialog open with a readable error when the backend refuses', async () => {
    deleteVehicle.mockRejectedValue(Object.assign(new Error('x'), { response: { status: 409 } }));
    await renderDetail(deleter);
    await click('[aria-label="Delete vehicle"]');
    await click('[aria-label="Confirm delete vehicle"]');
    expect(container.textContent).toContain('ยังไม่มีวันที่จดทะเบียน');
    expect(container.querySelector('[role="dialog"]')).toBeTruthy();
  });

  const tiles = () => Array.from(container.querySelectorAll('button'))
    .filter((button) => button.textContent.includes('ไฟล์เอกสาร'));

  it('hides document tiles without vehicle.document.read', async () => {
    await renderDetail({ actualUser: { permissions: ['vehicle.read'] }, profileReady: true });
    expect(tiles()).toHaveLength(0);
  });

  it('opens a stored vehicle document in a new tab from its card', async () => {
    const originalOpen = window.open;
    const originalCreate = URL.createObjectURL;
    const originalRevoke = URL.revokeObjectURL;
    const tab = {
      opener: 'parent', closed: false, location: { href: '' }, close: jest.fn()
    };
    window.open = jest.fn(() => tab);
    URL.createObjectURL = jest.fn(() => 'blob:vehicle');
    URL.revokeObjectURL = jest.fn();
    fetchVehicleDocument.mockResolvedValue(new Blob(['x'], { type: 'application/pdf' }));
    try {
      await renderDetail({
        actualUser: { permissions: ['vehicle.read', 'vehicle.document.read'] }, profileReady: true
      });
      expect(tiles().map((tile) => tile.disabled)).toEqual([false, false, true, false]);
      await act(async () => {
        tiles()[1].dispatchEvent(new MouseEvent('click', { bubbles: true }));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
      expect(fetchVehicleDocument).toHaveBeenCalledWith(17, 'insurance');
      expect(tab.location.href).toBe('blob:vehicle');
      expect(tab.opener).toBeNull();
    } finally {
      // Unmount while revokeObjectURL is still mocked.
      ReactDOM.unmountComponentAtNode(container);
      window.open = originalOpen;
      URL.createObjectURL = originalCreate;
      URL.revokeObjectURL = originalRevoke;
    }
  });

  it('does not request details without vehicle.read', async () => {
    global.mockVehicleDetailProfile = {
      actualUser: { permissions: [] },
      profileReady: true
    };
    container = document.createElement('div');
    await act(async () => {
      ReactDOM.render(
        <MemoryRouter initialEntries={['/app/master-data/vehicles/17']}>
          <Route path="/app/master-data/vehicles/:id" component={VehicleDetailView} />
        </MemoryRouter>,
        container
      );
    });
    expect(fetchVehicleDetail).not.toHaveBeenCalled();
    expect(container.textContent).toContain('ไม่มีสิทธิ์ดูข้อมูลยานพาหนะ');
  });

  it('formats only populated address components and returns a dash when empty', () => {
    expect(formatVehicleAddress(vehicle))
      .toBe('123/45 Moo 6\nต.Nong Kham อ.Si Racha\nจ.Chonburi 20230');
    expect(formatVehicleAddress({})).toBe('-');
  });
});
