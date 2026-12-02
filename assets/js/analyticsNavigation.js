import { analyticsCutoff, filterAnalyticsPeriod, selectAnalyticsTransactions } from './analyticsScope.js';
import { createTransactionFilters, matchesTransactionFilters } from './transactionFilters.js';
function localDay(date) {
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, '0'), String(date.getDate()).padStart(2, '0')].join('-');
}

function drilldownFilters(scope) {
  const filters = createTransactionFilters();
  if (!scope || typeof scope !== 'object') return filters;
  const side = scope.kind === 'tags' ? scope.side : scope.kind;
  filters.type = side === 'expenses' ? 'expense' : side || '';
  filters.tag = scope.kind === 'tags' ? scope.tag : '';
  if (scope.category !== undefined) filters.category = JSON.stringify(scope.category);
  if (scope.subcategory !== undefined) filters.subcategory = JSON.stringify([scope.category, scope.subcategory]);
  const now = new Date(scope.now);
  if (scope.period === 'current_month' || (scope.period === 'specific_month' && scope.month)) {
    const month = scope.period === 'specific_month' ? new Date(scope.month + '-01T12:00:00') : now;
    filters.from = localDay(new Date(month.getFullYear(), month.getMonth(), 1));
    filters.to = localDay(new Date(month.getFullYear(), month.getMonth() + 1, 0));
  }
  const cutoff = analyticsCutoff(scope.period, now);
  if (cutoff) filters.from = localDay(cutoff);
  return filters;
}

export function beginAnalyticsDrilldown(state, filter, searchText, scrollY, returnTab = 'Analytics', returnView) {
  // Keep the original ledger context while returning to the view that opened the drilldown.
  state.analyticsReturnContext ??= {
    searchQuery: state.searchQuery,
    searchText,
    sort: { ...state.sort },
    scrollY,
    returnTab,
    returnView,
  };
  const context = state.analyticsReturnContext;
  if (context.returnTab !== returnTab || context.returnView !== returnView) {
    state.analyticsReturnContext = { ...context, scrollY, returnTab, returnView };
  }
  if (state.transactionFilters) {
    state.analyticsReturnContext.transactionFilters ??= {
      ...state.transactionFilters,
    };
    state.transactionFilters = drilldownFilters(filter);
  }
  state.analyticsDrilldown = typeof filter === 'object' ? filter : null;
  state.searchQuery = typeof filter === 'string' ? filter.toLowerCase() : '';
  state.searchText = typeof filter === 'string' ? filter : '';
}

export function finishAnalyticsDrilldown(state) {
  const context = state.analyticsReturnContext;
  if (!context) return null;
  state.searchQuery = context.searchQuery;
  state.sort = { ...context.sort };
  if (context.transactionFilters)
    state.transactionFilters = { ...context.transactionFilters };
  state.analyticsDrilldown = null;
  state.analyticsReturnContext = null;
  return context;
}

export function drilldownTransactions(transactions, exclusions, scope, filters) {
  if (!scope) return transactions.filter(t => matchesTransactionFilters(t, filters || {}));
  const initial = drilldownFilters(scope);
  const selected = filters || initial;
  let rows = selectAnalyticsTransactions(transactions, exclusions).included;
  if (selected.from === initial.from && selected.to === initial.to) {
    const now = new Date(scope.now);
    if (scope.sourcePeriod) rows = filterAnalyticsPeriod(rows, scope.sourcePeriod, scope.month, now);
    rows = filterAnalyticsPeriod(rows, scope.period, scope.month, now);
  }
  if (scope.exactClassification) return rows.filter(t => matchesTransactionFilters(t, selected));
  return rows.filter(t => matchesTransactionFilters({
    ...t,
    Category: selected.category === JSON.stringify('Uncategorized') ? t.Category || 'Uncategorized' : t.Category,
    Subcategory: selected.subcategory === initial.subcategory && scope.subcategory === '(No Subcategory)' ? t.Subcategory || '(No Subcategory)' : t.Subcategory,
  }, selected));
}
