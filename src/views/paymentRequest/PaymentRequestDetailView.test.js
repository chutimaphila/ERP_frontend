/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { MemoryRouter, Route } from 'react-router-dom';
import {
  actOnPaymentRequest, getPaymentRequest, listAccountants, listPaymentRequests, savePaymentRequest,
  uploadPaymentRequestFile
} from 'src/services/paymentRequestService';
import { getUserSignature } from 'src/services/userSignatureService';
import PaymentRequestDetailView from './PaymentRequestDetailView';

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
const mockUser = { permissions: ['payment_request.use'] };
jest.mock('src/hooks/useNavigationProfile', () => () => ({ user: mockUser, profileReady: true }));
jest.mock('src/hooks/useCsrfToken', () => () => 'b'.repeat(64));
// stands in for the dropzone: one button that adds a synthetic PDF
jest.mock('./AttachmentsPanel', () => {
  const ReactForPanel = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ entries, onAdd, onRemove }) => ReactForPanel.createElement('div', null,
    ReactForPanel.createElement('button', {
      type: 'button', onClick: () => onAdd([{ name: 'quote.pdf', type: 'application/pdf', size: 9 }])
    }, 'add-file'),
    // eslint-disable-next-line react/prop-types
    entries.map((entry) => ReactForPanel.createElement('button', {
      type: 'button', key: entry.key, onClick: () => onRemove(entry)
    }, `remove ${entry.name}`)));
});
jest.mock('src/services/paymentRequestService', () => ({
  ...jest.requireActual('src/services/paymentRequestService'),
  actOnPaymentRequest: jest.fn(),
  getPaymentRequest: jest.fn(),
  listAccountants: jest.fn(),
  listPaymentRequests: jest.fn(),
  savePaymentRequest: jest.fn(),
  uploadPaymentRequestFile: jest.fn()
}));

// it measures the page, which jsdom cannot do
jest.mock('popper.js', () => function PopperMock() {
  this.destroy = () => {};
  this.update = () => {};
});

jest.mock('src/services/userSignatureService', () => ({ getUserSignature: jest.fn() }));

const CSRF = 'b'.repeat(64);
const SIGNATURE = 'data:image/png;base64,AAAA';
const NOTHING = {
  edit: false,
  submit: false,
  headApprove: false,
  review: false,
  return: false,
  approve: false,
  assign: false,
  complete: false
};
const request = (extra, can) => ({
  id: 7,
  requestNo: 'PR-2026-0007',
  status: 'draft',
  title: 'ค่าบูธ',
  dueDate: '2099-01-31',
  ownerName: 'ผู้เบิก ทดสอบ',
  ownerPosition: 'Staff',
  department: 'Marketing',
  expenseType: 'internal',
  expenseTypeOther: null,
  payMethod: 'cash',
  bankName: null,
  accountName: null,
  accountNumber: null,
  reviewerName: null,
  approverName: null,
  accountantName: null,
  items: [{
    description: 'ค่าเช่า', quantity: '1.00', unitPrice: '45000.00', amount: '45000.00', remark: null
  }],
  files: [{
    id: 70, name: 'old.pdf', mimeType: 'application/pdf', size: 9
  }],
  log: [],
  ...extra,
  can: { ...NOTHING, ...can }
});

