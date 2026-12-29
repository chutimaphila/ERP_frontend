/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import AccountBalanceOutlinedIcon from '@material-ui/icons/AccountBalanceOutlined';
import {
  deletePayee, getPayeeHistory, listPayeeDocuments, listPayees, savePayee, uploadPayeeDocument
} from 'src/services/paymentRequestService';
import { downloadWorkbook, workbookBlob } from 'src/utils/xlsxExport';
import PayeeView from './index';
import {
  matchesFilters, matchesSearch, MISSING, DEFAULT_FILTERS, sortForReview
} from './payeeFilters';

jest.mock('src/components/Page', () => {
  const ReactForPage = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ children }) => ReactForPage.createElement('div', null, children);
});
let mockUser;
jest.mock('src/hooks/useNavigationProfile', () => () => ({ user: mockUser, profileReady: true }));
const mockConfirm = jest.fn();
const mockNotify = jest.fn();
jest.mock('src/components/ActionFeedback', () => ({
  useActionFeedback: () => ({ confirm: mockConfirm, notify: mockNotify })
}));
jest.mock('src/utils/xlsxExport', () => ({
  downloadWorkbook: jest.fn(), workbookBlob: jest.fn(() => Promise.resolve('blob'))
}));
jest.mock('src/hooks/useCsrfToken', () => () => 'b'.repeat(64));
jest.mock('src/services/paymentRequestService', () => ({
  ...jest.requireActual('src/services/paymentRequestService'),
  deletePayee: jest.fn(),
  getPayeeHistory: jest.fn(),
  listPayeeDocuments: jest.fn(),
  listPayees: jest.fn(),
  savePayee: jest.fn(),
  uploadPayeeDocument: jest.fn()
}));

jest.mock('src/views/paymentRequest/AttachmentsPanel', () => {
  const ReactForPanel = jest.requireActual('react');
  // eslint-disable-next-line react/prop-types
  return ({ entries }) => entries.map(({ key, name, detail }) => ReactForPanel.createElement('p', { key }, `${name} | ${detail}`));
});

const CSRF = 'b'.repeat(64);
const vehicle = (vehicleId, account = null) => ({
  vehicleId, code: `T-${vehicleId}`, type: 'รถบัส', plate: `10-000${vehicleId}`, province: 'ระยอง', ownerName: `เจ้าของ ${vehicleId}`, companyOwned: vehicleId === 3, gps: vehicleId === 1 ? 'GPS ทดสอบ' : null, customerCode: 'C1', customerShortName: 'SYN', customerFullName: 'Synthetic Customer', account
});
const ACCOUNT = {
  bankName: 'ธนาคารทดสอบ', accountName: 'ผู้รับ ทดสอบ', accountNumber: '0001234567', branchCode: '0012', updatedByName: 'บัญชี ทดสอบ', updatedAt: '2026-12-28 10:00:00', ownerChanged: true, savedOwnerName: 'เจ้าของเก่า'
};

