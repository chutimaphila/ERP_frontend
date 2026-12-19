/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { writeDriver } from 'src/services/driverService';
import DriverWriteDialog from './DriverWriteDialog';

jest.mock('src/services/driverService', () => ({ writeDriver: jest.fn() }));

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

  it('refuses a blank reason or a missing registry delete permission without calling the API', async () => {
    const blank = await renderResign('driver', ['driver.delete']);
    await blank.submit('   ');
    expect(document.body.textContent).toContain('กรุณาระบุเหตุผล');
    ReactDOM.unmountComponentAtNode(document.body.firstChild);
    document.body.innerHTML = '';
    const denied = await renderResign('driver', ['employee.delete']);
    await denied.submit('เหตุผล');
    expect(document.body.textContent).toContain('ไม่มีสิทธิ์บันทึกรายการนี้');
    expect(writeDriver).not.toHaveBeenCalled();
  });
});
