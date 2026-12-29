/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import VehicleRecordDialog from './VehicleRecordDialog';

jest.mock('src/services/vehicleService', () => ({
  fetchVehicleDetail: jest.fn(),
  updateVehicle: jest.fn()
}));

jest.mock('src/utils/dateConverter', () => ({
  formatDateToAD: (value) => value || '-'
}));

jest.mock('@material-ui/core', () => {
  const ReactForMaterial = jest.requireActual('react');
  const wrapper = (tag) => ({ children, ...props }) => (
    ReactForMaterial.createElement(tag, props, children)
  );
  const layout = (tag) => ({ children }) => ReactForMaterial.createElement(tag, null, children);
  return {
    Button: wrapper('button'),
    CircularProgress: () => ReactForMaterial.createElement('span', null, 'loading'),
    Dialog: ({ open, children }) => (open ? ReactForMaterial.createElement('div', null, children) : null),
    DialogActions: wrapper('div'),
    DialogContent: layout('div'),
    DialogTitle: wrapper('h2'),
    Grid: layout('div'),
    TextField: (props) => {
      const attributes = { ...props };
      const { label, required, inputProps } = attributes;
      ['fullWidth', 'variant', 'size', 'InputLabelProps', 'inputProps', 'label'].forEach((key) => {
        delete attributes[key];
      });
      return ReactForMaterial.createElement('input', {
        ...attributes,
        'aria-label': label,
        required,
        ...inputProps
      });
    },
    Typography: wrapper('div')
  };
});

jest.mock('src/components/DateField', () => ({ label, value, onChange }) => (
  jest.requireActual('react').createElement('input', { 'aria-label': label, value, onChange })
));

jest.mock('@material-ui/lab', () => ({
  Alert: ({ children }) => jest.requireActual('react').createElement('div', null, children)
}));

const { fetchVehicleDetail, updateVehicle } = require('src/services/vehicleService');

describe('VehicleRecordDialog', () => {
  let container;
  const detail = {
    ID: 17,
    VH_CODE: 'VH-17',
    VH_TYPE: 'Truck',
    VH_REGIS_PLATE: 'AB 123',
    VH_REGIS_PROVINCE: 'Chonburi',
    VH_GPS: 'GPS-X',
    CUSTOMER_SHORT_NAME: 'Customer',
    OWNER_NAME: 'Owner',
    DRIVER_NAME: 'Driver',
    TAX_EXP_DATE: null,
    ACT_EXP_DATE: '2027-03-26',
    INRC_EXP_DATE: '2027-09-25',
    UDATE: null,
    DRIVER_CODE_OLD: null
  };

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    if (container) container.remove();
    container = null;
    jest.clearAllMocks();
  });

  it('loads and shows detail, then edits and saves supported fields', async () => {
    fetchVehicleDetail.mockResolvedValueOnce(detail).mockResolvedValueOnce({
      ...detail, ACT_EXP_DATE: '2027-04-01'
    });
    updateVehicle.mockResolvedValue({ data: { status: 'success', success: true } });
    const onUpdated = jest.fn();
    container = document.createElement('div');
    await act(async () => {
      ReactDOM.render(
        <VehicleRecordDialog
          open
          vehicle={{ ID: 17, VH_CODE: 'VH-17' }}
          canEdit
          csrfToken={'a'.repeat(64)}
          onClose={jest.fn()}
          onUpdated={onUpdated}
        />,
        container
      );
    });
    expect(container.textContent).toContain('AB 123');
    expect(fetchVehicleDetail).toHaveBeenCalledWith(17);

    const buttons = Array.from(container.querySelectorAll('button'));
    act(() => Simulate.click(buttons[1]));
    const actDate = container.querySelector('input[aria-label="วันหมดอายุ พ.ร.บ."]');
    expect(actDate).toBeTruthy();
    act(() => Simulate.change(actDate, { target: { value: '2027-04-01' } }));
    await act(async () => {
      Simulate.click(container.querySelectorAll('button')[2]);
      await Promise.resolve();
    });

    expect(updateVehicle).toHaveBeenCalledWith({
      id: 17,
      fields: { ACT_EXP_DATE: '2027-04-01' },
      csrfToken: 'a'.repeat(64)
    });
    expect(fetchVehicleDetail).toHaveBeenCalledTimes(2);
    expect(onUpdated).toHaveBeenCalledTimes(1);
  });
});
