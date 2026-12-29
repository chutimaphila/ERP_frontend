/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import LockOutlinedIcon from '@material-ui/icons/LockOutlined';
import {
  changeUserAccount, listAccountStaff, listApprovers, listUserAccounts, saveAccountDuties,
  saveApprover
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
  changeUserAccount: jest.fn(),
  listAccountStaff: jest.fn(),
  listUserAccounts: jest.fn(),
  listApprovers: jest.fn(),
  saveApprover: jest.fn(),
  saveAccountDuties: jest.fn()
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
  let panel = 'account';
  const button = (text) => Array.from(document.querySelectorAll(`#access-panel-${panel} button, [role="dialog"] button`)).filter((node) => node.textContent === text).pop();
  const press = (text) => act(async () => { Simulate.click(button(text)); });
  const box = (label) => container.querySelector(`input[aria-label="${label}"]`);
  const tick = (label) => act(() => { Simulate.change(box(label)); });

  beforeEach(() => {
    mockUser = { permissions: ['op_access.manage'] };
    listAccountStaff.mockReset().mockResolvedValue([]);
    listApprovers.mockReset().mockResolvedValue({ canEdit: true, directors: [], departments: [] });
    listUserAccounts.mockReset().mockResolvedValue({
      roles: [], positions: [], users: [], deleted: []
    });
    changeUserAccount.mockReset().mockResolvedValue({ saved: true });
    saveApprover.mockReset().mockResolvedValue({ saved: true });
    saveAccountDuties.mockReset().mockResolvedValue({ saved: true });
    panel = 'account';
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('has its four tabs, and loads nothing without the permission', async () => {
    mockUser = { permissions: [] };
    await open();
    expect(Array.from(container.querySelectorAll('[role="tab"]')).map((tab) => tab.textContent))
      .toEqual(['จัดการ OP', 'จัดการ Account', 'ผู้ดูแลแผนก', 'ผู้ใช้งาน']);
    expect(container.textContent).toContain('ไม่มีสิทธิ์จัดการสิทธิ์พนักงาน');
    expect(listAccountStaff).not.toHaveBeenCalled();
    expect(listApprovers).not.toHaveBeenCalled();
    expect(listUserAccounts).not.toHaveBeenCalled();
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

  it('keeps the pay duty of someone who holds unpaid work', async () => {
    listAccountStaff.mockResolvedValue([
      person(1, { duties: ['pay'], openRequests: 3 }), person(2, { duties: ['pay'] }), person(3)
    ]);
    await open();
    expect(box('ผู้เตรียมจ่าย คน 1').disabled).toBe(true);
  });

  const approvers = (extra) => ({
    canEdit: true,
    directors: [{ userId: 20, name: 'กรรมการ ก', position: 'General Manager' }],
    departments: [
      {
        department: 'Operation', heads: [{ userId: 51, name: 'หัวหน้า ก', position: 'Assist Manager' }], standInUserId: null, directorUserId: 20, changedBy: 'กรรมการ ก', changedAt: '2026-12-28 09:05:00'
      },
      {
        department: 'Maintenance', heads: [], standInUserId: null, directorUserId: null, changedBy: null, changedAt: null
      }
    ],
    ...extra
  });
  const field = (id) => document.getElementById(id);

  it('lets a Managing Director choose a stand-in, and saves only that department', async () => {
    listApprovers.mockResolvedValue(approvers());
    await open();
    panel = 'approvers';
    expect(container.textContent).toContain('หัวหน้า ก (Assist Manager)');
    expect(container.textContent).toContain('ไม่มี (มีแต่ Staff)');
    expect(button('บันทึก').disabled).toBe(true);
    act(() => { Simulate.mouseDown(field('standInUserId-Maintenance'), { button: 0 }); });
    act(() => { Simulate.click(document.querySelectorAll('li[role="option"]')[2]); });
    await press('บันทึก');
    expect(saveApprover.mock.calls).toEqual([
      [{ department: 'Maintenance', standInUserId: 20, directorUserId: null }, CSRF]
    ]);
    expect(container.textContent).toContain('มีผลทันที');
  });

  it('lets a Managing Director skip the head step of a department', async () => {
    listApprovers.mockResolvedValue(approvers());
    await open();
    panel = 'approvers';
    act(() => { Simulate.mouseDown(field('standInUserId-Operation'), { button: 0 }); });
    const option = document.querySelectorAll('li[role="option"]')[1];
    expect(option.textContent).toBe('ไม่ต้องมี (ข้ามขั้นหัวหน้า)');
    act(() => { Simulate.click(option); });
    expect(field('standInUserId-Operation').textContent).toBe('ไม่ต้องมี (ข้ามขั้นหัวหน้า)');
    await press('บันทึก');
    expect(saveApprover.mock.calls).toEqual([
      [{ department: 'Operation', standInUserId: 0, directorUserId: 20 }, CSRF]
    ]);
  });

  it('shows the approvers read only to anyone else', async () => {
    listApprovers.mockResolvedValue(approvers({ canEdit: false }));
    await open();
    expect(container.textContent).toContain('เฉพาะ General Manager ที่เปลี่ยนได้');
    expect(field('standInUserId-Maintenance').className).toContain('Mui-disabled');
  });

  const account = (userId, extra) => ({
    userId, name: `คน ${userId}`, email: `u${userId}@example.test`, role: 'Operation', position: 'Staff', isSelf: false, openRequests: 0, changedBy: null, changedAt: null, ...extra
  });
  const accounts = (users, deleted = []) => ({
    roles: ['Account', 'Operation', 'Managing Director'], positions: ['Supervisor', 'Staff'], users, deleted
  });

  it('changes a position, and blocks holders of unpaid work and the last director', async () => {
    listUserAccounts.mockResolvedValue(accounts([
      account(1, { isSelf: true }), account(2, { role: 'Account', openRequests: 2 }),
      account(3, { role: 'Managing Director' }), account(4, { position: 'Senoir' })
    ]));
    await open();
    panel = 'users';
    expect(container.querySelector('button[aria-label="ลบบัญชี คน 1"]').disabled).toBe(true);
    expect(field('role-1').className).not.toContain('Mui-disabled');
    [2, 3].forEach((id) => {
      expect(container.querySelector(`button[aria-label="ลบบัญชี คน ${id}"]`).disabled).toBe(true);
      expect(field(`role-${id}`).className).toContain('Mui-disabled');
    });
    expect(field('position-1').className).not.toContain('Mui-disabled');
    expect(field('position-2').className).not.toContain('Mui-disabled');
    expect(field('position-4').textContent).toBe('Senoir');
    act(() => { Simulate.mouseDown(field('position-4'), { button: 0 }); });
    act(() => { Simulate.click(document.querySelectorAll('li[role="option"]')[1]); });
    await press('บันทึก');
    expect(changeUserAccount.mock.calls).toEqual([
      [{
        action: 'update', userId: 4, role: 'Operation', position: 'Supervisor'
      }, CSRF]
    ]);
  });

  it('asks before the own department changes, and saves the own account last', async () => {
    listUserAccounts.mockResolvedValue(accounts([account(1, { isSelf: true }), account(4)]));
    await open();
    panel = 'users';
    ['role-1', 'role-4'].forEach((id) => {
      act(() => { Simulate.mouseDown(field(id), { button: 0 }); });
      // the closed menu of the previous field stays in the page for a moment
      const menus = document.querySelectorAll('ul[role="listbox"]');
      act(() => { Simulate.click(menus[menus.length - 1].querySelector('li')); });
    });
    await press('บันทึก');
    expect(changeUserAccount).not.toHaveBeenCalled();
    await press('เปลี่ยนแผนก');
    expect(changeUserAccount.mock.calls.map(([{ userId, role }]) => [userId, role]))
      .toEqual([[4, 'Account'], [1, 'Account']]);
  });

  it('asks before deleting, and restores', async () => {
    const gone = {
      logId: 9, name: 'คน 5', email: 'u5@example.test', role: 'Operation', position: 'Staff', deletedBy: 'กรรมการ ก', deletedAt: '2026-12-28 09:05:00'
    };
    listUserAccounts.mockResolvedValueOnce(accounts([account(5)]))
      .mockResolvedValue(accounts([], [gone]));
    await open();
    panel = 'users';
    act(() => { Simulate.click(container.querySelector('button[aria-label="ลบบัญชี คน 5"]')); });
    expect(changeUserAccount).not.toHaveBeenCalled();
    await press('ลบบัญชี');
    expect(changeUserAccount).toHaveBeenLastCalledWith({ action: 'delete', userId: 5 }, CSRF);
    expect(container.textContent).toContain('บัญชีที่ลบแล้ว');
    await press('กู้คืน');
    expect(changeUserAccount).toHaveBeenLastCalledWith({ action: 'restore', logId: 9 }, CSRF);
  });
});
