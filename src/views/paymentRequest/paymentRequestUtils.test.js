/* global describe, expect, it */
import {
  NO_FILTERS, STATUSES, TABS, bodyOf, changeText, checkFiles, formOf, formatProblem, lineAmount,
  isApproval, matchesFilters, missingPart, netOf,
  newItem, paidAmountOf, totalOf, whtRateOf, withoutApprovals
} from './paymentRequestUtils';
import { getBangkokDateString } from '../vehicleInspection/vehicleInspectionDateUtils';
import { placeLog, stepTimes, stepsOf } from './StatusSteps';

const complete = {
  ...formOf(null),
  title: 'ค่าบูธ',
  dueDate: '2099-01-31',
  expenseType: 'internal',
  bankName: 'ธนาคารทดสอบ',
  accountName: 'ผู้ทดสอบ',
  accountNumber: '000-1-23456-7',
  items: [newItem({ description: 'ค่าเช่า', quantity: '1', unitPrice: '45,000' })]
};
const withForm = (change) => ({ ...complete, ...change });

describe('payment request form', () => {
  it('adds lines the way the backend does', () => {
    expect(lineAmount({ quantity: '1,000', unitPrice: '6.5' })).toBe(6500);
    expect(lineAmount({ quantity: '0.35', unitPrice: '0.30' })).toBe(0.11);
    expect(lineAmount({ quantity: 'x', unitPrice: '5' })).toBe(0);
    expect(totalOf([{ quantity: '1', unitPrice: '0.1' }, { quantity: '1', unitPrice: '0.2' }])).toBe(0.3);
  });

  it('sends plain numbers and never the React keys', () => {
    expect(bodyOf(complete).items).toEqual([{
      description: 'ค่าเช่า', quantity: '1', unitPrice: '45000', remark: ''
    }]);
    expect(bodyOf(withForm({ expenseType: '' })).expenseType).toBeNull();
  });

  it('is unchanged after a round trip through the backend format', () => {
    const saved = {
      ...bodyOf(complete), items: [{ ...bodyOf(complete).items[0], quantity: '1.00', unitPrice: '45000.00' }]
    };
    expect(bodyOf(formOf(saved))).toEqual(bodyOf(complete));
  });

  it('withholds tax the way the backend does', () => {
    expect([netOf(45000, 3), netOf(45000, 0), netOf(0.5, 1), netOf(33.33, 5), netOf(1000, 1.5)])
      .toEqual([43650, 45000, 0.49, 31.66, 985]);
    expect(whtRateOf({ other: false, text: '0' })).toBe(0);
    expect(whtRateOf({ other: true, text: ' 1.5 ' })).toBe(1.5);
    ['', '0', '100', '-1', '1.555', 'x'].forEach((text) => expect(whtRateOf({ other: true, text })).toBeNaN());
  });

  it('refuses malformed numbers even in a draft', () => {
    expect(formatProblem(complete)).toBe('');
    expect(formatProblem(formOf(null))).toBe('');
    expect(formatProblem(withForm({ items: [newItem({ unitPrice: '1.234' })] }))).toContain('ทศนิยม');
    expect(formatProblem(withForm({ accountNumber: '12ab' }))).toContain('เลขบัญชี');
    expect(formatProblem(withForm({ accountNumber: '12ab', payMethod: 'cash' }))).toBe('');
    expect(formatProblem(withForm({ branchCode: '0012' }))).toBe('');
    expect(formatProblem(withForm({ branchCode: '12a' }))).toContain('รหัสสาขา');
  });

  it('names what is missing, and asks for a file last', () => {
    expect(missingPart(complete, 1)).toBeNull();
    expect(missingPart(complete, 0)).toMatchObject({ tab: 'files' });
    expect(missingPart(withForm({ bankName: ' ' }), 1).message).toContain('ธนาคาร');
    expect(missingPart(withForm({
      bankName: '', accountName: '', accountNumber: '', payMethod: 'cash'
    }), 1)).toBeNull();
    expect(missingPart(withForm({ expenseType: 'other' }), 1).message).toContain('ระบุค่าใช้จ่ายอื่นๆ');
    expect(missingPart(withForm({ items: [newItem({ description: 'x', unitPrice: '0' })] }), 1).tab).toBe('form');
  });

  it('needs a pay-by date from today on', () => {
    expect(missingPart(withForm({ dueDate: '' }), 1).message).toContain('วันที่ต้องทำจ่าย');
    expect(missingPart(withForm({ dueDate: '2020-01-31' }), 1).message).toContain('วันนี้หรือหลังจากนี้');
    expect(missingPart(withForm({ dueDate: getBangkokDateString() }), 1)).toBeNull();
  });

  it('filters the list by text, department and the days it was sent', () => {
    const row = {
      requestNo: 'PR-2026-0007',
      title: 'ค่าบูธ',
      ownerName: 'ผู้เบิก ทดสอบ',
      department: 'Safety',
      accountantName: null,
      pvNo: 'PV-2026-0009',
      total: '45000.00',
      submittedAt: '2026-12-27 23:59:00'
    };
    const match = (filters, extra) => (
      matchesFilters({ ...row, ...extra }, { ...NO_FILTERS, ...filters })
    );
    expect(match({})).toBe(true);
    ['pr-2026-0007', ' บูธ ', 'pv-2026-0009', '45,000.00', 'ผู้เบิก'].forEach((query) => expect(match({ query })).toBe(true));
    expect(match({ query: 'ไม่มี' })).toBe(false);
    expect(match({ department: 'Safety' })).toBe(true);
    expect(match({ department: 'Account' })).toBe(false);
    expect(match({ from: '2026-12-27', to: '2026-12-27' })).toBe(true);
    expect(match({ from: '2026-12-28' })).toBe(false);
    expect(match({ to: '2026-12-26' })).toBe(false);
    // a draft was never sent, so it is in no range
    expect(match({ to: '2026-12-27' }, { submittedAt: null })).toBe(false);
    expect(match({ from: '2026-12-27' }, { submittedAt: null })).toBe(false);
    expect(match({}, { submittedAt: null })).toBe(true);
  });

  it('takes PDF and photos up to 10 MB', () => {
    const file = (type, size) => ({ type, size });
    const ok = [file('application/pdf', 1), file('image/jpeg', 5), file('image/png', 10485760)];
    expect(checkFiles(ok)).toEqual({ good: ok, problem: '' });
    const bad = [file('text/plain', 1), file('application/pdf', 10485761), file('application/pdf', 0)];
    expect(checkFiles(ok.concat(bad)).good).toEqual(ok);
    expect(checkFiles(bad).problem).toContain('10 MB');
  });
});

