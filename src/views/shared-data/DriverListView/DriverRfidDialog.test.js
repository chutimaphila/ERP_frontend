/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { writeDriver } from 'src/services/driverService';
import DriverRfidDialog from './DriverRfidDialog';

jest.mock('src/services/driverService', () => ({ writeDriver: jest.fn() }));
jest.mock('notistack', () => ({ useSnackbar: () => ({ enqueueSnackbar: jest.fn() }) }));

const token = 'a'.repeat(64);
const profile = { permissions: ['employee.update'], csrfToken: token };

describe('DriverRfidDialog', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    jest.clearAllMocks();
  });

  function render(driver, canEdit = true) {
    const onSaved = jest.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
      ReactDOM.render(
        <DriverRfidDialog
          driver={driver}
          registry="employee"
          canEdit={canEdit}
          refreshPermissions={() => Promise.resolve(profile)}
          onClose={jest.fn()}
          onSaved={onSaved}
        />,
        container
      );
    });
    return onSaved;
  }
  const button = (label) => Array.from(document.querySelectorAll('button'))
    .find((item) => item.textContent === label);
  const click = async (label) => {
    await act(async () => {
      Simulate.click(button(label));
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
  };

  it('opens straight to the input when there is no RFID and saves it through the employee update API', async () => {
    writeDriver.mockResolvedValue();
    const onSaved = render({ CODE: 'abc', EMPLOYEE_CODE: '000123', RFID: null });
    const input = document.querySelector('[aria-label="RFID number"]');
    act(() => { Simulate.change(input, { target: { value: '0012345678' } }); });
    await click('บันทึก');
    expect(writeDriver).toHaveBeenCalledWith('update', 'abc', { RFID: '0012345678' }, token, {}, { registry: 'employee' });
    expect(onSaved).toHaveBeenCalledWith('abc', '0012345678');
  });

  it('clears an RFID after confirmation and shows the duplicate error from the server', async () => {
    writeDriver.mockResolvedValueOnce();
    const onSaved = render({ CODE: 'abc', EMPLOYEE_CODE: '000123', RFID: '0012345678' });
    await click('ลบ RFID');
    await click('ยืนยันลบ');
    expect(writeDriver).toHaveBeenLastCalledWith('update', 'abc', { RFID: null }, token, {}, { registry: 'employee' });
    expect(onSaved).toHaveBeenCalledWith('abc', null);
    document.body.innerHTML = '';
    writeDriver.mockRejectedValueOnce({ response: { status: 409 } });
    render({ CODE: 'def', EMPLOYEE_CODE: '000124', RFID: '1' });
    await click('แก้ไข RFID');
    act(() => {
      Simulate.change(document.querySelector('[aria-label="RFID number"]'), { target: { value: '0012345678' } });
    });
    await click('บันทึก');
    expect(document.body.textContent).toContain('เป็นของพนักงานคนอื่น');
  });

  it('is read-only without update permission', () => {
    render({ CODE: 'abc', EMPLOYEE_CODE: '000123', RFID: '0012345678' }, false);
    expect(button('แก้ไข RFID')).toBeUndefined();
    expect(button('ลบ RFID')).toBeUndefined();
  });
});
