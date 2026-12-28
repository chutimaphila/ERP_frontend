/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import AccountBalanceOutlinedIcon from '@material-ui/icons/AccountBalanceOutlined';
import {
  deletePayee, getPayeeHistory, listPayees, savePayee
} from 'src/services/paymentRequestService';
import PayeeView, { matchesSearch } from './index';

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
let mockUser;
jest.mock('src/hooks/useNavigationProfile', () => () => ({ user: mockUser, profileReady: true }));
jest.mock('src/hooks/useCsrfToken', () => () => 'b'.repeat(64));
jest.mock('src/services/paymentRequestService', () => ({
  ...jest.requireActual('src/services/paymentRequestService'),
  deletePayee: jest.fn(),
  getPayeeHistory: jest.fn(),
  listPayees: jest.fn(),
  savePayee: jest.fn()
}));

const CSRF = 'b'.repeat(64);
const vehicle = (vehicleId, account = null) => ({
  vehicleId, code: `T-${vehicleId}`, type: 'รถบัส', plate: `10-000${vehicleId}`, province: 'ระยอง', ownerName: `เจ้าของ ${vehicleId}`, account
});
const ACCOUNT = {
  bankName: 'ธนาคารทดสอบ', accountName: 'ผู้รับ ทดสอบ', accountNumber: '0001234567', updatedByName: 'บัญชี ทดสอบ', updatedAt: '2026-12-28 10:00:00', ownerChanged: true, savedOwnerName: 'เจ้าของเก่า'
};

describe('PayeeView', () => {
  let container;
  const open = () => act(async () => {
    ReactDOM.render(<PayeeView module={{ icon: AccountBalanceOutlinedIcon, sectionTitle: 'ACCOUNT', title: 'ข้อมูลผู้รับเงิน' }} />, container);
  });
  const button = (text) => Array.from(document.querySelectorAll('button')).filter((node) => node.textContent === text).pop();
  const press = (text) => act(async () => { Simulate.click(button(text)); });
  const type = (selector, value) => act(() => {
    Simulate.change(document.querySelector(selector), { target: { value } });
  });
  const submit = () => act(async () => { Simulate.submit(document.querySelector('form')); });

  beforeEach(() => {
    mockUser = { permissions: ['payee.read', 'payee.write'] };
    listPayees.mockReset().mockResolvedValue([vehicle(1, ACCOUNT), vehicle(2)]);
    savePayee.mockReset().mockResolvedValue({ saved: true });
    deletePayee.mockReset().mockResolvedValue({ deleted: true });
    getPayeeHistory.mockReset();
    // the bank list positions itself with a Range, which this jsdom does not have
    document.createRange = () => ({
      setStart: () => {}, setEnd: () => {}, commonAncestorContainer: document.body
    });
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('loads nothing without payee.read', async () => {
    mockUser = { permissions: ['vehicle.read'] };
    await open();
    expect(listPayees).not.toHaveBeenCalled();
    expect(container.textContent).toContain('ไม่มีสิทธิ์ดูข้อมูลผู้รับเงิน');
  });

  it('lists every vehicle and gives a reader the history only', async () => {
    mockUser = { permissions: ['payee.read'] };
    getPayeeHistory.mockResolvedValue([{
      id: 1, action: 'update', actorName: 'บัญชี ทดสอบ', createdAt: '2026-12-28 10:00:00', changes: [{ field: 'account_number', before: '111111', after: '0001234567' }]
    }]);
    await open();
    expect(container.textContent).toContain('ข้อมูลผู้รับเงิน (เจ้าของรถ)');
    expect(container.textContent).toContain('ยังไม่มีข้อมูล');
    expect(container.textContent).toContain('เจ้าของเปลี่ยน ตรวจบัญชี');
    ['เพิ่ม', 'แก้ไข', 'ลบ'].forEach((text) => expect(button(text)).toBeUndefined());
    await press('ประวัติ');
    expect(getPayeeHistory).toHaveBeenCalledWith(2);
    expect(document.body.textContent).toContain('เลขที่บัญชี: 111111 → 0001234567');
  });

  it('refuses a malformed account number, then saves', async () => {
    await open();
    await press('เพิ่ม');
    type('#payee-bankName', 'ธนาคารทดสอบ');
    type('#payee-accountName', 'ผู้รับ สอง');
    type('#payee-accountNumber', '12ab');
    await submit();
    expect(savePayee).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('เลขบัญชีต้องเป็นตัวเลข 6-20 หลัก');
    type('#payee-accountNumber', '000-1-23456-7');
    await submit();
    expect(savePayee).toHaveBeenCalledWith({
      vehicleId: 2, bankName: 'ธนาคารทดสอบ', accountName: 'ผู้รับ สอง', accountNumber: '000-1-23456-7'
    }, CSRF);
    expect(container.textContent).toContain('บันทึกข้อมูลผู้รับเงินแล้ว');
    expect(listPayees).toHaveBeenCalledTimes(2);
  });

  it('asks before deleting and keeps the dialog open when it fails', async () => {
    deletePayee.mockRejectedValueOnce(new Error('offline'));
    await open();
    await press('ลบ');
    expect(deletePayee).not.toHaveBeenCalled();
    await press('ลบ');
    expect(document.body.textContent).toContain('ระบบไม่พร้อมใช้งาน');
    await press('ลบ');
    expect(deletePayee).toHaveBeenLastCalledWith(1, CSRF);
    expect(container.textContent).toContain('ลบข้อมูลผู้รับเงินแล้ว');
  });

  it('searches vehicles, owners and account numbers with or without dashes', () => {
    const row = vehicle(1, ACCOUNT);
    ['10-0001', 'เจ้าของ 1', 'ผู้รับ', '000-123', ' '].forEach((query) => expect(matchesSearch(row, query)).toBe(true));
    expect(matchesSearch(row, 'ไม่มี')).toBe(false);
    expect(matchesSearch(vehicle(2), '000-123')).toBe(false);
  });
});
