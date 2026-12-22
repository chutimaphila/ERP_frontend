/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { fetchEmployeeOptions, writeDriver } from 'src/services/driverService';
import { fetchVehicleCustomers } from 'src/services/vehicleService';
import DriverWriteDialog from './DriverWriteDialog';

jest.mock('src/services/driverService', () => ({
  writeDriver: jest.fn(),
  fetchEmployeeOptions: jest.fn(() => Promise.resolve({ DEPT: ['Sales'] }))
}));
jest.mock('src/services/vehicleService', () => ({
  fetchVehicleCustomers: jest.fn(() => Promise.resolve([{ CODE: 'CL001', SHORT_NAME: 'Synthetic Co' }]))
}));
jest.mock('src/utils/thaiAddress', () => ({
  loadThaiAddresses: jest.fn(() => Promise.resolve([['ชลบุรี', [['ศรีราชา', [['สุรศักดิ์', '20110']]]]]])),
  addressChoices: jest.requireActual('src/utils/thaiAddress').addressChoices
}));

const token = 'a'.repeat(64);
const driver = { CODE: 'abc', FULL_NAME: 'Synthetic Person', EMPLOYEE_CODE: '000123' };

describe('DriverWriteDialog resign', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    jest.clearAllMocks();
  });

  async function renderResign(registry, permissions) {
    const onSaved = jest.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    await act(async () => {
      ReactDOM.render(
        <DriverWriteDialog
          action="resign"
          registry={registry}
          driver={driver}
          onClose={jest.fn()}
          onSaved={onSaved}
          refreshPermissions={() => Promise.resolve({ permissions, csrfToken: token })}
        />,
        container
      );
    });
    const reason = document.querySelector('[aria-label="Resign reason"]');
    const submit = async (value) => {
      act(() => { Simulate.change(reason, { target: { value } }); });
      await act(async () => {
        Simulate.submit(document.querySelector('form'));
        await new Promise((resolve) => setTimeout(resolve, 0));
      });
    };
    return { onSaved, reason, submit };
  }

  it('limits the reason to 100 characters and sends it trimmed to the employee API', async () => {
    writeDriver.mockResolvedValue();
    const { onSaved, reason, submit } = await renderResign('employee', ['employee.delete']);
    expect(reason.getAttribute('maxlength')).toBe('100');
    await submit('  ขาดงานเกิน 3 วัน  ');
    expect(writeDriver).toHaveBeenCalledWith('resign', 'abc', {}, token, {},
      { registry: 'employee', reason: 'ขาดงานเกิน 3 วัน' });
    expect(onSaved).toHaveBeenCalled();
  });

  it('sends a blank reason as empty (optional) and refuses a missing delete permission', async () => {
    writeDriver.mockResolvedValue({ code: 'abc' });
    const blank = await renderResign('driver', ['driver.delete']);
    await blank.submit('   ');
    expect(writeDriver).toHaveBeenCalledWith('resign', 'abc', expect.anything(), token, expect.anything(),
      { registry: 'driver', reason: '' });
    writeDriver.mockClear();
    ReactDOM.unmountComponentAtNode(document.body.firstChild);
    document.body.innerHTML = '';
    const denied = await renderResign('driver', ['employee.delete']);
    await denied.submit('เหตุผล');
    expect(document.body.textContent).toContain('ไม่มีสิทธิ์บันทึกรายการนี้');
    expect(writeDriver).not.toHaveBeenCalled();
  });
});

describe('DriverWriteDialog create', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    jest.clearAllMocks();
  });

  async function renderCreate(registry) {
    const container = document.createElement('div');
    document.body.appendChild(container);
    await act(async () => {
      ReactDOM.render(
        <DriverWriteDialog
          action="create"
          registry={registry}
          onClose={jest.fn()}
          onSaved={jest.fn()}
          refreshPermissions={() => Promise.resolve({ permissions: [], csrfToken: token })}
        />,
        container
      );
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    const locked = [...document.querySelectorAll('input:disabled')].map((input) => input.value);
    return { locked, combos: document.querySelectorAll('[aria-autocomplete="list"]').length };
  }

  it('fixes the employee type to KPN for company employees and loads their choices', async () => {
    const { locked, combos } = await renderCreate('employee');
    expect(locked).toContain('KPN');
    expect(fetchEmployeeOptions).toHaveBeenCalledWith('employee');
    expect(fetchVehicleCustomers).not.toHaveBeenCalled();
    expect(document.body.textContent).not.toContain('บริษัทที่วิ่งประจำ');
    // DEPT, POSIT, TITLE_NAME, BANK_NAME + province, district, subdistrict
    expect(combos).toBe(7);
  });

  it('previews the chosen photo on the first step and puts each file in its step', async () => {
    URL.createObjectURL = jest.fn(() => 'blob:preview');
    URL.revokeObjectURL = jest.fn();
    await renderCreate('employee');
    const inputs = [...document.querySelectorAll('input[type="file"]')];
    // profile (step 1), idcard (step 2), drivinglicense/healthcheckup/criminalrecord (step 4)
    expect(inputs).toHaveLength(5);
    const photo = new File(['x'], 'p.jpg', { type: 'image/jpeg' });
    act(() => { Simulate.change(inputs[0], { target: { files: [photo], value: '' } }); });
    expect(document.querySelector('img[alt="รูปพนักงาน"]').getAttribute('src')).toBe('blob:preview');
  });

  it('fixes the department to Operation for drivers and keeps position a fixed list', async () => {
    const { locked, combos } = await renderCreate('driver');
    expect(locked).toContain('Operation');
    expect(locked).not.toContain('KPN');
    // customer (list only), TITLE_NAME, BANK_NAME + province, district, subdistrict
    expect(combos).toBe(6);
    expect(fetchVehicleCustomers).toHaveBeenCalled();
  });

  it('lists licence types by full name and stores the short form', async () => {
    await renderCreate('driver');
    const full = 'ใบอนุญาตเป็นผู้ขับรถทุกประเภทชนิดที่ 2';
    const select = [...document.querySelectorAll('[aria-haspopup="listbox"]')].find((button) => {
      act(() => { Simulate.mouseDown(button, { button: 0 }); });
      const found = [...document.querySelectorAll('li')].some((item) => item.textContent === full);
      if (!found) act(() => { Simulate.keyDown(document.activeElement, { key: 'Escape' }); });
      return found;
    });
    act(() => { Simulate.click([...document.querySelectorAll('li')].find((item) => item.textContent === full)); });
    expect(select.parentNode.querySelector('input').value).toBe('ท.2');
    expect(select.textContent).toBe(full);
  });
});
