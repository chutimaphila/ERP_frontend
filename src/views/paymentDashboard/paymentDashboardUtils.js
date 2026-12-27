import { EXPENSE_TYPES } from 'src/views/paymentRequest/paymentRequestUtils';

export const MONTHS = [
  'มกราคม', 'กุมภาพันธ์', 'มีนาคม', 'เมษายน', 'พฤษภาคม', 'มิถุนายน',
  'กรกฎาคม', 'สิงหาคม', 'กันยายน', 'ตุลาคม', 'พฤศจิกายน', 'ธันวาคม'
];
export const SHORT_MONTHS = [
  'ม.ค.', 'ก.พ.', 'มี.ค.', 'เม.ย.', 'พ.ค.', 'มิ.ย.',
  'ก.ค.', 'ส.ค.', 'ก.ย.', 'ต.ค.', 'พ.ย.', 'ธ.ค.'
];
/** The backend speaks Gregorian years, the page Buddhist ones. */
export const beYear = (year) => year + 543;

const total = (rows) => rows.reduce((sum, { amount }) => sum + Math.round(amount * 100), 0) / 100;

/** "▲ 9.7%"; there is no percentage of nothing */
export function changeOf(now, before) {
  if (!before) return now ? 'ไม่มียอดให้เทียบ' : 'ไม่มียอด';
  const percent = ((now - before) / before) * 100;
  if (Math.abs(percent) < 0.05) return 'เท่าเดิม';
  return `${percent > 0 ? '▲' : '▼'} ${Math.abs(percent).toFixed(1)}%`;
}

/** null and 0 both mean "no budget set" (user decision 2026-12-27) */
const isSet = (amount) => amount !== null && Number(amount) !== 0;

/** The yearly budget, or the sum of the monthly ones; null = not set. */
export function yearBudget(budget) {
  if (!budget) return null;
  if (isSet(budget.yearly)) return Number(budget.yearly);
  const months = budget.monthly.filter(isSet);
  return months.length ? total(months.map((amount) => ({ amount }))) : null;
}

/** percent and state of one budget; a budget of zero is over as soon as anything is spent */
export function budgetUse(used, budget) {
  if (budget === null) return null;
  let percent = 0;
  if (budget > 0) percent = (used / budget) * 100;
  else if (used > 0) percent = Infinity;
  let state = 'ok';
  if (used > budget) state = 'over';
  else if (percent >= 90) state = 'near';
  return {
    budget, used, left: budget - used, percent, state
  };
}

