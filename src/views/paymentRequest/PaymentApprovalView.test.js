/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import ReceiptOutlinedIcon from '@material-ui/icons/ReceiptOutlined';
import {
  actOnPaymentRequest, listAccountants, listPaymentRequests
} from 'src/services/paymentRequestService';
import PaymentApprovalView from './PaymentApprovalView';

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
const mockUser = { permissions: ['payment_request.use'] };
jest.mock('src/hooks/useNavigationProfile', () => () => ({ user: mockUser, profileReady: true }));
jest.mock('src/hooks/useCsrfToken', () => () => 'b'.repeat(64));
const mockNotify = jest.fn();
jest.mock('src/components/ActionFeedback', () => ({
  useActionFeedback: () => ({ notify: mockNotify })
}));
jest.mock('src/services/userSignatureService', () => ({
  getUserSignature: () => Promise.resolve({ hasSignature: true, signatureImage: 'data:image/png;base64,AAAA', signatureName: 'ผู้อนุมัติ ลงชื่อ' })
}));
jest.mock('src/services/paymentRequestService', () => ({
  ...jest.requireActual('src/services/paymentRequestService'),
  actOnPaymentRequest: jest.fn(),
  listAccountants: jest.fn(),
  listPaymentRequests: jest.fn()
}));

const CSRF = 'b'.repeat(64);
const row = (id, status, todo = true) => ({
  id, requestNo: `PR-2026-000${id}`, status, todo, title: `เรื่อง ${id}`, ownerName: 'ผู้เบิก ทดสอบ', department: id === 1 ? 'Safety' : 'Marketing', expenseType: 'internal', total: '1500.00', dueDate: '2099-01-31'
});

describe('PaymentApprovalView', () => {
  let container;
  const open = () => act(async () => {
    ReactDOM.render(<MemoryRouter><PaymentApprovalView module={{ icon: ReceiptOutlinedIcon, sectionTitle: 'MANAGING DIRECTOR', title: 'อนุมัติรายการเบิก' }} /></MemoryRouter>, container);
  });
  const buttons = (text) => Array.from(document.querySelectorAll('button')).filter((node) => node.textContent === text);
  const press = (node) => act(async () => { Simulate.click(node); });

  beforeEach(() => {
    mockNotify.mockReset();
    actOnPaymentRequest.mockReset().mockResolvedValue({});
    listAccountants.mockReset().mockResolvedValue([
      { userId: 30, name: 'บัญชี หนึ่ง', position: null }, { userId: 31, name: 'บัญชี สอง', position: null }
    ]);
    listPaymentRequests.mockReset().mockResolvedValue({
      viewer: { approves: true },
      requests: [row(1, 'reviewed'), row(2, 'waiting_head'), row(3, 'reviewed', false), row(4, 'returned')]
    });
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('approves one request at a time, only after choosing who pays', async () => {
    await open();
    ['เรื่อง 1', 'เรื่อง 2', 'Safety', 'Marketing'].forEach((text) => expect(container.textContent).toContain(text));
    ['เรื่อง 3', 'เรื่อง 4'].forEach((text) => expect(container.textContent).not.toContain(text));
    await press(buttons('อนุมัติ')[0]);
    expect(buttons('ยืนยันอนุมัติ')[0].disabled).toBe(true);
    act(() => { Simulate.mouseDown(document.querySelector('#payment-approval-accountant'), { button: 0 }); });
    await press(document.querySelectorAll('li[role="option"]')[1]);
    expect(buttons('ยืนยันอนุมัติ')[0].disabled).toBe(true); // not signed yet
    await press(buttons('ใช้ลายเซ็นที่บันทึกไว้')[0]);
    actOnPaymentRequest.mockRejectedValueOnce(Object.assign(new Error('late'), { code: 'CONFLICT' }));
    await press(buttons('ยืนยันอนุมัติ')[0]);
    expect(document.body.textContent).toContain('เปลี่ยนไปแล้ว');
    expect(mockNotify).not.toHaveBeenCalled();
    await press(buttons('ยืนยันอนุมัติ')[0]);
    expect(actOnPaymentRequest).toHaveBeenLastCalledWith({
      id: 1,
      note: '',
      action: 'approve',
      accountantId: 31,
      signature: 'data:image/png;base64,AAAA',
      signatureName: 'ผู้อนุมัติ ลงชื่อ'
    }, CSRF);
    expect(mockNotify).toHaveBeenCalledWith({ success: true, message: 'อนุมัติ PR-2026-0001 แล้ว' });
    expect(listPaymentRequests).toHaveBeenCalledTimes(2);
  });

  it('keeps what this user approved in a tab of its own, without the approve button', async () => {
    listPaymentRequests.mockResolvedValue({
      viewer: { approves: true },
      requests: [
        // approved as head, now waits for the same person as General Manager
        { ...row(1, 'reviewed'), approvedByMe: true },
        { ...row(3, 'done', false), approvedByMe: true },
        { ...row(4, 'approved', false), approvedByMe: false }
      ]
    });
    await open();
    const tabs = container.querySelectorAll('[role="tab"]');
    expect(Array.from(tabs).map((node) => node.textContent)).toEqual(['รายการที่ต้องอนุมัติ (1)', 'อนุมัติแล้ว (1)']);
    expect(container.textContent).toContain('เรื่อง 1');
    expect(container.textContent).not.toContain('เรื่อง 3');
    await press(tabs[1]);
    expect(container.textContent).toContain('เรื่อง 3');
    ['เรื่อง 1', 'เรื่อง 4'].forEach((text) => expect(container.textContent).not.toContain(text));
    expect(buttons('อนุมัติ')).toHaveLength(0);
    await press(tabs[0]); // the tab is remembered for the session
  });

  it('asks for no payer when standing in for a department head', async () => {
    await open();
    await press(buttons('อนุมัติ')[1]);
    expect(document.querySelector('#payment-approval-accountant')).toBeNull();
    expect(document.body.textContent).not.toContain('ลายเซ็น');
    await press(buttons('ยืนยันอนุมัติ')[0]);
    expect(actOnPaymentRequest).toHaveBeenCalledWith({ id: 2, note: '', action: 'head_approve' }, CSRF);
  });

  it('lists nothing for someone who does not approve', async () => {
    listPaymentRequests.mockResolvedValue({ viewer: { approves: false }, requests: [row(2, 'waiting_head')] });
    await open();
    expect(listAccountants).not.toHaveBeenCalled();
    expect(container.textContent).toContain('เมนูนี้สำหรับ General Manager');
    expect(buttons('อนุมัติ')).toHaveLength(0);
  });
});
