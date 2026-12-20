/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { fetchVehicleCustomers, fetchVehicleFilters, fetchVehicleTypes } from 'src/services/vehicleService';
import { VehicleForm } from '../VehicleEditView';

jest.mock('src/services/vehicleService', () => ({
  createVehicle: jest.fn(),
  fetchVehicleCustomers: jest.fn(),
  fetchVehicleFilters: jest.fn(),
  fetchVehicleTypes: jest.fn()
}));
jest.mock('src/context/NavigationPreviewContext', () => ({
  useNavigationPreview: () => global.mockVehicleCreateProfile
}));
jest.mock('src/components/FormStepDialog', () => (props) => {
  const ReactForDialog = jest.requireActual('react');
  return ReactForDialog.createElement('form', { onSubmit: props.onSubmit },
    props.title,
    props.error,
    props.steps.map((step) => ReactForDialog.createElement('section', { key: step.label }, step.content)),
    ReactForDialog.createElement('button', { type: 'button', onClick: props.onClose }, 'ยกเลิก'));
});
jest.mock('src/components/Page', () => ({ children }) => (
  jest.requireActual('react').createElement('main', null, children)
));

describe('VehicleCreateView', () => {
  let container;

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    if (container) container.remove();
    container = null;
    delete global.mockVehicleCreateProfile;
    jest.clearAllMocks();
  });

  async function render(profile) {
    global.mockVehicleCreateProfile = profile;
    fetchVehicleCustomers.mockResolvedValue([]);
    fetchVehicleFilters.mockResolvedValue({ gps: [] });
    fetchVehicleTypes.mockResolvedValue(['BUS']);
    container = document.createElement('div');
    await act(async () => {
      ReactDOM.render(<MemoryRouter><VehicleForm creating /></MemoryRouter>, container);
      await Promise.resolve();
    });
  }

  it('requires the Backend-provided vehicle.create permission before loading form options', async () => {
    await render({ actualUser: { role: 'Account', permissions: ['vehicle.read'] }, profileReady: true });
    expect(document.body.textContent).toContain('ไม่มีสิทธิ์ลงทะเบียนยานพาหนะ');
    expect(container.querySelector('form')).toBeNull();
    expect(fetchVehicleCustomers).not.toHaveBeenCalled();
  });

  it('shows the registration fields and a document picker in each supported section', async () => {
    await render({
      actualUser: {
        role: 'AdminIT', permissions: ['vehicle.create'], csrfToken: 'a'.repeat(64)
      },
      profileReady: true
    });
    expect(container.querySelector('form')).not.toBeNull();
    expect(container.querySelectorAll('input[type="file"]')).toHaveLength(4);
    expect(fetchVehicleTypes).toHaveBeenCalled();
    expect(container.textContent).toContain('ลงทะเบียนยานพาหนะใหม่');
  });
});
