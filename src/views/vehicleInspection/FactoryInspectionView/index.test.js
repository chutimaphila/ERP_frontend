/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import searchMockVehicleByPlate from './vehicleLookupMock';
import FactoryInspectionView from './index';

jest.mock('./vehicleLookupMock', () => ({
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
    Container: element('div', ['maxWidth']),
    Grid: element('div', ['container', 'item', 'xs', 'sm', 'spacing', 'alignItems']),
    TextField,
    Typography: element('div', ['variant', 'color', 'gutterBottom']),
    makeStyles: () => () => ({
      root: 'root',
      subtitle: 'subtitle',
      card: 'card',
      fieldLabel: 'field-label',
      fieldValue: 'field-value',
      loading: 'loading'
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

describe('Vehicle Inspection mock lookup view', () => {
  let container;
  const completeVehicle = {
    registrationPlate: 'MOCK-REG-001',
    driverName: 'ผู้ขับรถจำลอง A',
    customerFactory: 'โรงงานจำลอง A',
    drivingLicenseType: 'ประเภทใบขับขี่จำลอง A'
  };

  function renderView() {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(<FactoryInspectionView />, container);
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

  it('renders the initial view and marks the lookup as mock-only', () => {
    renderView();

    expect(container.textContent).toContain('ตรวจเช็คยานพาหนะ');
    expect(container.textContent).toContain('ค้นหาทะเบียนรถเพื่อเริ่มการตรวจเช็ค');
    expect(container.textContent).toContain('ข้อมูลจำลองสำหรับพัฒนาเท่านั้น');
    expect(container.querySelector('[data-testid="vehicle-information"]')).toBeNull();
    expect(searchMockVehicleByPlate).not.toHaveBeenCalled();
  });

  it('does not search with an empty plate and shows validation feedback', async () => {
    renderView();

    await submitSearch();

    expect(searchMockVehicleByPlate).not.toHaveBeenCalled();
    expect(container.querySelector('[data-testid="validation-message"]').textContent)
      .toBe('กรุณากรอกทะเบียนรถ');
  });

  it('trims the plate and displays all read-only fields on success', async () => {
    searchMockVehicleByPlate.mockResolvedValue(completeVehicle);
    renderView();
    setPlate('  MOCK-REG-001  ');

    await submitSearch();

    expect(searchMockVehicleByPlate).toHaveBeenCalledWith('MOCK-REG-001');
    expect(container.textContent).toContain('ผู้ขับรถจำลอง A');
    expect(container.textContent).toContain('โรงงานจำลอง A');
    expect(container.textContent).toContain('MOCK-REG-001');
    expect(container.textContent).toContain('ประเภทใบขับขี่จำลอง A');
    expect(container.textContent).toContain('รายการตรวจสภาพ 32 ข้อ');
  });

  it('shows a not-found state when the lookup returns no vehicle', async () => {
    searchMockVehicleByPlate.mockResolvedValue(null);
    renderView();
    setPlate('UNKNOWN-PLATE');

    await submitSearch();

    expect(container.textContent).toContain('ไม่พบข้อมูลทะเบียนรถในชุดข้อมูลจำลอง');
    expect(container.querySelector('[data-testid="vehicle-information"]')).toBeNull();
  });

  it('shows dashes and a warning for missing related information', async () => {
    searchMockVehicleByPlate.mockResolvedValue({
      ...completeVehicle,
      driverName: null,
      customerFactory: null,
      drivingLicenseType: null
    });
    renderView();
    setPlate('MOCK-REG-002');

    await submitSearch();

    expect(container.querySelector('[data-testid="vehicle-information"]').textContent)
      .toContain('-');
    expect(container.textContent).toContain('ข้อมูลที่เชื่อมโยงยังไม่ครบ');
    expect(container.textContent).toContain('พนักงานขับรถ, ลูกค้า/โรงงาน, ประเภทใบขับขี่');
  });

  it('shows a generic error state for an unexpected mock request failure', async () => {
    searchMockVehicleByPlate.mockRejectedValue(new Error('synthetic failure'));
    renderView();
    setPlate('MOCK-REQUEST-ERROR');

    await submitSearch();

    expect(container.textContent).toContain('เกิดข้อผิดพลาดระหว่างค้นหาข้อมูลจำลอง');
    expect(container.textContent).not.toContain('synthetic failure');
  });

  it('shows loading and clears the result when a new search begins', async () => {
    searchMockVehicleByPlate.mockResolvedValueOnce(completeVehicle);
    renderView();
    setPlate('MOCK-REG-001');
    await submitSearch();
    expect(container.textContent).toContain('ผู้ขับรถจำลอง A');

    let resolveLookup;
    searchMockVehicleByPlate.mockReturnValueOnce(new Promise((resolve) => {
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

  it('resets the input and clears result and validation state', async () => {
    searchMockVehicleByPlate.mockResolvedValue(completeVehicle);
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
});
