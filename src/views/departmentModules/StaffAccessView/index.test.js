/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import LockOutlinedIcon from '@material-ui/icons/LockOutlined';
import {
  listAccountStaff, saveAccountDuties, transferAccountWork
} from 'src/services/paymentRequestService';
import StaffAccessView from './index';

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
let mockUser;
jest.mock('src/hooks/useNavigationProfile', () => () => ({ user: mockUser, profileReady: true }));
jest.mock('src/hooks/useCsrfToken', () => () => 'b'.repeat(64));
jest.mock('../OpAccessView', () => () => 'OP panel');
jest.mock('src/services/paymentRequestService', () => ({
  ...jest.requireActual('src/services/paymentRequestService'),
  listAccountStaff: jest.fn(),
  saveAccountDuties: jest.fn(),
  transferAccountWork: jest.fn()
}));

const CSRF = 'b'.repeat(64);
const person = (userId, extra) => ({
  userId, name: `คน ${userId}`, position: 'Staff', inDepartment: true, duties: [], openRequests: 0, ...extra
});

describe('StaffAccessView', () => {
  let container;
  const open = () => act(async () => {
    ReactDOM.render(<StaffAccessView module={{ icon: LockOutlinedIcon, sectionTitle: 'MANAGING DIRECTOR', title: 'จัดการสิทธิ์พนักงาน' }} />, container);
  });
  const button = (text) => Array.from(document.querySelectorAll('button')).filter((node) => node.textContent === text).pop();
  const press = (text) => act(async () => { Simulate.click(button(text)); });
  const box = (label) => container.querySelector(`input[aria-label="${label}"]`);
  const tick = (label) => act(() => { Simulate.change(box(label)); });

  beforeEach(() => {
    mockUser = { permissions: ['op_access.manage'] };
    listAccountStaff.mockReset();
    saveAccountDuties.mockReset().mockResolvedValue({ saved: true });
    transferAccountWork.mockReset().mockResolvedValue({ transferred: 3 });
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('has an OP and an Account tab, and loads nothing without the permission', async () => {
    mockUser = { permissions: [] };
    await open();
    expect(Array.from(container.querySelectorAll('[role="tab"]')).map((tab) => tab.textContent))
      .toEqual(['จัดการ OP', 'จัดการ Account']);
    expect(container.textContent).toContain('ไม่มีสิทธิ์จัดการสิทธิ์พนักงาน');
    expect(listAccountStaff).not.toHaveBeenCalled();
  });

  it('saves only the people that changed, and warns while nobody reviews', async () => {
    listAccountStaff.mockResolvedValueOnce([person(1, { duties: ['pay'] }), person(2)])
      .mockResolvedValue([person(1, { duties: ['pay'] }), person(2, { duties: ['review', 'spending'] })]);
    await open();
    expect(container.textContent).toContain('ยังไม่มีผู้ตรวจทาน');
    expect(container.textContent).not.toContain('ยังไม่มีผู้เตรียมจ่าย');
    expect(button('บันทึก').disabled).toBe(true);
    tick('ตรวจทานใบเบิกเงิน คน 2');
    tick('ดูยอดรวมรายจ่าย คน 2');
    await press('บันทึก');
    expect(saveAccountDuties.mock.calls).toEqual([[{ userId: 2, duties: ['review', 'spending'] }, CSRF]]);
    expect(container.textContent).toContain('บันทึกสิทธิ์แล้ว');
    expect(container.textContent).not.toContain('ยังไม่มีผู้ตรวจทาน');
  });

  it('keeps an unsaved choice when the save fails', async () => {
    listAccountStaff.mockResolvedValue([person(1)]);
    saveAccountDuties.mockRejectedValue(new Error('offline'));
    await open();
    tick('ผู้เตรียมจ่าย คน 1');
    await press('บันทึก');
    expect(container.textContent).toContain('ระบบไม่พร้อมใช้งาน');
    expect(box('ผู้เตรียมจ่าย คน 1').checked).toBe(true);
    expect(button('บันทึก').disabled).toBe(false);
  });

  it('hands unpaid work over before the pay duty can be taken away', async () => {
    listAccountStaff.mockResolvedValue([
      person(1, { duties: ['pay'], openRequests: 3 }), person(2, { duties: ['pay'] }), person(3)
    ]);
    await open();
    expect(box('ผู้เตรียมจ่าย คน 1').disabled).toBe(true);
    await press('โอนงาน');
    expect(button('โอนงาน').disabled).toBe(true); // nobody chosen yet
    act(() => { Simulate.mouseDown(document.querySelector('#transfer-to'), { button: 0 }); });
    act(() => { Simulate.click(document.querySelector('li[role="option"]')); });
    await press('โอนงาน');
    expect(transferAccountWork).toHaveBeenCalledWith({ fromUserId: 1, toUserId: 2 }, CSRF);
    expect(container.textContent).toContain('โอน 3 ใบ จาก คน 1 ให้ คน 2 แล้ว');
  });
});
