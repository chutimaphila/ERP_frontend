/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import getVehicleByPlate from 'src/services/vehicleInspectionService';
import searchMockVehicleByPlate from './vehicleLookupMock';
import FactoryInspectionView from './index';

jest.mock('./vehicleLookupMock', () => ({
  __esModule: true,
  default: jest.fn()
}));
jest.mock('src/services/vehicleInspectionService', () => ({
  __esModule: true,
  default: jest.fn()
}));

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  const PropTypesForPage = jest.requireActual('prop-types');
  const PageMock = ({ children, title, ...rest }) => ReactForPage.createElement(
    'main',
    { ...rest, 'data-page-title': title },
    children
  );
  PageMock.propTypes = {
    children: PropTypesForPage.node,
    title: PropTypesForPage.string
  };
  return PageMock;
});

jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const PropTypesForMaterial = jest.requireActual('prop-types');
  const element = (tag, ignoredProps = []) => ({ children, ...props }) => {
    const forwardedProps = Object.keys(props)
      .filter((prop) => !ignoredProps.includes(prop))
      .reduce((result, prop) => ({ ...result, [prop]: props[prop] }), {});
    return ReactForMaterial.createElement(tag, forwardedProps, children);
  };
  const Button = ({
    children,
    type,
    disabled,
    onClick
  }) => ReactForMaterial.createElement('button', { type, disabled, onClick }, children);
  const TextField = ({
    id,
    label,
    value,
    onChange,
    helperText,
    inputProps
  }) => (
    ReactForMaterial.createElement(
      'div',
      null,
      ReactForMaterial.createElement('label', { htmlFor: id }, label),
      ReactForMaterial.createElement('input', {
        id,
        value,
        onChange,
        'aria-label': label,
        ...inputProps
      }),
      helperText && ReactForMaterial.createElement(
        'span',
        { 'data-testid': 'validation-message' },
        helperText
      )
    )
  );
  const CircularProgress = (props) => ReactForMaterial.createElement(
    'span',
    { role: 'status', ...props },
    'loading'
  );
  Button.propTypes = {
    children: PropTypesForMaterial.node,
    type: PropTypesForMaterial.string,
    disabled: PropTypesForMaterial.bool,
    onClick: PropTypesForMaterial.func
  };
  TextField.propTypes = {
    id: PropTypesForMaterial.string,
    label: PropTypesForMaterial.string,
    value: PropTypesForMaterial.string,
    onChange: PropTypesForMaterial.func,
    helperText: PropTypesForMaterial.node,
    inputProps: PropTypesForMaterial.object
  };
  return {
    Box: element('div', ['mb']),
    Button,
    Card: element('section'),
    CardContent: element('div'),
    CircularProgress,
    Container: ({ children, maxWidth, ...props }) => ReactForMaterial.createElement(
      'div',
      { ...props, 'data-max-width': String(maxWidth) },
      children
    ),
    Grid: element('div', ['container', 'item', 'xs', 'sm', 'md', 'spacing', 'alignItems']),
    TextField,
    Typography: element('div', ['variant', 'color', 'gutterBottom']),
    makeStyles: () => () => ({
      root: 'root',
      subtitle: 'subtitle',
      card: 'card',
      fieldLabel: 'field-label',
      fieldValue: 'field-value',
      fieldCard: 'field-card',
      registrationValue: 'registration-value',
      loading: 'loading',
      loadingText: 'loading-text',
      responsiveAlert: 'responsive-alert',
      searchButton: 'search-button',
      resetButton: 'reset-button'
    })
  };
});

jest.mock('@material-ui/lab', () => {
  const ReactForLab = jest.requireActual('react');
  const PropTypesForLab = jest.requireActual('prop-types');
  const Alert = ({ children, severity }) => ReactForLab.createElement(
    'div',
    { role: 'alert', 'data-severity': severity },
    children
  );
  Alert.propTypes = {
    children: PropTypesForLab.node,
    severity: PropTypesForLab.string
  };
  return { Alert };
});