describe('PaymentRequestDetailView', () => {
  let container;

  const flush = () => act(async () => {
    for (let turn = 0; turn < 12; turn += 1) {
      await Promise.resolve(); // eslint-disable-line no-await-in-loop
    }
  });
  const open = async (id) => {
    act(() => {
      ReactDOM.render(
        <MemoryRouter initialEntries={[`/app/account/payment-requests/${id}`]}>
          <Route
            path="/app/account/payment-requests/:requestId"
            render={({ location }) => (
              <>
                <i data-path>{location.pathname}</i>
                <PaymentRequestDetailView />
              </>
            )}
          />
        </MemoryRouter>,
        container
      );
    });
    await flush();
  };
  const button = (text) => (
    Array.from(container.querySelectorAll('button')).find((node) => node.textContent === text)
  );
  const press = async (text) => {
    act(() => { button(text).dispatchEvent(new MouseEvent('click', { bubbles: true })); });
    await flush();
  };
  const type = (selector, value) => act(() => {
    Simulate.change(container.querySelector(selector), { target: { value } });
  });

  beforeEach(() => {
    [actOnPaymentRequest, getPaymentRequest, listAccountants, listPaymentRequests,
      savePaymentRequest, uploadPaymentRequestFile].forEach((mock) => mock.mockReset());
    getUserSignature.mockReset().mockResolvedValue({
      hasSignature: true, signatureImage: SIGNATURE, signatureName: 'ผู้เบิก ลงชื่อ'
    });
    savePaymentRequest.mockResolvedValue({ id: 7 });
    actOnPaymentRequest.mockResolvedValue({});
    uploadPaymentRequestFile.mockResolvedValue({
      id: 71, name: 'quote.pdf', mimeType: 'application/pdf', size: 9
    });
    container = document.createElement('div');
    document.body.appendChild(container);
  });

  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('creates a draft once, uploads its files and moves to its own address', async () => {
    listPaymentRequests.mockResolvedValue({
      viewer: {
        name: 'ผู้เบิก ทดสอบ', position: 'Staff', department: 'Marketing', duties: []
      },
      requests: []
    });
    getPaymentRequest.mockResolvedValue(request({}, { edit: true, submit: true }));
    await open('new');
    type('#payment-request-title', 'ค่าบูธ');
    await press('ไฟล์แนบ (0)');
    await press('add-file');

    uploadPaymentRequestFile.mockRejectedValueOnce(new Error('offline'));
    await press('บันทึกร่าง');
    expect(container.textContent).toContain('ระบบใบเบิกเงินไม่พร้อมใช้งาน');
    expect(savePaymentRequest).toHaveBeenCalledTimes(1);
    expect(savePaymentRequest.mock.calls[0][0]).toMatchObject({ title: 'ค่าบูธ' });
    expect(savePaymentRequest.mock.calls[0][0].id).toBeUndefined();

    await press('บันทึกร่าง');
    expect(savePaymentRequest).toHaveBeenCalledTimes(2);
    expect(savePaymentRequest.mock.calls[1][0].id).toBe(7); // the retry updates, no second draft
    expect(uploadPaymentRequestFile).toHaveBeenLastCalledWith(7, expect.objectContaining({ name: 'quote.pdf' }), CSRF);
    expect(container.querySelector('[data-path]').textContent).toBe('/app/account/payment-requests/7');
    expect(container.textContent).toContain('PR-2026-0007');
  });

  it('does not send without a file', async () => {
    getPaymentRequest.mockResolvedValue(request({ files: [] }, { edit: true, submit: true }));
    await open(7);
    await press('ส่งคำขอ');
    expect(container.textContent).toContain('แนบไฟล์อย่างน้อย 1 ไฟล์ก่อนส่งคำขอ');
    expect(actOnPaymentRequest).not.toHaveBeenCalled();
  });

  it('sends an unchanged draft with its note, without saving it again', async () => {
    getPaymentRequest.mockResolvedValue(request({}, { edit: true, submit: true }));
    await open(7);
    type('#payment-request-note', 'ด่วน');
    await press('ส่งคำขอ');
    expect(container.textContent).toContain('ใส่ลายเซ็นผู้เบิกเงินก่อนส่ง'); // the stored one is not used by itself
    expect(actOnPaymentRequest).not.toHaveBeenCalled();
    await press('ใช้ลายเซ็นที่บันทึกไว้');
    await press('ส่งคำขอ');
    expect(savePaymentRequest).not.toHaveBeenCalled();
    expect(actOnPaymentRequest).toHaveBeenCalledWith({
      id: 7, action: 'submit', note: 'ด่วน', signature: SIGNATURE, signatureName: 'ผู้เบิก ลงชื่อ'
    }, CSRF);
  });

  it('makes the director choose an accountant to approve, but not to return', async () => {
    listAccountants.mockResolvedValue([{ userId: 30, name: 'บัญชี ทดสอบ', position: null }]);
    getPaymentRequest.mockResolvedValue(request({ status: 'reviewed', reviewerName: 'ผู้ตรวจ ทดสอบ' }, { approve: true, return: true }));
    await open(7);
    expect(container.querySelector('#payment-request-title')).toBeNull(); // read only
    await press('อนุมัติและส่งต่อ');
    expect(container.textContent).toContain('เลือกผู้รับผิดชอบแผนกบัญชีก่อนอนุมัติ');
    expect(actOnPaymentRequest).not.toHaveBeenCalled();
    await press('ไม่อนุมัติ ส่งกลับผู้เบิก');
    expect(container.textContent).toContain('ใส่เหตุผลในช่องหมายเหตุก่อนส่งกลับ');
    expect(actOnPaymentRequest).not.toHaveBeenCalled();
    type('#payment-request-note', 'เกินงบ');
    await press('ไม่อนุมัติ ส่งกลับผู้เบิก');
    expect(actOnPaymentRequest).toHaveBeenCalledWith({ id: 7, action: 'return', note: 'เกินงบ' }, CSRF);
  });

  it('lets the head approve what they are named for, without editing it', async () => {
    getPaymentRequest.mockResolvedValue(request(
      { status: 'waiting_head', waitingFor: ['หัวหน้า ทดสอบ'] }, { headApprove: true, return: true }
    ));
    await open(7);
    expect(container.textContent).toContain('รอหัวหน้าแผนกอนุมัติ');
    expect(container.textContent).toContain('หัวหน้า ทดสอบ');
    expect(container.querySelector('#payment-request-title')).toBeNull();
    await press('อนุมัติ');
    expect(savePaymentRequest).not.toHaveBeenCalled();
    expect(actOnPaymentRequest).toHaveBeenCalledWith({ id: 7, action: 'head_approve', note: '' }, CSRF);
  });

  it('lets the reviewer pass it on or send it back, without editing it', async () => {
    // the date has passed while the request waited: that must not block the reviewer
    getPaymentRequest.mockResolvedValue(request({ status: 'submitted', dueDate: '2020-01-31' }, { review: true, return: true }));
    await open(7);
    expect(container.querySelector('#payment-request-title')).toBeNull();
    expect(button('บันทึกการแก้ไข')).toBeUndefined();
    expect(button('ส่งกลับผู้เบิก')).toBeDefined();
    await press('ตรวจสอบแล้ว ส่งอนุมัติ');
    expect(container.textContent).toContain('ใส่ลายเซ็นผู้ตรวจสอบ (แผนกบัญชี)ก่อนส่ง');
    expect(actOnPaymentRequest).not.toHaveBeenCalled();
    await press('ใช้ลายเซ็นที่บันทึกไว้');
    await press('ตรวจสอบแล้ว ส่งอนุมัติ');
    expect(savePaymentRequest).not.toHaveBeenCalled();
    expect(actOnPaymentRequest).toHaveBeenCalledWith({
      id: 7, action: 'review', note: '', signature: SIGNATURE, signatureName: 'ผู้เบิก ลงชื่อ'
    }, CSRF);
  });

  it('lets the director hand an approved request to another accountant', async () => {
    listAccountants.mockResolvedValue([{ userId: 31, name: 'บัญชี สอง', position: null }]);
    getPaymentRequest.mockResolvedValue(request({ status: 'approved', accountantName: 'บัญชี ทดสอบ' }, { assign: true }));
    await open(7);
    expect(button('เปลี่ยนผู้รับผิดชอบ').disabled).toBe(true);
    expect(button('ทำรายการสำเร็จ')).toBeUndefined();
    act(() => { Simulate.mouseDown(document.querySelector('#payment-request-accountant'), { button: 0 }); });
    act(() => { Simulate.click(document.querySelector('li[role="option"]')); });
    await press('เปลี่ยนผู้รับผิดชอบ');
    expect(actOnPaymentRequest).toHaveBeenCalledWith({
      id: 7, action: 'assign', note: '', accountantId: 31
    }, CSRF);
  });

  it('tells the owner why the request came back', async () => {
    getPaymentRequest.mockResolvedValue(request({
      status: 'returned',
      log: [{
        action: 'return', note: 'ไม่มีใบเสร็จ', changes: [], actorName: 'ผู้ตรวจ ทดสอบ', createdAt: '2026-12-27 09:05:00'
      }]
    }, { edit: true, submit: true }));
    await open('7');
    expect(container.textContent).toContain('ผู้ตรวจ ทดสอบ ส่งกลับให้แก้ไข: ไม่มีใบเสร็จ');
  });

  it('does not offer the accountant to hand the work on, even with that right', async () => {
    listAccountants.mockResolvedValue([]);
    getPaymentRequest.mockResolvedValue(request({ status: 'approved' }, { assign: true, complete: true }));
    await open('7');
    expect(container.querySelector('#payment-request-accountant')).toBeNull();
    expect(container.querySelector('#payment-request-pvNo')).not.toBeNull();
    expect(container.textContent).not.toContain('ผู้รับผิดชอบคนใหม่');
    expect(container.textContent).not.toContain('เปลี่ยนผู้รับผิดชอบ');
  });

  it('saves the owner\'s edits before sending it again', async () => {
    getPaymentRequest.mockResolvedValue(request({ status: 'returned' }, { edit: true, submit: true }));
    await open(7);
    type('#payment-request-title', 'ค่าบูธ (แก้)');
    await press('ไฟล์แนบ (1)');
    await press('add-file');
    await press('remove old.pdf');
    await press('ใช้ลายเซ็นที่บันทึกไว้');
    await press('ส่งคำขออีกครั้ง');
    expect(savePaymentRequest).toHaveBeenCalledWith(
      expect.objectContaining({ id: 7, title: 'ค่าบูธ (แก้)', removeFileIds: [70] }), CSRF
    );
    expect(actOnPaymentRequest).toHaveBeenCalledWith({
      id: 7, action: 'submit', note: '', signature: SIGNATURE, signatureName: 'ผู้เบิก ลงชื่อ'
    }, CSRF);
  });

  it('lets the accountant send it back with a reason instead of editing it', async () => {
    getPaymentRequest.mockResolvedValue(request({ status: 'approved' }, { return: true, complete: true }));
    await open(7);
    expect(container.querySelector('#payment-request-title')).toBeNull();
    await press('ส่งกลับผู้เบิก');
    expect(container.textContent).toContain('ใส่เหตุผลในช่องหมายเหตุก่อนส่งกลับ');
    type('#payment-request-note', 'เลขบัญชีผิด');
    await press('ส่งกลับผู้เบิก');
    expect(savePaymentRequest).not.toHaveBeenCalled();
    expect(actOnPaymentRequest).toHaveBeenCalledWith({ id: 7, action: 'return', note: 'เลขบัญชีผิด' }, CSRF);
  });

  it('completes only after the accountant enters the amount paid', async () => {
    getPaymentRequest.mockResolvedValue(request({ status: 'processing' }, { complete: true }));
    await open(7);
    expect(container.textContent).toContain('ยอดสุทธิที่ต้องจ่าย'); // cash
    expect(button('ทำรายการสำเร็จ').disabled).toBe(true);
    type('#payment-request-pvNo', 'PV-69/001');
    type('#payment-request-paidAmount', '0');
    expect(button('ทำรายการสำเร็จ').disabled).toBe(true);
    type('#payment-request-paidAmount', '44,000');
    expect(container.textContent).toContain('ไม่ตรงกับยอดในใบ 45,000.00 บาท');
    expect(button('ทำรายการสำเร็จ').disabled).toBe(true); // a different amount needs a note
    type('#payment-request-note', '  ');
    expect(button('ทำรายการสำเร็จ').disabled).toBe(true);
    type('#payment-request-paidAmount', '45,000');
    expect(button('ทำรายการสำเร็จ').disabled).toBe(false);
    type('#payment-request-pvNo', ' ');
    expect(button('ทำรายการสำเร็จ').disabled).toBe(true); // the PV number is required
    type('#payment-request-pvNo', 'PV-69/001');
    type('#payment-request-paidAmount', '44,000');
    type('#payment-request-note', 'หักภาษี');
    await press('ทำรายการสำเร็จ');
    expect(actOnPaymentRequest).toHaveBeenCalledWith({
      id: 7, action: 'complete', note: 'หักภาษี', paidAmount: '44000', whtRate: '0', pvNo: 'PV-69/001'
    }, CSRF);
  });

  it('fills in the amount after withholding tax, and lets the accountant correct it', async () => {
    getPaymentRequest.mockResolvedValue(request({ status: 'approved' }, { complete: true }));
    await open(7);
    const paid = () => container.querySelector('#payment-request-paidAmount').value;
    expect(paid()).toBe('45,000.00');
    expect(container.textContent).toContain('ถ้าแก้ไขยอด ต้องใส่หมายเหตุทุกครั้ง');
    type('#payment-request-pvNo', 'PV-1');
    const tick = (value) => act(() => {
      Simulate.change(container.querySelector(`input[type="radio"][value="${value}"]`), { target: { value, checked: true } });
    });
    tick('3');
    expect(paid()).toBe('43,650.00');
    expect(container.textContent).toContain('หัก ณ ที่จ่าย 3%-1,350.00 บาท');
    expect(button('ทำรายการสำเร็จ').disabled).toBe(false); // the calculated amount needs no note
    type('#payment-request-paidAmount', '45,001');
    expect(container.textContent).toContain('ต้องไม่เกินยอดในใบ');
    expect(button('ทำรายการสำเร็จ').disabled).toBe(true);
    type('#payment-request-paidAmount', '43,738.32');
    expect(container.textContent).toContain('หัก ณ ที่จ่าย 3%-1,261.68 บาท');
    expect(container.textContent).toContain('ไม่ตรงกับยอดที่คำนวณ 43,650.00 บาท');
    expect(container.textContent).toContain('แก้ไขยอดสุทธิแล้ว ต้องใส่หมายเหตุ');
    expect(button('ทำรายการสำเร็จ').disabled).toBe(true);
    await press('ใช้ยอดที่คำนวณ');
    expect(paid()).toBe('43,650.00');
    tick('other');
    expect(paid()).toBe('45,000.00');
    expect(button('ทำรายการสำเร็จ').disabled).toBe(true); // no percent typed yet
    type('#payment-request-whtRate', '1.5');
    expect(paid()).toBe('44,325.00');
    await press('ทำรายการสำเร็จ');
    expect(actOnPaymentRequest).toHaveBeenCalledWith({
      id: 7, action: 'complete', note: '', paidAmount: '44325.00', whtRate: '1.5', pvNo: 'PV-1'
    }, CSRF);
  });

  it('opens the bank list on the first focus, also when a bank is already filled in', async () => {
    getPaymentRequest.mockResolvedValue(request({
      payMethod: 'transfer', bankName: 'ธนาคารกรุงไทย', accountName: 'ผู้รับ ทดสอบ', accountNumber: '0001234567'
    }, { edit: true, submit: true }));
    await open(7);
    act(() => { container.querySelector('#payment-request-bankName').focus(); });
    expect(document.body.querySelectorAll('[role="option"]').length).toBeGreaterThan(1);
  });

  it('shows a line for each signer, with the name and date under it', async () => {
    getPaymentRequest.mockResolvedValue(request({
      status: 'submitted',
      signatures: {
        owner: { image: SIGNATURE, name: 'ผู้เบิก ลงชื่อ', signedAt: '2026-12-29 09:05:00' }, reviewer: null, approver: null
      }
    }));
    await open(7);
    expect(container.querySelector('img[alt="ลายเซ็นผู้เบิกเงิน"]').getAttribute('src')).toBe(SIGNATURE);
    expect(container.textContent).toMatch(/ผู้เบิก ลงชื่อวันที่ 29 .* 09:05 น\.ผู้ตรวจสอบ \(แผนกบัญชี\)วันที่ \.+ผู้อนุมัติวันที่ \.+/);
    expect(getUserSignature).not.toHaveBeenCalled(); // nothing to sign here
  });

  it('shows the log and no buttons to the rest of the department', async () => {
    getPaymentRequest.mockResolvedValue(request({
      status: 'processing',
      accountantName: 'บัญชี ทดสอบ',
      log: [
        {
          action: 'submit', note: 'ด่วน', changes: [], actorName: 'ผู้เบิก ทดสอบ', createdAt: '2026-12-27 09:05:00'
        },
        {
          action: 'edit',
          note: null,
          changes: [{ field: 'total', before: '51500.00', after: '45000.00' }],
          actorName: 'บัญชี ทดสอบ',
          createdAt: '2026-12-27 10:05:00'
        }
      ]
    }));
    await open(7);
    expect(container.textContent).toContain('หมายเหตุ: ด่วน');
    expect(container.textContent).toContain('ยอดรวม: 51,500.00 บาท → 45,000.00 บาท');
    ['บันทึกร่าง', 'บันทึกการแก้ไข', 'ส่งคำขอ', 'ทำรายการสำเร็จ', 'ส่งกลับผู้เบิก'].forEach((text) => expect(button(text)).toBeUndefined());
  });
});
