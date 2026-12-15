/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { MemoryRouter, Route } from 'react-router-dom';
import { fetchVehicleDetail, fetchVehicleDocument } from 'src/services/vehicleService';
import VehicleDetailView, { formatVehicleAddress } from './index';

jest.mock('src/components/DocumentPreview', () => ({ viewer, onClose }) => (
  jest.requireActual('react').createElement('button', { onClick: onClose, 'data-testid': 'preview' }, viewer.url)
));
jest.mock('src/config', () => ({
  SAFETY_API_BASE_URL: 'https://api.example.test/new-erp',
  SAFETY_API_CONFIGURATION_ERROR: ''
}));
jest.mock('src/services/vehicleService', () => ({ fetchVehicleDetail: jest.fn(), fetchVehicleDocument: jest.fn() }));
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
    Card: layout('section'),
    CardContent: layout('div'),
    CardHeader: ({ title, action }) => ReactForMaterial.createElement('header', null, title, action),
    Chip: ({ label }) => ReactForMaterial.createElement('span', null, label),
    CircularProgress: () => ReactForMaterial.createElement('span', null, 'loading'),
    Container: layout('div'),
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
    await act(async () => {
      ReactDOM.render(
        <MemoryRouter initialEntries={['/app/master-data/vehicles/17']}>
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
      'ไม่มีข้อมูลเอกสาร', 'ยังไม่มีข้อมูล'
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

  it.each(['registration', 'insurance', 'act', 'tax'])('opens only the recorded %s document for this vehicle', async (type) => {
    await renderDetail({
      actualUser: { role: 'Account', permissions: ['vehicle.read', 'vehicle.document.read'] },
      profileReady: true
    }, { ...vehicle, DOCUMENTS: { [type]: true, checkup: true } });
    const button = container.querySelector('[aria-label^="ดูเอกสาร"]');
    expect(button).toBeTruthy();
    const blob = new Blob(['fixture'], { type: 'application/pdf' });
    fetchVehicleDocument.mockResolvedValue(blob);
    URL.createObjectURL = jest.fn(() => 'blob:fixture');
    URL.revokeObjectURL = jest.fn();
    await act(async () => { Simulate.click(button); });
    expect(fetchVehicleDocument).toHaveBeenCalledWith(17, type);
    expect(container.querySelector('[data-testid="preview"]').textContent).toBe('blob:fixture');
    act(() => Simulate.click(container.querySelector('[data-testid="preview"]')));
    expect(URL.revokeObjectURL).toHaveBeenCalledWith('blob:fixture');
  });

  it('hides document links from other vehicle readers', async () => {
    await renderDetail({
      actualUser: { role: 'Operation', permissions: ['vehicle.read'] },
      profileReady: true
    }, { ...vehicle, DOCUMENTS: { registration: true, insurance: true, act: true, tax: true } });
    expect(container.querySelectorAll('[aria-label^="ดูเอกสาร"]')).toHaveLength(0);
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
