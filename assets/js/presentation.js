import { analyticsModel } from './analyticsModel.js';

import { formatMoney } from './money.js';
export { formatMoney } from './money.js';

// The ticker uses the same validated, excluded scope as analytics, not market prices.
export function datasetTicker(model) {
  const items = [
    {
      key: 'net',
      label: 'NET FLOW',
      value: formatMoney(model.net, true),
      tone: model.net < 0 ? 'negative' : model.net > 0 ? 'positive' : 'neutral',
    },
    {
      key: 'income',
      label: 'INCOME',
      value: formatMoney(model.income),
      tone: model.income > 0 ? 'positive' : 'neutral',
    },
    {
      key: 'expenses',
      label: 'EXPENSES',
      value: formatMoney(model.expenses),
      tone: model.expenses > 0 ? 'negative' : 'neutral',
    },
    {
      key: 'records',
      label: 'INCLUDED',
      value: `${model.rows.length} transaction${model.rows.length === 1 ? '' : 's'}`,
      tone: 'neutral',
    },
  ];
  model.spending
    .slice(0, 4)
    .forEach((group) =>
      items.push({
        key: `category:${group.name}`,
        label: group.name.toUpperCase(),
        value: formatMoney(group.total),
        tone: 'neutral',
      }),
    );
  for (const group of model.incomeGroups.slice(0, 2)) {
    items.push({
      key: `income-category:${group.name}`,
      label: `INCOME · ${group.name.toUpperCase()}`,
      value: formatMoney(group.total, true),
      tone: 'positive',
    });
  }
  const spendingMonths = model.monthly.filter(month => month.expenses > 0)
    .sort((a, b) => a.expenses - b.expenses);
  const mostSpent = spendingMonths.at(-1);
  const leastSpent = spendingMonths[0];
  if (mostSpent) {
    items.push({
      key: 'most-spent',
      label: `HIGHEST SPEND · ${mostSpent.label.toUpperCase()}`,
      value: formatMoney(mostSpent.expenses),
      tone: 'neutral',
    });
    if (leastSpent.expenses < mostSpent.expenses) {
      items.push({
        key: 'least-spent',
        label: `LOWEST SPEND · ${leastSpent.label.toUpperCase()}`,
        value: formatMoney(leastSpent.expenses),
        tone: 'neutral',
      });
    }
  }
  const bestNetMonth = model.monthly.reduce((best, month) => {
    const bestNet = best ? best.income - best.expenses : 0;
    return month.income - month.expenses > bestNet ? month : best;
  }, null);
  if (bestNetMonth) {
    items.push({
      key: 'best-net',
      label: `BEST NET · ${bestNetMonth.label.toUpperCase()}`,
      value: formatMoney(bestNetMonth.income - bestNetMonth.expenses, true),
      tone: 'positive',
    });
  }
  if (model.selection.excluded.length)
    items.push({
      key: 'excluded',
      label: 'EXCLUDED',
      value: `${model.selection.excluded.length} transaction${model.selection.excluded.length === 1 ? '' : 's'}`,
      tone: 'neutral',
    });
  if (model.selection.invalidCount)
    items.push({
      key: 'invalid',
      label: 'NEEDS REPAIR',
      value: `${model.selection.invalidCount} record${model.selection.invalidCount === 1 ? '' : 's'}`,
      tone: 'neutral',
    });
  return items;
}

export function overviewModel(transactions, exclusions, now = new Date()) {
  return analyticsModel(transactions, exclusions, 'overall', '', now);
}