/** Everything the page shows for one month; department "" = all, mode = month | year. */
export function dashboardView(data, { month, mode, department }) {
  const { year } = data;
  const spent = (test) => total(data.spending.filter(test));
  const inMonth = (y, m) => (row) => row.year === y && row.month === m;
  const upTo = (y) => (row) => row.year === y && row.month <= month;
  const previous = month === 1 ? { year: year - 1, month: 12 } : { year, month: month - 1 };
  const periods = {
    month: { now: inMonth(year, month), before: inMonth(previous.year, previous.month) },
    year: { now: upTo(year), before: upTo(year - 1) }
  };
  const labels = {
    month: {
      now: `${SHORT_MONTHS[month - 1]} ${beYear(year)}`,
      before: `${SHORT_MONTHS[previous.month - 1]} ${beYear(previous.year)}`
    },
    year: { now: `ปี ${beYear(year)}`, before: `ปี ${beYear(year - 1)}` }
  };
  const budgetFor = (name, period) => {
    const budget = data.budgets.find((item) => item.department === name);
    if (period === 'year') return yearBudget(budget);
    const amount = budget ? budget.monthly[month - 1] : null;
    return isSet(amount) ? Number(amount) : null;
  };
  const names = department ? [department] : data.departments;
  const chosen = (row) => names.includes(row.department);

  const periodCard = (period) => {
    const { now, before } = periods[period];
    const withBudget = names.filter((name) => budgetFor(name, period) !== null);
    const spentNow = spent((row) => chosen(row) && now(row));
    const spentBefore = spent((row) => chosen(row) && before(row));
    return {
      now: spentNow,
      before: spentBefore,
      beforeLabel: labels[period].before,
      change: changeOf(spentNow, spentBefore),
      // only departments that have a budget are measured against it
      use: withBudget.length ? budgetUse(
        spent((row) => withBudget.includes(row.department) && now(row)),
        total(withBudget.map((name) => ({ amount: budgetFor(name, period) })))
      ) : null,
      missing: names.length - withBudget.length
    };
  };

  const { now: isNow, before: isBefore } = periods[mode];
  const compare = (test) => {
    const now = spent((row) => test(row) && isNow(row));
    const before = spent((row) => test(row) && isBefore(row));
    return { now, before, change: changeOf(now, before) };
  };
  const waiting = data.waiting.filter(chosen);
  return {
    labels: labels[mode],
    month: periodCard('month'),
    year: periodCard('year'),
    waiting: {
      count: waiting.reduce((sum, { count }) => sum + count, 0),
      total: total(waiting.map((row) => ({ amount: row.total })))
    },
    byMonth: MONTHS.map((name, index) => ({
      now: spent((row) => chosen(row) && inMonth(year, index + 1)(row)),
      before: spent((row) => chosen(row) && inMonth(year - 1, index + 1)(row))
    })),
    types: Object.keys(EXPENSE_TYPES).map((id) => ({
      id, label: EXPENSE_TYPES[id], ...compare((row) => chosen(row) && row.expenseType === id)
    })).sort((a, b) => b.now - a.now || b.before - a.before),
    departments: data.departments.map((name) => {
      const figures = compare((row) => row.department === name);
      return { name, ...figures, use: budgetUse(figures.now, budgetFor(name, mode)) };
    }).sort((a, b) => b.now - a.now),
    all: compare(() => true)
  };
}

/** Four even steps of 1, 2, 2.5 or 5 x 10^n that hold the highest column. */
export function axisStep(highest) {
  const rough = Math.max(highest, 400) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  return [1, 2, 2.5, 5, 10].map((step) => step * power).find((step) => step >= rough * 0.9999);
}
export function axisLabel(value) {
  if (value >= 1000000) return `${value / 1000000}M`;
  return value >= 1000 ? `${value / 1000}K` : String(value);
}

/* ---- the budget form: amounts are text while the user types ---- */

const plain = (text) => text.replace(/[,\s]/g, '');
export const isAmount = (text) => /^(\d{1,12}(\.\d{1,2})?)?$/.test(plain(text));
export const amountText = (value) => (
  value === null ? '' : Number(value).toLocaleString('en-US', { maximumFractionDigits: 2 })
);
const satang = (text) => Math.round(Number(plain(text)) * 100);
export const sumOf = (texts) => (
  texts.filter((text) => isAmount(text)).reduce((sum, text) => sum + satang(text), 0) / 100
);

export const budgetForm = (data) => data.departments.map((department) => {
  const budget = data.budgets.find((item) => item.department === department);
  return {
    department,
    yearly: budget ? amountText(budget.yearly) : '',
    monthly: MONTHS.map((name, index) => (budget ? amountText(budget.monthly[index]) : ''))
  };
});
/** blank or any way of writing 0 */
export const isBlank = (text) => /^0*(\.0*)?$/.test(plain(text));
const toSave = (text) => (isBlank(text) ? '' : plain(text));
export const budgetBody = ({ department, yearly, monthly }) => ({
  department, yearly: toSave(yearly), monthly: monthly.map(toSave)
});
export const NO_BUDGET = { yearly: '', monthly: MONTHS.map(() => '') };
/** The year in 12 equal months; the satang that do not divide go to December. */
export function splitYear(yearly) {
  const all = satang(yearly);
  const each = Math.floor(all / 12);
  return MONTHS.map((name, index) => amountText((index === 11 ? all - each * 11 : each) / 100));
}