describe('payment request list and log', () => {
  it('keeps what a Managing Director approves on its own page', () => {
    const requests = [
      { id: 1, status: 'reviewed', todo: true }, { id: 2, status: 'waiting_head', todo: true },
      { id: 3, status: 'reviewed', todo: false }, { id: 4, status: 'returned', todo: true }
    ];
    expect(requests.filter(isApproval).map(({ id }) => id)).toEqual([1, 2]);
    const left = (approves) => withoutApprovals({ viewer: { approves }, requests })
      .map(({ id }) => id);
    expect(left(true)).toEqual([3, 4]);
    expect(left(false)).toEqual([1, 2, 3, 4]); // a department head approves in ใบเบิกเงิน
  });

  it('puts each request in one of three tabs', () => {
    const tabOf = (status, todo) => TABS.filter(({ match }) => match({ status, todo }))
      .map(({ id }) => id);
    Object.keys(STATUSES).filter((status) => status !== 'done').forEach((status) => {
      expect(tabOf(status, true)).toEqual(['todo']);
      expect(tabOf(status, false)).toEqual(['open']);
    });
    expect(tabOf('done', false)).toEqual(['done']);
  });

  it('puts each log line under the person who had the request then', () => {
    const steps = (actions) => placeLog(actions.map((action) => ({ action })))
      .map(({ step }) => step);
    expect(steps(['submit', 'head_return', 'resubmit', 'head_approve', 'edit', 'return', 'resubmit', 'head_approve', 'review', 'return']))
      .toEqual([0, 1, 0, 1, 2, 2, 0, 1, 2, 3]);
    expect(steps(['submit', 'edit', 'review', 'approve', 'edit', 'assign', 'edit', 'complete'])).toEqual([0, 2, 2, 3, 4, 4, 4, 4]);
    expect(steps(['submit', 'approve', 'start', 'edit'])).toEqual([0, 3, 4, 4]); // before the review step
  });

  it('has a label for every step in every status', () => {
    Object.keys(STATUSES).forEach((status) => {
      expect(stepsOf({ status, log: [] }).labels).toHaveLength(5);
    });
    const headLabel = (headName) => stepsOf({ status: 'submitted', headName, log: [] }).labels[1].label;
    expect(headLabel('หัวหน้า')).toBe('อนุมัติแล้ว');
    expect(headLabel(null)).toBe('ไม่ต้องผ่านขั้นนี้');
  });

  it('says who sent a request back', () => {
    const labels = (actions, headName = 'หัวหน้า') => stepsOf({
      status: 'returned', headName, reviewerName: 'ผู้ตรวจ', log: actions.map((action) => ({ action }))
    }).labels.map(({ label }) => label);
    const later = 'ยังไม่ถึงขั้นตอน';
    expect(labels(['submit', 'head_return'], null)).toEqual(['รอแก้ไข', 'ส่งกลับแล้ว', later, later, later]);
    expect(labels(['submit', 'head_approve', 'return'])).toEqual(['รอแก้ไข', 'อนุมัติแล้ว', 'ส่งกลับแล้ว', later, later]);
    expect(labels(['submit', 'review', 'return'], null)).toEqual(['รอแก้ไข', 'ไม่ต้องผ่านขั้นนี้', 'ตรวจสอบแล้ว', 'ส่งกลับแล้ว', later]);
  });

  it('dates each step by its last round, not by a new accountant', () => {
    const times = (actions) => stepTimes(actions.map((action, at) => ({ action, createdAt: `${at}` })));
    expect(times(['submit', 'head_approve', 'review', 'approve', 'assign', 'complete'])).toEqual(['0', '1', '2', '3', '5']);
    expect(times(['submit', 'head_approve', 'review', 'return'])).toEqual(['0', '1', '2', '3', '']);
    expect(times(['submit', 'head_approve', 'review', 'return', 'resubmit'])).toEqual(['4', '', '', '', '']);
    expect(times([])).toEqual(['', '', '', '', '']);
  });

  it('takes only a paid amount above 0', () => {
    expect(paidAmountOf(' 1,250.50 ')).toBe('1250.50');
    ['', '0', '0.00', '-5', '1.234', 'x'].forEach((value) => expect(paidAmountOf(value)).toBe(''));
    expect(changeText({ field: 'paid_amount', before: null, after: '1250.50' })).toBe('จำนวนเงินที่โอน/จ่าย: 1,250.50 บาท');
    expect(changeText({ field: 'pv_no', before: null, after: 'PV-1' })).toBe('เลข PV: PV-1');
  });

  it('describes the accountant\'s changes', () => {
    expect(changeText({ field: 'total', before: '51500.00', after: '40000.00' })).toBe('ยอดรวม: 51,500.00 บาท → 40,000.00 บาท');
    expect(changeText({ field: 'pay_method', before: 'cash', after: 'transfer' })).toBe('รูปแบบการรับเงิน: เงินสด → โอนเข้าบัญชี');
    expect(changeText({ field: 'bank_name', before: null, after: 'ก' })).toBe('ธนาคาร: - → ก');
    expect(changeText({ field: 'accountant', before: 'ก', after: 'ข' })).toBe('ผู้รับผิดชอบ: ก → ข');
    expect(changeText({ field: 'file', before: 'a.pdf', after: null })).toBe('ลบไฟล์ a.pdf');
    const item = {
      description: 'ค่าเช่า', quantity: '1.00', unitPrice: '45000.00', remark: null
    };
    expect(changeText({
      field: 'item', line: 2, before: item, after: null
    })).toBe('ลบรายการที่ 2: ค่าเช่า (1 × 45,000.00)');
  });
});
