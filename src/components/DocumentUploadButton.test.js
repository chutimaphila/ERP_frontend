/* global afterEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { replaceDocument } from 'src/services/driverService';
import DocumentUploadButton from './DocumentUploadButton';

jest.mock('src/services/driverService', () => ({ replaceDocument: jest.fn() }));
jest.mock('src/components/ActionFeedback', () => ({
  ...jest.requireActual('src/components/ActionFeedback'),
  useActionFeedback: () => ({ confirm: () => Promise.resolve(true), notify: global.uploadNotify })
}));

const token = 'a'.repeat(64);

describe('DocumentUploadButton', () => {
  afterEach(() => {
    document.body.innerHTML = '';
    jest.clearAllMocks();
  });

  async function pick(file, props = {}) {
    global.uploadNotify = jest.fn();
    const onUploaded = jest.fn();
    const container = document.createElement('div');
    document.body.appendChild(container);
    act(() => {
      ReactDOM.render(<DocumentUploadButton
        registry="employee"
        locator="abc"
        type="idcard"
        getCsrfToken={() => Promise.resolve(token)}
        onUploaded={onUploaded}
        {...props}
      />, container);
    });
    await act(async () => {
      Simulate.change(container.querySelector('input[type="file"]'), { target: { files: [file], value: '' } });
      await new Promise((resolve) => setTimeout(resolve, 0));
    });
    return { onUploaded, container };
  }

  it('uploads an accepted file, reports success and passes the new reference back', async () => {
    replaceDocument.mockResolvedValue('newref');
    const file = new File(['x'], 'a.pdf', { type: 'application/pdf' });
    const { onUploaded } = await pick(file);
    expect(replaceDocument).toHaveBeenCalledWith({
      registry: 'employee', locator: 'abc', type: 'idcard', file, csrfToken: token
    });
    expect(onUploaded).toHaveBeenCalledWith('idcard', 'newref');
    expect(global.uploadNotify).toHaveBeenCalledWith({ success: true, message: 'อัปโหลดเอกสารเรียบร้อยแล้ว' });
  });

  it('refuses a non-JPEG profile photo without calling the API and shows server errors', async () => {
    const { container } = await pick(new File(['x'], 'a.png', { type: 'image/png' }), { type: 'profile', imageOnly: true });
    expect(replaceDocument).not.toHaveBeenCalled();
    expect(container.textContent).toContain('เลือกไฟล์ JPG');
    document.body.innerHTML = '';
    replaceDocument.mockRejectedValue({ response: { status: 403 } });
    const denied = await pick(new File(['x'], 'a.pdf', { type: 'application/pdf' }));
    expect(denied.container.textContent).toContain('ไม่มีสิทธิ์อัปโหลดเอกสารนี้');
    expect(denied.onUploaded).not.toHaveBeenCalled();
  });
});
