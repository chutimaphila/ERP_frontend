/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { deleteUserSignature, getUserSignature, saveUserSignature } from 'src/services/userSignatureService';
import RequestSignature from './RequestSignature';

const OLD = 'data:image/png;base64,AAAA';
const DRAWN = 'data:image/png;base64,BBBB';
const PHOTO = 'data:image/jpeg;base64,CCCC';

/* eslint-disable react/prop-types */
jest.mock('src/components/HandwrittenSignatureDialog', () => ({ open, onConfirm, onClose }) => (
  open ? <button type="button" onClick={() => { onConfirm('data:image/png;base64,BBBB'); onClose(); }}>draw</button> : null
));
jest.mock('src/components/DocumentScanner/DocumentScannerDialog', () => ({ open, onConfirm, onClose }) => (
  open ? <button type="button" onClick={() => { onConfirm({ dataUri: 'data:image/jpeg;base64,CCCC' }); onClose(); }}>photo</button> : null
));
/* eslint-enable react/prop-types */
jest.mock('src/hooks/useCsrfToken', () => () => 'token');
jest.mock('src/services/userSignatureService', () => ({
  getUserSignature: jest.fn(), saveUserSignature: jest.fn(), deleteUserSignature: jest.fn()
}));

describe('RequestSignature', () => {
  let container;
  let value;

  const render = () => {
    ReactDOM.render(
      <RequestSignature
        value={value}
        label="ลายเซ็นผู้เบิกเงิน"
        ownerName="ผู้เบิก ทดสอบ"
        disabled={false}
        onChange={(next) => { value = next; render(); }}
      />, container
    );
  };
  const flush = () => act(async () => {
    for (let turn = 0; turn < 12; turn += 1) {
      await Promise.resolve(); // eslint-disable-line no-await-in-loop
    }
  });
  const open = async () => { act(() => { render(); }); await flush(); };
  const button = (text) => (
    Array.from(document.body.querySelectorAll('button')).find((node) => node.textContent === text)
  );
  const press = async (text) => {
    act(() => { button(text).dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await flush();
  };
  const typeName = (name) => act(() => {
    Simulate.change(container.querySelector('#payment-request-signatureName'), { target: { value: name } });
  });

  beforeEach(() => {
    value = null;
    getUserSignature.mockReset().mockResolvedValue({
      hasSignature: true, signatureImage: OLD, signatureName: 'ชื่อเดิม ทดสอบ'
    });
    saveUserSignature.mockReset().mockResolvedValue({ saved: true });
    deleteUserSignature.mockReset().mockResolvedValue({ deleted: true });
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    act(() => { ReactDOM.unmountComponentAtNode(container); });
    container.remove();
  });

  it('uses the stored signature only after a click, and can take it off', async () => {
    await open();
    expect(value).toBe(null);
    expect(container.textContent).toContain('ชื่อเดิม ทดสอบ');
    await press('ใช้ลายเซ็นที่บันทึกไว้');
    expect(value).toEqual({ image: OLD, name: 'ชื่อเดิม ทดสอบ' });
    await press('นำลายเซ็นออกจากเอกสาร');
    expect(value).toBe(null);
  });

  it('changes the signature and its name, and stores both', async () => {
    await open();
    await press('เปลี่ยนลายเซ็น');
    expect(container.textContent).toContain('ลายเซ็นเดิมจะถูกลบและแทนที่');
    expect(button('บันทึกและใช้ลายเซ็น').disabled).toBe(true);
    await press('เซ็นด้วยมือ');
    await press('draw');
    typeName(' ');
    expect(button('บันทึกและใช้ลายเซ็น').disabled).toBe(true);
    typeName(' ชื่อใหม่ ทดสอบ ');
    await press('บันทึกและใช้ลายเซ็น');
    expect(saveUserSignature).toHaveBeenCalledWith({ signature_name: 'ชื่อใหม่ ทดสอบ', signature_image: DRAWN }, 'token');
    expect(value).toEqual({ image: DRAWN, name: 'ชื่อใหม่ ทดสอบ' });
    expect(container.textContent).toContain('ใช้กับใบเบิกนี้แล้ว');
  });

  it('keeps the old signature when the change is cancelled or cannot be stored', async () => {
    saveUserSignature.mockRejectedValue({ response: { status: 500 } });
    await open();
    await press('เปลี่ยนลายเซ็น');
    await press('เซ็นด้วยมือ');
    await press('draw');
    await press('บันทึกและใช้ลายเซ็น');
    expect(container.textContent).toContain('บริการลายเซ็นขัดข้อง');
    expect(value).toBe(null);
    await press('ยกเลิกการเปลี่ยนลายเซ็น');
    expect(container.querySelector('img').getAttribute('src')).toBe(OLD);
  });

  it('uses a picture for this request only, without storing it', async () => {
    getUserSignature.mockResolvedValue({ hasSignature: false, signatureImage: null, signatureName: '' });
    await open();
    expect(container.querySelector('#payment-request-signatureName').value).toBe('ผู้เบิก ทดสอบ');
    await press('เพิ่มรูปภาพลายเซ็น');
    await press('photo');
    act(() => { container.querySelector('input[type="checkbox"]').click(); });
    await press('ใช้ลายเซ็นครั้งนี้');
    expect(saveUserSignature).not.toHaveBeenCalled();
    expect(value).toEqual({ image: PHOTO, name: 'ผู้เบิก ทดสอบ' });
    await press('นำลายเซ็นออกจากเอกสาร');
    expect(button('เซ็นด้วยมือ')).toBeTruthy(); // never an empty panel
  });

  it('still lets them sign when the stored signature cannot be read', async () => {
    getUserSignature.mockRejectedValue(new Error('offline'));
    await open();
    expect(button('ลองอีกครั้ง')).toBeTruthy();
    await press('เซ็นด้วยมือ');
    await press('draw');
    await press('ใช้ลายเซ็นครั้งนี้');
    expect(value).toEqual({ image: DRAWN, name: 'ผู้เบิก ทดสอบ' });
  });

  it('deletes the stored signature after a question, also from this request', async () => {
    await open();
    await press('ใช้ลายเซ็นที่บันทึกไว้');
    await press('ลบลายเซ็นที่บันทึกไว้');
    expect(deleteUserSignature).not.toHaveBeenCalled();
    await press('ยืนยันลบ');
    expect(deleteUserSignature).toHaveBeenCalledWith('token');
    expect(value).toBe(null);
  });
});
