/* global afterEach, beforeEach, describe, expect, it, jest */
import React from 'react';
import ReactDOM from 'react-dom';
import { act, Simulate } from 'react-dom/test-utils';
import { MemoryRouter } from 'react-router-dom';
import { getPaymentDashboard, savePaymentBudgets } from 'src/services/paymentRequestService';
import ExecutiveDashboardView from 'src/views/executiveDashboard';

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
  getPaymentDashboard: jest.fn(),
  savePaymentBudgets: jest.fn()
}));

const year = new Date().getFullYear();
const month = new Date().getMonth() + 1;
const DATA = {
  year,
  today: `${year}-${String(month).padStart(2, '0')}-15`,
  firstYear: year,
  departments: ['Safety', 'Marketing'],
  spending: [{
    year, month, department: 'Safety', expenseType: 'vehicle', amount: '2222.65'
  }],
  budgets: [],
  waiting: []
};

describe('payment dashboard tab', () => {
  let container;
  const open = () => act(async () => {
    ReactDOM.render(
      <MemoryRouter>
        <ExecutiveDashboardView module={{ icon: 'i', sectionTitle: 'MANAGING DIRECTOR', title: 'แดชบอร์ดผู้บริหาร' }} />
      </MemoryRouter>, container
    );
  });
  const button = (text) => Array.from(document.querySelectorAll('button')).find((node) => node.textContent === text);

  beforeEach(() => {
    mockUser = { permissions: ['payment_dashboard.use', 'payment_budget.write'] };
    getPaymentDashboard.mockReset().mockResolvedValue(DATA);
    savePaymentBudgets.mockReset().mockResolvedValue({ saved: true });
    container = document.createElement('div');
    document.body.appendChild(container);
  });
  afterEach(() => {
    ReactDOM.unmountComponentAtNode(container);
    container.remove();
  });

  it('asks for nothing without the permission', async () => {
    mockUser = { permissions: ['payment_request.use'] };
    await open();
    expect(getPaymentDashboard).not.toHaveBeenCalled();
    expect(container.textContent).toContain('ไม่มีสิทธิ์');
  });

  it('shows the spending and says that no budget is set', async () => {
    await open();
    expect(getPaymentDashboard).toHaveBeenCalledWith(year);
    const tabs = Array.from(container.querySelectorAll('[role="tab"]'));
    expect(tabs.map((tab) => tab.textContent)).toEqual(['การเบิกเงิน']);
    expect(container.textContent).toContain('2,222.65 บาท');
    expect(container.textContent).toContain('ยังไม่ได้ตั้งงบ');
  });

  it('hides the budget button from someone who may only read', async () => {
    mockUser = { permissions: ['payment_dashboard.use'] };
    await open();
    expect(container.textContent).toContain('2,222.65 บาท');
    expect(button('ตั้งงบประมาณ')).toBeUndefined();
  });

  it('shows the amounts of the pointed month and expense type', async () => {
    await open();
    const month12 = container.querySelector('button[aria-label*="2,222.65"]');
    act(() => { Simulate.mouseMove(month12, { clientX: 5, clientY: 5 }); });
    expect(container.textContent.match(/2,222\.65 บาท/g)).toHaveLength(3); // two cards and the tip
    act(() => { Simulate.blur(month12); });
    act(() => { Simulate.mouseMove(container.querySelector('[aria-label^="ค่าใช้จ่ายเกี่ยวกับรถ"]'), { clientX: 5, clientY: 5 }); });
    expect(container.textContent.match(/2,222\.65 บาท/g)).toHaveLength(3);
  });

  it('saves only the departments that changed, yearly and monthly', async () => {
    await open();
    await act(async () => { Simulate.click(button('ตั้งงบประมาณ')); });
    expect(button('บันทึกงบประมาณ').disabled).toBe(true);
    const yearly = document.querySelector('input[aria-label="งบทั้งปี (บาท) ของ Safety"]');
    act(() => { Simulate.change(yearly, { target: { value: '1,200' } }); });
    act(() => { Simulate.click(button('งบรายเดือน')); });
    act(() => { Simulate.click(button('หารงบทั้งปีเท่ากัน 12 เดือน')); });
    await act(async () => { Simulate.click(button('บันทึกงบประมาณ')); });
    expect(savePaymentBudgets).toHaveBeenCalledWith({
      year, budgets: [{ department: 'Safety', yearly: '1200', monthly: Array(12).fill('100') }]
    }, 'b'.repeat(64));
    expect(container.textContent).toContain('บันทึกงบประมาณปี');
  });

  describe('removing a budget', () => {
    const EMPTY = [{ department: 'Safety', yearly: '', monthly: Array(12).fill('') }];
    const edit = async (yearly) => {
      getPaymentDashboard.mockResolvedValue({
        ...DATA, budgets: [{ department: 'Safety', yearly, monthly: Array(12).fill('100.00') }]
      });
      await open();
      await act(async () => { Simulate.click(button('ตั้งงบประมาณ')); });
      return document.querySelector('input[aria-label="งบทั้งปี (บาท) ของ Safety"]');
    };
    const type = (input, value) => {
      act(() => { Simulate.focus(input); });
      act(() => { Simulate.change(input, { target: { value } }); });
      act(() => { Simulate.blur(input); });
    };
    const savedBudgets = async () => {
      await act(async () => { Simulate.click(button('บันทึกงบประมาณ')); });
      return savePaymentBudgets.mock.calls[0][0].budgets;
    };

    it('clears the monthly budgets with an emptied yearly one', async () => {
      type(await edit('1200.00'), '');
      expect(await savedBudgets()).toEqual(EMPTY);
    });

    it('clears monthly budgets that were left behind when 0 is entered', async () => {
      type(await edit(null), '0');
      expect(await savedBudgets()).toEqual(EMPTY);
    });

    it('clears everything with the button', async () => {
      await edit(null);
      act(() => { Simulate.click(document.querySelector('[aria-label="ล้างงบของ Safety"]')); });
      expect(await savedBudgets()).toEqual(EMPTY);
    });

    it('keeps the monthly budgets when the yearly one is only changed or passed by', async () => {
      const input = await edit(null);
      type(input, '');
      expect(button('บันทึกงบประมาณ').disabled).toBe(true);
      type(input, '5000');
      expect(await savedBudgets()).toEqual([{ department: 'Safety', yearly: '5000', monthly: Array(12).fill('100') }]);
    });
  });
});