describe('Vehicle Inspection lookup view', () => {
  let container;
  const completeVehicle = {
    registrationPlate: 'MOCK-REG-001',
    driverName: 'ผู้ขับรถจำลอง A',
    customerFactory: 'โรงงานจำลอง A',
    customerShortName: 'โรงงาน A',
    drivingLicenseType: 'ประเภทใบขับขี่จำลอง A'
  };

  function renderView(props = {}) {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(<FactoryInspectionView {...props} />, container);
    });
  }

  function setPlate(value) {
    act(() => {
      Simulate.change(container.querySelector('#vehicle-registration-plate'), {
        target: { value }
      });
    });
  }

  async function submitSearch() {
    await act(async () => {
      Simulate.submit(container.querySelector('form'));
      await Promise.resolve();
    });
  }

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    jest.clearAllMocks();
  });

  it('renders the initial API lookup view without describing it as a mock', () => {
    renderView();

    expect(container.textContent).toContain('ตรวจเช็คยานพาหนะ');
    expect(container.textContent).toContain('ค้นหาทะเบียนรถเพื่อเริ่มการตรวจเช็ค');
    expect(container.textContent).not.toContain('Preview นี้ใช้ข้อมูลจำลองเท่านั้น');
    expect(container.querySelector('[data-testid="vehicle-information"]')).toBeNull();
    expect(getVehicleByPlate).not.toHaveBeenCalled();
    expect(searchMockVehicleByPlate).not.toHaveBeenCalled();
    expect(Array.from(container.querySelectorAll('button')).map((button) => button.textContent))
      .toEqual(['ล้างการค้นหา', 'ค้นหา']);
  });

  it('uses the full available content width', () => {
    renderView();
    expect(container.querySelector('[data-testid="vehicle-view-container"]')
      .getAttribute('data-max-width')).toBe('false');
  });

  it('does not search with an empty plate and shows validation feedback', async () => {
    renderView();

    await submitSearch();

    expect(getVehicleByPlate).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="validation-message"]').textContent)
      .toBe('กรุณากรอกทะเบียนรถ');
  });

  it('trims the plate and displays all read-only fields on success', async () => {
    getVehicleByPlate.mockResolvedValue(completeVehicle);
    renderView();
    setPlate('  MOCK-REG-001  ');

    await submitSearch();

    expect(getVehicleByPlate).toHaveBeenCalledWith('MOCK-REG-001');
    const information = container.querySelector('[data-testid="vehicle-information"]');
    ['driverName', 'customerFactory', 'registrationPlate', 'drivingLicenseType'].forEach((field) => {
      expect(information.querySelector(`[data-testid="vehicle-field-${field}"]`)).not.toBeNull();
    });
    expect(container.textContent).toContain('ผู้ขับรถจำลอง A');
    expect(container.textContent).toContain('โรงงาน A');
    expect(container.textContent).toContain('โรงงานจำลอง A');
    expect(container.textContent).toContain('MOCK-REG-001');
    expect(container.textContent).toContain('ประเภทใบขับขี่จำลอง A');
    expect(container.textContent).toContain('รายการตรวจสภาพ 32 ข้อ');
  });

  it('shows only the full customer name when the short name is unavailable', async () => {
    getVehicleByPlate.mockResolvedValue({
      ...completeVehicle,
      customerShortName: null
    });
    renderView();
    setPlate('MOCK-REG-001');
    await submitSearch();

    expect(container.textContent).toContain('โรงงานจำลอง A');
    expect(container.textContent).not.toContain('โรงงาน A');
  });

  it('shows only the short customer name when the full name is unavailable', async () => {
    getVehicleByPlate.mockResolvedValue({
      ...completeVehicle,
      customerFactory: null
    });
    renderView();
    setPlate('MOCK-REG-001');
    await submitSearch();

    expect(container.textContent).toContain('โรงงาน A');
    expect(container.textContent).not.toContain('โรงงานจำลอง A');
    expect(container.textContent).not.toContain('ข้อมูลที่เชื่อมโยงยังไม่ครบ');
  });

  it('shows a dash when both customer names are missing', async () => {
    getVehicleByPlate.mockResolvedValue({
      ...completeVehicle,
      customerFactory: null,
      customerShortName: null
    });
    renderView();
    setPlate('MOCK-REG-001');
    await submitSearch();

    expect(container.querySelector('[data-testid="vehicle-information"]').textContent).toContain('-');
    expect(container.textContent).toContain('บริษัทที่วิ่งงาน');
    expect(container.textContent).toContain('ข้อมูลที่เชื่อมโยงยังไม่ครบ');
  });

  it('does not repeat a customer name when short and full names are identical', async () => {
    getVehicleByPlate.mockResolvedValue({
      ...completeVehicle,
      customerFactory: 'ชื่อบริษัทตัวอย่าง',
      customerShortName: 'ชื่อบริษัทตัวอย่าง'
    });
    renderView();
    setPlate('MOCK-REG-001');
    await submitSearch();

    const information = container.querySelector('[data-testid="vehicle-information"]');
    expect(information.textContent.match(/ชื่อบริษัทตัวอย่าง/g)).toHaveLength(1);
  });

  it('wraps a long Thai customer name without truncating it', async () => {
    const longName = 'บริษัทตัวอย่างที่มีชื่อภาษาไทยยาวเพื่อทดสอบการตัดบรรทัดและการแสดงผลบนหน้าจอขนาดเล็ก';
    getVehicleByPlate.mockResolvedValue({ ...completeVehicle, customerFactory: longName });
    renderView();
    setPlate('MOCK-REG-001');
    await submitSearch();

    expect(container.textContent).toContain(longName);
  });

  it('shows a not-found state when the lookup returns no vehicle', async () => {
    getVehicleByPlate.mockResolvedValue(null);
    renderView();
    setPlate('UNKNOWN-PLATE');

    await submitSearch();

    expect(container.textContent).toContain('ไม่พบข้อมูลทะเบียนรถในระบบ');
    expect(container.querySelector('[data-testid="vehicle-information"]')).toBeNull();
  });

  it('shows dashes and a warning for missing related information', async () => {
    getVehicleByPlate.mockResolvedValue({
      ...completeVehicle,
      driverName: null,
      customerFactory: null,
      customerShortName: null,
      drivingLicenseType: null
    });
    renderView();
    setPlate('MOCK-REG-002');

    await submitSearch();

    expect(container.querySelector('[data-testid="vehicle-information"]').textContent)
      .toContain('-');
    expect(container.textContent).toContain('ข้อมูลที่เชื่อมโยงยังไม่ครบ');
    expect(container.textContent).toContain('พนักงานขับรถ, บริษัทที่วิ่งงาน, ประเภทใบขับขี่');
  });

  it('shows a generic error state for an unexpected API request failure', async () => {
    getVehicleByPlate.mockRejectedValue(new Error('synthetic failure'));
    renderView();
    setPlate('MOCK-REQUEST-ERROR');

    await submitSearch();

    expect(container.textContent).toContain('ไม่สามารถเชื่อมต่อระบบค้นหายานพาหนะได้');
    expect(container.textContent).not.toContain('synthetic failure');
  });

  it('shows loading and clears the result when a new search begins', async () => {
    getVehicleByPlate.mockResolvedValueOnce(completeVehicle);
    renderView();
    setPlate('MOCK-REG-001');
    await submitSearch();
    expect(container.textContent).toContain('ผู้ขับรถจำลอง A');

    let resolveLookup;
    getVehicleByPlate.mockReturnValueOnce(new Promise((resolve) => {
      resolveLookup = resolve;
    }));
    setPlate('MOCK-REG-002');
    act(() => {
      Simulate.submit(container.querySelector('form'));
    });

    expect(container.querySelector('[role="status"]')).not.toBeNull();
    expect(container.querySelector('[data-testid="vehicle-information"]')).toBeNull();

    await act(async () => {
      resolveLookup(null);
      await Promise.resolve();
    });
  });

  it('ignores a late response from an older search', async () => {
    const firstVehicle = { ...completeVehicle, driverName: 'Older result' };
    const secondVehicle = { ...completeVehicle, registrationPlate: 'PLATE-CASE-02' };
    let resolveFirstLookup;
    getVehicleByPlate
      .mockReturnValueOnce(new Promise((resolve) => { resolveFirstLookup = resolve; }))
      .mockResolvedValueOnce(secondVehicle);
    renderView();
    setPlate('Plate-Case-01');
    act(() => { Simulate.submit(container.querySelector('form')); });

    setPlate('PLATE-CASE-02');
    await submitSearch();
    expect(container.textContent).toContain('PLATE-CASE-02');

    await act(async () => {
      resolveFirstLookup(firstVehicle);
      await Promise.resolve();
    });

    expect(container.textContent).toContain('PLATE-CASE-02');
    expect(container.textContent).not.toContain('Older result');
  });

  it('does not submit a duplicate lookup while the current request is loading', async () => {
    let resolveLookup;
    getVehicleByPlate.mockReturnValue(new Promise((resolve) => { resolveLookup = resolve; }));
    renderView();
    setPlate('PLATE-CASE-01');
    act(() => { Simulate.submit(container.querySelector('form')); });
    act(() => { Simulate.submit(container.querySelector('form')); });

    expect(getVehicleByPlate).toHaveBeenCalledTimes(1);

    await act(async () => {
      resolveLookup(null);
      await Promise.resolve();
    });
  });

  it('resets the input and clears result and validation state', async () => {
    getVehicleByPlate.mockResolvedValue(completeVehicle);
    renderView();
    setPlate('MOCK-REG-001');
    await submitSearch();
    expect(container.querySelector('[data-testid="vehicle-information"]')).not.toBeNull();

    act(() => {
      Simulate.click(
        Array.from(container.querySelectorAll('button')).find((button) => (
          button.textContent === 'ล้างการค้นหา'
        ))
      );
    });

    expect(container.querySelector('#vehicle-registration-plate').value).toBe('');
    expect(container.querySelector('[data-testid="vehicle-information"]')).toBeNull();
    expect(container.textContent).not.toContain('รายการตรวจสภาพ 32 ข้อ');
  });

  it('uses mock data only when the isolated preview explicitly supplies the mock service', async () => {
    searchMockVehicleByPlate.mockResolvedValue(completeVehicle);
    renderView({ lookupVehicle: searchMockVehicleByPlate, mockPreview: true });
    setPlate('MOCK-REG-001');

    expect(container.textContent).toContain('Preview นี้ใช้ข้อมูลจำลองเท่านั้น');
    await submitSearch();

    expect(searchMockVehicleByPlate).toHaveBeenCalledWith('MOCK-REG-001');
    expect(getVehicleByPlate).not.toHaveBeenCalled();
    expect(container.textContent).toContain('ผู้ขับรถจำลอง A');
  });

  it('rejects a plate longer than 50 Unicode characters without calling the API', async () => {
    renderView();
    setPlate('ก'.repeat(51));

    await submitSearch();

    expect(getVehicleByPlate).not.toHaveBeenCalled();
    expect(container.textContent).toContain('ทะเบียนรถต้องมีความยาวไม่เกิน 50 ตัวอักษร');
  });

  it('shows an access message for HTTP 403 without exposing backend details', async () => {
    getVehicleByPlate.mockRejectedValue({
      status: 403,
      code: 'ACCESS_FORBIDDEN',
      message: 'synthetic SQL/internal detail'
    });
    renderView();
    setPlate('Plate-Case-01');

    await submitSearch();

    expect(container.textContent).toContain('ไม่มีสิทธิ์ vehicle.read');
    expect(container.textContent).not.toContain('synthetic SQL/internal detail');
    expect(searchMockVehicleByPlate).not.toHaveBeenCalled();
  });
});
