/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import VehicleInformationStep from './VehicleInformationStep';

jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const element = (tag, ignored = []) => ({ children, ...props }) => ReactForMaterial.createElement(
    tag,
    Object.keys(props).filter((key) => !ignored.includes(key)).reduce((result, key) => ({
      ...result,
      [key]: props[key]
    }), {}),
    children
  );
  const Button = ({
    children, onClick, disabled, startIcon, className
  }) => ReactForMaterial.createElement(
    'button', {
      type: 'button',
      onClick,
      disabled,
      className
    }, startIcon, children
  );
  const Radio = () => ReactForMaterial.createElement('input', { type: 'radio' });
  const FormControlLabel = ({ control, label }) => ReactForMaterial.createElement('label', null, control, label);
  const RadioGroup = ({
    children, value, onChange, 'aria-label': ariaLabel
  }) => ReactForMaterial.createElement(
    'div', {
      role: 'radiogroup', 'aria-label': ariaLabel, 'data-value': value, onChange
    }, children
  );
  const TextField = ({
    label, value, onChange, disabled
  }) => ReactForMaterial.createElement(
    'label', null, label, ReactForMaterial.createElement('input', { value, onChange, disabled })
  );
  return {
    Box: element('div'),
    Button,
    Card: element('section'),
    CardContent: element('div'),
    FormControl: element('div', ['component', 'fullWidth']),
    FormControlLabel,
    Grid: element('div', ['container', 'item', 'xs', 'sm', 'md', 'spacing']),
    Radio,
    RadioGroup,
    TextField,
    Typography: element('div', ['variant', 'color', 'gutterBottom']),
    makeStyles: () => () => ({
      card: 'card',
      cardHeader: 'card-header',
      informationGrid: 'information-grid',
      row: 'row',
      label: 'label',
      value: 'value',
      action: 'action',
      formTypeGroup: 'form-types',
      formTypeOption: 'form-type',
      formTypeLabel: 'form-type-label',
      startAction: 'start-action'
    })
  };
});
jest.mock('@material-ui/icons/ArrowBack', () => () => null);

describe('VehicleInformationStep', () => {
  let container;
  const vehicle = {
    registrationPlate: 'SYN-100',
    driverName: 'Synthetic Driver',
    vehicleType: 'BUS',
    customerShortName: 'SYN',
    customerFactory: 'Synthetic Factory Ltd.',
    drivingLicenseType: 'Type 2'
  };

  function renderStep(overrides = {}) {
    container = document.createElement('div');
    act(() => {
      ReactDOM.render(
        <VehicleInformationStep
          vehicle={vehicle}
          startTime="2026-12-03"
          mileage=""
          inspectionFormType=""
          onMileageChange={jest.fn()}
          onFormTypeChange={jest.fn()}
          onBack={jest.fn()}
          onStart={jest.fn()}
          {...overrides}
        />,
        container
      );
    });
  }

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
  });

  it('shows required master fields, short and full customer names, and a date-only BE date', () => {
    renderStep();
    ['ข้อมูลยานพาหนะ', 'ทะเบียนรถ', 'SYN-100', 'ชื่อพนักงานขับรถ', 'Synthetic Driver',
      'ประเภทรถ', 'BUS', 'บริษัท', 'SYN', 'Synthetic Factory Ltd.', 'ประเภทใบขับขี่',
      'Type 2', 'วันที่เริ่มตรวจ', '3 ธันวาคม 2569', 'ข้อมูลการตรวจ'].forEach((text) => {
      expect(container.textContent).toContain(text);
    });
    expect(container.textContent).not.toContain('00:00');
  });

  it('uses the short or full company name once and shows a safe placeholder when missing', () => {
    renderStep({ vehicle: { ...vehicle, customerShortName: 'SYN', customerFactory: 'SYN' } });
    const companyRow = Array.from(container.querySelectorAll('.row'))
      .find((row) => row.textContent.includes('บริษัท'));
    expect(companyRow.querySelector('.value').textContent).toBe('SYN');

    act(() => {
      ReactDOM.render(
        <VehicleInformationStep
          vehicle={{ ...vehicle, customerShortName: null, customerFactory: null }}
          startTime="2026-12-03"
          mileage=""
          inspectionFormType=""
          onMileageChange={jest.fn()}
          onFormTypeChange={jest.fn()}
          onBack={jest.fn()}
          onStart={jest.fn()}
        />,
        container
      );
    });
    const missingCompanyRow = Array.from(container.querySelectorAll('.row'))
      .find((row) => row.textContent.includes('บริษัท'));
    expect(missingCompanyRow.querySelector('.value').textContent).toBe('-');
  });

  it('keeps the three inspection form choices horizontal and gates start on required values', () => {
    renderStep();
    expect(container.querySelectorAll('input[type="radio"]')).toHaveLength(3);
    expect(container.querySelector('.start-action').disabled).toBe(true);
    act(() => {
      ReactDOM.render(
        <VehicleInformationStep
          vehicle={vehicle}
          startTime="2026-12-03"
          mileage="12"
          inspectionFormType="VAN"
          onMileageChange={jest.fn()}
          onFormTypeChange={jest.fn()}
          onBack={jest.fn()}
          onStart={jest.fn()}
        />,
        container
      );
    });
    expect(container.querySelector('.start-action').disabled).toBe(false);
  });
});