describe('PayeeView', () => {
  let container;
  const open = () => act(async () => {
    ReactDOM.render(<PayeeView module={{ icon: AccountBalanceOutlinedIcon, sectionTitle: 'ACCOUNT', title: 'ข้อมูลผู้รับเงิน' }} />, container);
  });
  const button = (text) => Array.from(document.querySelectorAll('button')).filter((node) => node.textContent === text).pop();
  const row = (index) => container.querySelectorAll('tbody tr')[index];
  const clickItem = (role, text) => act(async () => {
    Simulate.click(Array.from(document.querySelectorAll(`[role="${role}"]`)).filter((node) => node.textContent === text).pop());
  });
  const choose = async (index, text) => {
    act(() => { Simulate.click(row(index), { clientX: 5, clientY: 5 }); });
    await clickItem('menuitem', text);
  };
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
    mockConfirm.mockReset().mockResolvedValue(true);
    mockNotify.mockReset();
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
    expect(container.textContent).toContain('ข้อมูลผู้รับเงิน (เจ้าของรถประจำ)');
    expect(container.textContent).toContain('ยังไม่มีข้อมูล');
    expect(Array.from(container.querySelectorAll('th')).map((cell) => cell.textContent)).toEqual([
      '', 'เบอร์รถ /บริษัทที่วิ่งงาน', 'ทะเบียนรถ', 'GPS', 'เจ้าของ / ประเภทรถ', 'ธนาคาร', 'ชื่อบัญชี', 'เลขบัญชี', 'รหัสสาขา'
    ]);
    expect(row(0).textContent).toContain('00012345670012');
    expect(row(0).textContent).toContain('T-1SYN10-0001ระยองGPS ทดสอบเจ้าของ 1รถบัส');
    expect(container.textContent).toContain('เจ้าของเปลี่ยน ตรวจบัญชี');
    expect(button('เพิ่มบัญชี')).toBeUndefined();
    act(() => { Simulate.keyDown(row(1), { key: 'Enter' }); });
    const items = document.querySelectorAll('[role="menuitem"]');
    expect(Array.from(items).map((node) => node.textContent)).toEqual(['ดูประวัติ']);
    await act(async () => { Simulate.click(items[0]); });
    expect(getPayeeHistory).toHaveBeenCalledWith(2);
    expect(document.body.textContent).toContain('เลขที่บัญชี: 111111 → 0001234567');
  });

  it('refuses a malformed account number, then saves', async () => {
    await open();
    await press('เพิ่มบัญชี');
    await submit();
    expect(document.body.textContent).toContain('กรุณากรอก ธนาคาร, ชื่อบัญชี, เลขที่บัญชี');
    type('#payee-bankName', 'ธนาคารทดสอบ');
    type('#payee-accountName', 'ผู้รับ สอง');
    type('#payee-accountNumber', '12ab');
    await submit();
    expect(savePayee).not.toHaveBeenCalled();
    expect(document.body.textContent).toContain('เลขบัญชีต้องเป็นตัวเลข 6-20 หลัก');
    type('#payee-accountNumber', '000-1-23456-7');
    type('#payee-branchCode', '3a');
    await submit();
    expect(document.body.textContent).toContain('รหัสสาขาต้องเป็นตัวเลข');
    type('#payee-branchCode', '0034');
    mockConfirm.mockResolvedValueOnce(false);
    await submit();
    expect(savePayee).not.toHaveBeenCalled();
    await submit();
    expect(savePayee).toHaveBeenCalledWith({
      vehicleId: 2, bankName: 'ธนาคารทดสอบ', accountName: 'ผู้รับ สอง', accountNumber: '000-1-23456-7', branchCode: '0034', seen: { ownerName: 'เจ้าของ 2', updatedAt: null }
    }, CSRF);
    expect(mockNotify).toHaveBeenCalledWith({ success: true, message: 'บันทึกข้อมูลผู้รับเงินแล้ว' });
    expect(listPayees).toHaveBeenCalledTimes(2);
  });

  it('attaches documents and keeps the older ones readable', async () => {
    mockUser = { permissions: ['payee.read', 'payee.write', 'payee.document.read'] };
    const saved = (id, name) => ({
      id, kind: 'id_card', name, mimeType: 'application/pdf', size: 9, ownerName: id === 1 ? 'เจ้าของเก่า' : 'เจ้าของ 1', uploadedByName: 'บัญชี ทดสอบ', createdAt: '2026-12-29 10:00:00'
    });
    listPayeeDocuments.mockReset().mockResolvedValueOnce([saved(1, 'old.pdf')])
      .mockResolvedValue([saved(2, 'new.pdf'), saved(1, 'old.pdf')]);
    uploadPayeeDocument.mockReset().mockResolvedValue({ saved: true });
    await open();
    await choose(0, 'เอกสาร');
    expect(document.body.textContent).toContain('ยังไม่มี: หน้าสมุดบัญชี');
    expect(document.body.textContent).toContain('เจ้าของรถตอนนั้น: เจ้าของเก่า');
    const input = document.querySelector('input[data-kind="id_card"]');
    const pick = (file) => act(async () => {
      Simulate.change(input, { target: { files: [file], value: '' } });
    });
    await pick({ name: 'a.txt', type: 'text/plain', size: 9 });
    expect(uploadPayeeDocument).not.toHaveBeenCalled();
    const file = { name: 'new.pdf', type: 'application/pdf', size: 9 };
    await pick(file);
    expect(uploadPayeeDocument).toHaveBeenCalledWith({ vehicleId: 1, kind: 'id_card', file }, CSRF);
    expect(document.body.textContent).toContain('สำเนาบัตรประชาชน · new.pdf');
    expect(document.body.textContent).toContain('สำเนาบัตรประชาชน (ฉบับเก่า) · old.pdf');
  });

  it('asks before deleting and keeps the dialog open when it fails', async () => {
    deletePayee.mockRejectedValueOnce(new Error('offline'));
    await open();
    await choose(0, 'ลบ');
    expect(deletePayee).not.toHaveBeenCalled();
    await press('ลบ');
    expect(document.body.textContent).toContain('ระบบไม่พร้อมใช้งาน');
    await press('ลบ');
    expect(deletePayee).toHaveBeenLastCalledWith(1, CSRF);
    expect(mockNotify).toHaveBeenCalledWith({ success: true, message: 'ลบข้อมูลผู้รับเงินแล้ว' });
  });

  it('offers companies by short and full name, banks and GPS, and filters by them', async () => {
    await open();
    const pick = async (id, text) => {
      act(() => { Simulate.mouseDown(document.querySelector(id), { button: 0 }); });
      await clickItem('option', text);
    };
    await pick('#payee-company', 'SYN · Synthetic Customer');
    expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
    await pick('#payee-gps', 'ไม่มี GPS');
    expect(container.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(container.textContent).toContain('T-2');
    await press('ล้างตัวกรอง');
    await pick('#payee-bank', 'ธนาคารทดสอบ');
    expect(container.querySelectorAll('tbody tr')).toHaveLength(1);
    expect(container.textContent).toContain('T-1');
  });

  it('opens on regular vehicles and exports the filtered ones with the picked columns', async () => {
    listPayees.mockResolvedValue([
      vehicle(1, ACCOUNT), { ...vehicle(2), ownerName: null }, vehicle(3)
    ]);
    await open();
    expect(container.querySelectorAll('tbody tr')).toHaveLength(2);
    expect(button('ล้างตัวกรอง').disabled).toBe(true);
    act(() => { Simulate.mouseDown(document.querySelector('#payee-owner'), { button: 0 }); });
    await clickItem('option', 'รถบริษัท (1)');
    expect(row(0).textContent).toContain('T-3');
    await press('ล้างตัวกรอง');
    act(() => { Simulate.mouseDown(document.querySelector('#payee-status'), { button: 0 }); });
    await clickItem('option', 'มีข้อมูลแล้ว (1)');
    await press('ส่งออก Excel');
    act(() => {
      const box = Array.from(document.querySelectorAll('[role="dialog"] label')).find((node) => node.textContent === 'GPS').querySelector('input');
      Simulate.change(box, { target: { checked: false } });
    });
    await press('ดาวน์โหลดไฟล์ Excel');
    expect(workbookBlob).toHaveBeenCalledWith([
      ['เบอร์รถ', 'บริษัทที่วิ่งงาน', 'ทะเบียนรถ', 'จังหวัดทะเบียน', 'เจ้าของรถ', 'ประเภทรถ', 'ธนาคาร', 'ชื่อบัญชี', 'เลขบัญชี', 'รหัสสาขา'],
      ['T-1', 'SYN', '10-0001', 'ระยอง', 'เจ้าของ 1', 'รถบัส', 'ธนาคารทดสอบ', 'ผู้รับ ทดสอบ', '0001234567', '0012']
    ], 'ข้อมูลผู้รับเงิน');
    expect(downloadWorkbook).toHaveBeenCalledWith('blob', expect.stringMatching(/^ข้อมูลผู้รับเงิน_\d{4}-\d\d-\d\d\.xlsx$/));
  });

  it('keeps picked vehicles while filters change and exports only those', async () => {
    listPayees.mockResolvedValue([vehicle(1), vehicle(2), vehicle(3)]);
    workbookBlob.mockClear();
    await open();
    const box = (label) => container.querySelector(`input[aria-label="${label}"]`);
    const tick = (label, checked) => act(() => {
      Simulate.change(box(label), { target: { checked } });
    });
    tick('เลือกรถทั้งหมดในหน้านี้', true);
    expect(container.textContent).toContain('เลือกแล้ว 2 / แสดง 2 จาก 2 คัน');
    tick('เลือกรถ 10-0002', false);
    expect(box('เลือกรถทั้งหมดในหน้านี้').checked).toBe(false);
    act(() => { Simulate.mouseDown(document.querySelector('#payee-owner'), { button: 0 }); });
    await clickItem('option', 'รถบริษัท (1)');
    expect(container.textContent).toContain('เลือกแล้ว 1 / แสดง 1 จาก 1 คัน');
    await press('ส่งออก Excel');
    await press('ดาวน์โหลดไฟล์ Excel');
    expect(workbookBlob.mock.calls[0][0].slice(1).map(([code]) => code)).toEqual(['T-1']);
  });

  it('puts changed owners on top and lets Account keep the old account', async () => {
    const saved = { ...ACCOUNT, ownerChanged: false };
    listPayees.mockResolvedValueOnce([vehicle(1), vehicle(2, ACCOUNT)])
      .mockResolvedValue([vehicle(1), vehicle(2, saved)]);
    await open();
    expect(row(0).textContent).toContain('T-2');
    expect(row(0).textContent).toContain('เดิม: เจ้าของเก่า');
    savePayee.mockRejectedValueOnce(Object.assign(new Error('changed'), { code: 'CONFLICT' }));
    await press('ใช้บัญชีเดิม');
    expect(mockNotify).toHaveBeenLastCalledWith({ success: false, message: expect.stringContaining('เพิ่งถูกแก้ไข') });
    expect(button('ใช้บัญชีเดิม')).toBeDefined();
    await press('ใช้บัญชีเดิม');
    expect(savePayee).toHaveBeenLastCalledWith({
      vehicleId: 2,
      bankName: ACCOUNT.bankName,
      accountName: ACCOUNT.accountName,
      accountNumber: ACCOUNT.accountNumber,
      branchCode: ACCOUNT.branchCode,
      seen: { ownerName: 'เจ้าของ 2', updatedAt: ACCOUNT.updatedAt }
    }, CSRF);
    expect(row(0).textContent).toContain('T-1');
    expect(button('ใช้บัญชีเดิม')).toBeUndefined();
  });

  it('combines filters and sorts by vehicle number with blanks last', () => {
    const saved = vehicle(1, ACCOUNT);
    const match = (filters, item = saved) => matchesFilters(
      item, { ...DEFAULT_FILTERS, ...filters }
    );
    expect(match({
      company: 'C1', bank: 'ธนาคารทดสอบ', gps: 'GPS ทดสอบ', status: 'changed'
    })).toBe(true);
    expect(match({ company: 'C2' })).toBe(false);
    expect([match({ owner: 'company' }), match({ owner: 'regular' })]).toEqual([false, true]);
    expect(match({ gps: MISSING })).toBe(false);
    expect(match({ gps: MISSING, status: 'missing' }, vehicle(2))).toBe(true);
    expect(match({ bank: 'ธนาคารทดสอบ' }, vehicle(2))).toBe(false);
    const rows = [{ code: null }, { code: 'S10' }, { code: 'S2' }];
    expect(sortForReview(rows, false).map(({ code }) => code)).toEqual(['S2', 'S10', null]);
    expect(sortForReview(rows, true).map(({ code }) => code)).toEqual(['S10', 'S2', null]);
  });

  it('searches vehicles, owners and account numbers with or without dashes', () => {
    const saved = vehicle(1, ACCOUNT);
    ['10-0001', 'เจ้าของ 1', 'ผู้รับ', '000-123', ' '].forEach((query) => expect(matchesSearch(saved, query)).toBe(true));
    expect(matchesSearch(saved, 'ไม่มี')).toBe(false);
    expect(matchesSearch(vehicle(2), '000-123')).toBe(false);
  });
});
