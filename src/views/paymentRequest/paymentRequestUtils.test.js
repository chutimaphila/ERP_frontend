/* global describe, expect, it */
import {
  bodyOf, changeText, checkFiles, formOf, formatProblem, lineAmount, missingPart, newItem,
  paidAmountOf, tabsFor, totalOf
} from './paymentRequestUtils';

const complete = {
  ...formOf(null),
  title: 'ค่าบูธ',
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

  it('refuses malformed numbers even in a draft', () => {
    expect(formatProblem(complete)).toBe('');
    expect(formatProblem(formOf(null))).toBe('');
    expect(formatProblem(withForm({ items: [newItem({ unitPrice: '1.234' })] }))).toContain('ทศนิยม');
    expect(formatProblem(withForm({ accountNumber: '12ab' }))).toContain('เลขบัญชี');
    expect(formatProblem(withForm({ accountNumber: '12ab', payMethod: 'cash' }))).toBe('');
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
  it('puts each request in one of three tabs, by who has to act next', () => {
    const tabOf = (department, row) => {
      const found = tabsFor(department).filter(({ match }) => match(row)).map(({ id }) => id);
      expect(found).toHaveLength(1);
      return found[0];
    };
    const mine = (status) => ({ status, mine: true, assignedToMe: false });
    const other = (status) => ({ status, mine: false, assignedToMe: false });
    const assigned = (status) => ({ status, mine: false, assignedToMe: true });
    const all = ['draft', 'submitted', 'returned', 'approved', 'processing', 'done'];

    expect(all.map((status) => tabOf('Safety', mine(status)))).toEqual(['todo', 'open', 'todo', 'open', 'open', 'done']);
    expect(all.map((status) => tabOf('Safety', other(status)))).toEqual(['open', 'open', 'open', 'open', 'open', 'done']);
    expect(all.map((status) => tabOf('Account', assigned(status)))).toEqual(['open', 'open', 'open', 'todo', 'todo', 'done']);
    ['Managing Director', 'AdminIT'].forEach((department) => {
      expect(all.map((status) => tabOf(department, other(status)))).toEqual(['open', 'todo', 'open', 'open', 'open', 'done']);
    });
  });

  it('takes only a paid amount above 0', () => {
    expect(paidAmountOf(' 1,250.50 ')).toBe('1250.50');
    ['', '0', '0.00', '-5', '1.234', 'x'].forEach((value) => expect(paidAmountOf(value)).toBe(''));
    expect(changeText({ field: 'paid_amount', before: null, after: '1250.50' })).toBe('จำนวนเงินที่โอน/จ่าย: 1,250.50 บาท');
  });

  it('describes the accountant\'s changes', () => {
    expect(changeText({ field: 'total', before: '51500.00', after: '40000.00' })).toBe('ยอดรวม: 51,500.00 บาท → 40,000.00 บาท');
    expect(changeText({ field: 'pay_method', before: 'cash', after: 'transfer' })).toBe('รูปแบบการรับเงิน: เงินสด → โอนเข้าบัญชี');
    expect(changeText({ field: 'bank_name', before: null, after: 'ก' })).toBe('ธนาคาร: - → ก');
    expect(changeText({ field: 'file', before: 'a.pdf', after: null })).toBe('ลบไฟล์ a.pdf');
    const item = {
      description: 'ค่าเช่า', quantity: '1.00', unitPrice: '45000.00', remark: null
    };
    expect(changeText({
      field: 'item', line: 2, before: item, after: null
    })).toBe('ลบรายการที่ 2: ค่าเช่า (1 × 45,000.00)');
  });
});
