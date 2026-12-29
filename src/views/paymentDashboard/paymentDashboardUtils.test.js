/* global describe, expect, it */
import {
  axisLabel, axisStep, budgetBody, budgetForm, budgetUse, changeOf, dashboardView, isAmount,
  splitYear, sumOf, yearBudget
} from './paymentDashboardUtils';

const none = Array(12).fill(null);
const spent = (year, month, department, expenseType, amount) => ({
  year, month, department, expenseType, amount
});
const data = {
  year: 2026,
  departments: ['Safety', 'Marketing'],
  spending: [
    spent(2025, 1, 'Safety', 'vehicle', '40.00'),
    spent(2025, 12, 'Safety', 'vehicle', '50.00'),
    spent(2026, 1, 'Safety', 'vehicle', '100.10'),
    spent(2026, 1, 'Marketing', 'other', '10.20'),
    spent(2026, 2, 'Safety', 'bonus', '30.00')
  ],
  budgets: [{ department: 'Safety', yearly: '200.00', monthly: ['100.00', ...none.slice(1)] }],
  waiting: [{ department: 'Marketing', count: 2, total: '7.50' }]
};
const show = (options) => dashboardView(data, {
  month: 1, mode: 'month', department: '', ...options
});

describe('payment dashboard figures', () => {
  it('compares January with December of the year before', () => {
    const view = show();
    expect(view.month).toMatchObject({ now: 110.3, before: 50, beforeLabel: 'ธ.ค. 2025' });
    expect(view.labels).toEqual({ now: 'ม.ค. 2026', before: 'ธ.ค. 2025' });
  });

  it('compares a year up to the chosen month with the same months of the year before', () => {
    const view = show({ month: 2, mode: 'year' });
    expect(view.year).toMatchObject({ now: 140.3, before: 40 });
    expect(view.all).toMatchObject({ now: 140.3, before: 40 });
    expect(view.byMonth[11]).toEqual({ now: 0, before: 50 });
  });

  it('measures only departments with a budget, monthly or yearly', () => {
    const view = show();
    expect(view.month.use).toMatchObject({ budget: 100, used: 100.1, state: 'over' });
    expect(view.month.missing).toBe(1);
    expect(view.year.use).toMatchObject({ budget: 200, used: 100.1, state: 'ok' });
    expect(show({ month: 2 }).month.use).toBeNull();
    const [safety, marketing] = view.departments;
    expect([safety.name, safety.use.budget, marketing.use]).toEqual(['Safety', 100, null]);
    expect(show({ mode: 'year' }).departments[0].use.budget).toBe(200);
  });

  it('filters every figure except the department table', () => {
    const view = show({ department: 'Marketing' });
    expect([view.month.now, view.waiting, view.types[0].id]).toEqual([10.2, { count: 2, total: 7.5 }, 'other']);
    expect(view.departments).toHaveLength(2);
    expect(show({ department: 'Safety' }).waiting.count).toBe(0);
  });

  it('describes changes and budgets', () => {
    expect([changeOf(110, 100), changeOf(90, 100), changeOf(1, 1), changeOf(5, 0), changeOf(0, 0)])
      .toEqual(['▲ 10.0%', '▼ 10.0%', 'เท่าเดิม', 'ไม่มียอดให้เทียบ', 'ไม่มียอด']);
    expect([[90, 100], [100, 100], [1, 0], [0, 0]].map((pair) => budgetUse(...pair).state))
      .toEqual(['near', 'near', 'over', 'ok']);
    expect(yearBudget({ yearly: null, monthly: ['1.10', '2.20', ...none.slice(2)] })).toBe(3.3);
    expect(yearBudget({ yearly: null, monthly: none })).toBeNull();
    expect(yearBudget({ yearly: '0.00', monthly: ['0.00', ...none.slice(1)] })).toBeNull();
  });

  it('keeps the axis round and above the highest column', () => {
    expect([0, 400, 2222.65, 412906, 1100000].map(axisStep))
      .toEqual([100, 100, 1000, 200000, 500000]);
    expect([0, 500, 250000, 1500000].map(axisLabel)).toEqual(['0', '500', '250K', '1.5M']);
  });
});

describe('payment budget form', () => {
  it('sends back what was loaded, unchanged', () => {
    const [safety, marketing] = budgetForm(data);
    expect(budgetBody(safety)).toEqual({ department: 'Safety', yearly: '200', monthly: ['100', ...Array(11).fill('')] });
    expect(marketing.yearly).toBe('');
  });

  it('saves 0 as not set', () => {
    expect(budgetBody({ department: 'IT', yearly: '0', monthly: ['0.00', ' ', '5', '0.5'] }))
      .toEqual({ department: 'IT', yearly: '', monthly: ['', '', '5', '0.5'] });
  });

  it('accepts typed amounts and splits a year without losing satang', () => {
    expect(['', '1,250.50', '0', '-1', '1.234', 'x'].map(isAmount)).toEqual([true, true, true, false, false, false]);
    const months = splitYear('1,000');
    expect([months[0], months[11], sumOf(months)]).toEqual(['83.33', '83.37', 1000]);
  });
});
