/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act } from 'react-dom/test-utils';
import { getDriverSupportStatus } from 'src/services/vehicleInspectionRecordService';
import DriverSupportNotice, { resetDriverSupportStatus } from './DriverSupportNotice';

jest.mock('src/services/vehicleInspectionRecordService', () => ({ getDriverSupportStatus: jest.fn() }));

describe('DriverSupportNotice', () => {
  let container;
  const render = async (element) => {
    container = document.createElement('div');
    await act(async () => {
      ReactDOM.render(element, container);
      await Promise.resolve();
    });
    return container.textContent;
  };

  afterEach(() => {
    if (container) ReactDOM.unmountComponentAtNode(container);
    resetDriverSupportStatus();
    jest.clearAllMocks();
  });

  it('names the driver who gets the message when Driver Support is on', async () => {
    getDriverSupportStatus.mockResolvedValue({ enabled: true });
    expect(await render(<DriverSupportNotice driverName="Synthetic Driver" />))
      .toBe('เมื่อกดบันทึกผลการตรวจ ระบบจะส่งข้อความแจ้งเตือนรายการแก้ไขไปยังระบบ Driver Support ของ พขร. Synthetic Driver');
  });

  it('says nothing is sent when the vehicle has no regular driver', async () => {
    getDriverSupportStatus.mockResolvedValue({ enabled: true });
    expect(await render(<DriverSupportNotice driverName={null} />)).toContain('รถคันนี้ไม่มี พขร. ประจำรถ');
  });

  it('tells a passing correction that the done message goes out', async () => {
    getDriverSupportStatus.mockResolvedValue({ enabled: true });
    expect(await render(<DriverSupportNotice unknownDriver passed />))
      .toBe('เมื่อกดบันทึก ระบบจะส่งข้อความแจ้งว่ารายการแก้ไขเรียบร้อยแล้วไปยังระบบ Driver Support ของ พขร. ประจำรถคันนี้');
  });

  it('shows nothing while Driver Support is off or the status cannot load', async () => {
    getDriverSupportStatus.mockResolvedValue({ enabled: false });
    expect(await render(<DriverSupportNotice driverName="Synthetic Driver" />)).toBe('');
    ReactDOM.unmountComponentAtNode(container);
    resetDriverSupportStatus();
    getDriverSupportStatus.mockRejectedValue(new Error('down'));
    expect(await render(<DriverSupportNotice driverName="Synthetic Driver" />)).toBe('');
  });
});
