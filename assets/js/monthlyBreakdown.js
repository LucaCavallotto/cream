import { analyticsCutoff, analyticsMonthKey, analyticsMonthLabel, analyticsMonths } from './analyticsScope.js';

function breakdownMonths(model, selectedMonth, datasetMonths) {
  const now = new Date(model.now);
  if (model.period === 'specific_month') return analyticsMonths(selectedMonth, selectedMonth);
  const currentMonth = analyticsMonthKey(now);
  if (model.period === 'current_month') return analyticsMonths(currentMonth, currentMonth);
  const cutoff = analyticsCutoff(model.period, now);
  const latest = model.monthly.at(-1)?.key;
  if (cutoff) return analyticsMonths(analyticsMonthKey(cutoff), latest > currentMonth ? latest : currentMonth);
  return [...datasetMonths].reverse().map(key => ({ key, label: analyticsMonthLabel(key) }));
}

function createRow(name, filters) {
  return { name, filters, months: new Map(), total: { amount: 0, count: 0 } };
}

function addAmount(row, month, amount) {
  if (!row.months.has(month)) row.months.set(month, { amount: 0, count: 0 });
  const cell = row.months.get(month);
  cell.amount += amount;
  cell.count++;
  row.total.amount += amount;
  row.total.count++;
}

const byName = (a, b) => a.name.localeCompare(b.name);
const rowOrders = new Map([
  ['magnitude', (a, b) => Math.abs(b.total.amount) - Math.abs(a.total.amount) || byName(a, b)],
  ['name-asc', byName],
  ['name-desc', (a, b) => byName(b, a)],
  ['total-desc', (a, b) => b.total.amount - a.total.amount || byName(a, b)],
  ['total-asc', (a, b) => a.total.amount - b.total.amount || byName(a, b)],
]);

export function monthlyBreakdown(model, selectedMonth, mode, datasetMonths, order = 'magnitude') {
  const months = breakdownMonths(model, selectedMonth, datasetMonths);
  const total = createRow('Total', {});
  const categories = new Map();
  for (const transaction of model.rows) {
    const { Amount, Category, Subcategory } = transaction;
    if ((mode === 'expenses' && Amount >= 0) || (mode === 'income' && Amount <= 0)) continue;
    const month = analyticsMonthKey(new Date(transaction.DateTime));
    if (!categories.has(Category)) {
      categories.set(Category, {
        ...createRow(Category || '(No category)', { category: Category }),
        children: new Map(),
      });
    }
    const group = categories.get(Category);
    if (!group.children.has(Subcategory)) {
      group.children.set(Subcategory, createRow(Subcategory || '(No subcategory)', {
        category: Category, subcategory: Subcategory,
      }));
    }
    addAmount(total, month, Amount);
    addAmount(group, month, Amount);
    addAmount(group.children.get(Subcategory), month, Amount);
  }

  const compare = rowOrders.get(order) ?? rowOrders.get('magnitude');
  const groups = [...categories.values()].sort(compare).map(group => ({
    ...group, children: [...group.children.values()].sort(compare),
  }));
  return { months, total, groups };
}

export const breakdownBands = [
  { minimum: 0, label: 'Under €50' },
  { minimum: 50, label: '€50 to under €150' },
  { minimum: 150, label: '€150 to under €500' },
  { minimum: 500, label: '€500 and up' },
];
