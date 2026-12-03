import assert from 'node:assert/strict';
import test from 'node:test';
import { analyticsModel } from '../assets/js/analyticsModel.js';
import { createAnalyticsExclusions } from '../assets/js/analyticsScope.js';
import { drilldownTransactions } from '../assets/js/analyticsNavigation.js';
import { monthlyBreakdown } from '../assets/js/monthlyBreakdown.js';

const now = new Date(2026, 10, 18, 12);
const row = (id, DateTime, Amount, Category, Subcategory) => ({ id, DateTime, Amount, Category, Subcategory });
const rows = [
  row('before-cutoff', '2026-08-03T12:00:00', -500, 'Food & Dining', 'Pizza'),
  row('pizza', '2026-08-22T12:00:00', -25, 'Food & Dining', 'Pizza'),
  row('refund', '2026-08-23T12:00:00', 25, 'Food & Dining', 'Pizza'),
  row('another-parent', '2026-08-24T12:00:00', -7, 'Travel', 'Pizza'),
  row('excluded', '2026-10-12T12:00:00', -100, 'Food & Dining', 'Pizza'),
  row('blank-classification', '2026-10-01T12:00:00', -13, '', ''),
  row('literal-uncategorized', '2026-10-01T12:00:00', -19, 'Uncategorized', ''),
  row('invalid', 'bad-date', -200, 'Food & Dining', 'Pizza'),
];
const datasetMonths = ['2026-10', '2026-08'];

test('monthly totals reconcile with Analytics and distinguish no transactions from a zero balance', () => {
  const exclusions = createAnalyticsExclusions();
  exclusions.transactions.add('excluded');
  const model = analyticsModel(rows, exclusions, 'last_3_months', '', now);
  const expenses = monthlyBreakdown(model, '', 'expenses', datasetMonths);
  const income = monthlyBreakdown(model, '', 'income', datasetMonths);
  const net = monthlyBreakdown(model, '', 'net', datasetMonths);
  assert.deepEqual(expenses.months.map(month => month.key), ['2026-08', '2026-09', '2026-10', '2026-11']);
  assert.equal(expenses.total.total.amount, -model.expenses);
  assert.equal(income.total.total.amount, model.income);
  assert.equal(net.total.total.amount, model.net);
  assert.deepEqual(expenses.groups.map(group => group.name), ['Food & Dining', 'Uncategorized', '(No category)', 'Travel']);
  const pizza = net.groups.find(group => group.name === 'Food & Dining').children[0];
  assert.deepEqual(pizza.months.get('2026-08'), { amount: 0, count: 2 });
  assert.equal(pizza.months.has('2026-09'), false);
  assert.deepEqual(drilldownTransactions(rows, exclusions, {
    ...pizza.filters, exactClassification: true, sourcePeriod: model.period,
    period: 'specific_month', month: '2026-08', now: model.now,
  }).map(t => t.id), ['pizza', 'refund']);
});

test('blank classifications stay distinct from a literal category and an empty selected month remains visible', () => {
  const exclusions = createAnalyticsExclusions();
  const october = analyticsModel(rows, exclusions, 'specific_month', '2026-10', now);
  const matrix = monthlyBreakdown(october, '2026-10', 'expenses', datasetMonths);
  const blank = matrix.groups.find(group => group.filters.category === '').children[0];
  assert.equal(blank.total.amount, -13);
  assert.deepEqual(drilldownTransactions(rows, exclusions, {
    ...blank.filters, exactClassification: true, kind: 'expenses', period: 'specific_month',
    month: '2026-10', now: october.now,
  }).map(t => t.id), ['blank-classification']);
  const empty = analyticsModel(rows, exclusions, 'specific_month', '2026-09', now);
  const emptyMatrix = monthlyBreakdown(empty, '2026-09', 'net', datasetMonths);
  assert.deepEqual(emptyMatrix.months.map(month => month.key), ['2026-09']);
  assert.deepEqual(emptyMatrix.groups, []);
});

test('overall uses the dataset month list even when data in one of those months cannot be counted', () => {
  const exclusions = createAnalyticsExclusions();
  exclusions.categories.add('Food & Dining');
  const model = analyticsModel(rows, exclusions, 'overall', '', now);
  const months = ['2026-10', '2026-08', '2023-01'];
  const matrix = monthlyBreakdown(model, '', 'net', months);
  assert.deepEqual(matrix.months.map(month => month.key), ['2023-01', '2026-08', '2026-10']);
  assert.equal(matrix.total.months.has('2023-01'), false);
  assert.deepEqual(months, ['2026-10', '2026-08', '2023-01']);
});

test('category and subcategory rows can sort by magnitude, name or signed total', () => {
  const date = '2026-10-12T12:00:00';
  const entries = [
    row('1', date, 90, 'Art', 'Zest'),
    row('2', date, -70, 'Art', 'Apricot'),
    row('3', date, 10, 'Art', 'Mango'),
    row('4', date, -100, 'Bills', 'Power'),
    row('5', date, 100, 'Credit', 'Refunds'),
  ];
  const model = analyticsModel(entries, createAnalyticsExclusions(), 'overall', '', now);
  const orders = [
    [undefined, ['Bills', 'Credit', 'Art'], ['Zest', 'Apricot', 'Mango']],
    ['name-asc', ['Art', 'Bills', 'Credit'], ['Apricot', 'Mango', 'Zest']],
    ['name-desc', ['Credit', 'Bills', 'Art'], ['Zest', 'Mango', 'Apricot']],
    ['total-desc', ['Credit', 'Art', 'Bills'], ['Zest', 'Mango', 'Apricot']],
    ['total-asc', ['Bills', 'Art', 'Credit'], ['Apricot', 'Mango', 'Zest']],
  ];
  for (const [order, categories, subcategories] of orders) {
    const matrix = monthlyBreakdown(model, '', 'net', ['2026-10'], order);
    assert.deepEqual(matrix.groups.map(group => group.name), categories, order);
    assert.deepEqual(matrix.groups.find(group => group.name === 'Art').children.map(child => child.name), subcategories, order);
    assert.deepEqual(matrix.total.total, { amount: 30, count: 5 });
  }
});
