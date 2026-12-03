import NeedWantSummary from './NeedWantSummary.jsx';
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import AnalyticsChart from './AnalyticsChart.jsx';
import { analyticsModel } from '../../assets/js/analyticsModel.js';
import PeriodHighlights from './PeriodHighlights.jsx';
import { isValidTransactionDate } from '../../assets/js/datasetHealth.js';
import AnalyticsFilters from './AnalyticsFilters.jsx';
import Money from './Money.jsx';
import MonthlyBreakdown from './MonthlyBreakdown.jsx';
import DatasetHealthCard from './DatasetHealthCard.jsx';
import { analyticsMonthKey } from '../../assets/js/analyticsScope.js';

function ChartCard({ type, model, active, theme, reducedMotion, onDrilldown }) {
  const title = type === 'pie' ? 'Expenses by Category' : 'Monthly Cash Flow Trend';
  return (
    <div className={`analytics-chart chart-card-${type}`}>
      <div className="card shadow-sm h-100">
        <div className="card-header bg-transparent border-bottom-0">
          <h2 className="card-title mb-0">
            {title} <span className="analytics-chart-period">({model.periodLabel})</span>
          </h2>
        </div>
        <div className="card-body">
          <AnalyticsChart type={type} model={model} active={active} theme={theme} reducedMotion={reducedMotion} onDrilldown={onDrilldown} id={type === 'pie' ? 'categoryPieChart' : 'cashFlowLineChart'} />
        </div>
      </div>
    </div>
  );
}

function ViewTransactions({ name, scope, onDrilldown, small = false }) {
  return (
    <button
      type="button"
      title="View Transactions"
      style={small ? { fontSize: '.75rem' } : undefined}
      className={`btn btn-sm btn-filter-tx ${small ? 'btn-outline-secondary py-0 px-2' : 'btn-link text-muted p-0 ms-1'}`}
      data-filter={name}
      onClick={(e) => {
        e.stopPropagation();
        onDrilldown(scope);
      }}
    >
      <i className="bi bi-search" />
    </button>
  );
}

const BREAKDOWN_PREVIEW_ROWS = 8;

function Breakdown({ kind, groups, onDrilldown }) {
  const [showAll, setShowAll] = useState(false),
    [expanded, setExpanded] = useState(new Set());
  const tag = kind === 'tags',
    income = kind === 'income';
  const title = tag
    ? 'Tags Breakdown'
    : income
      ? 'Income Breakdown'
      : 'Spending Breakdown';
  const listId = tag
    ? 'detailedTagsList'
    : income
      ? 'detailedIncomeList'
      : 'detailedCategoryList';
  const showId = tag
    ? 'btnShowMoreTags'
    : income
      ? 'btnShowMoreIncome'
      : 'btnShowMoreCategories';
  const orderedGroups = tag
    ? [...groups].sort((a, b) => a.total - b.total || a.name.localeCompare(b.name))
    : groups;
  const remaining = groups.length - BREAKDOWN_PREVIEW_ROWS;
  const total = groups.reduce(
    (sum, group) => sum + (tag ? group.volume : group.total),
    0,
  );
  const toggle = (name) =>
    setExpanded((previous) => {
      const next = new Set(previous);
      next.has(name) ? next.delete(name) : next.add(name);
      return next;
    });
  return (
    <div className={`analytics-breakdown breakdown-${kind}`}>
      <div className="card shadow-sm">
        <div className="card-header bg-transparent border-bottom-0">
          <h2 className="card-title mb-0">
            {title}
          </h2>
        </div>
        <div className="card-body p-0">
          <div id={listId} className="list-group list-group-flush">
            {groups.length ? (
              orderedGroups.slice(0, showAll ? groups.length : BREAKDOWN_PREVIEW_ROWS).map((group) => {
                const amount = group.total;
                const netTone = amount > 0 ? 'text-success' : amount < 0 ? 'text-danger' : 'text-body';
                const percent =
                  total > 0
                    ? ((tag ? group.volume : group.total) / total) * 100
                    : 0;
                return (
                  <div
                    key={group.name}
                    data-breakdown-key={encodeURIComponent(group.name)}
                    className={`category-item list-group-item p-0 border-bottom ${expanded.has(group.name) ? 'expanded' : ''}`}
                  >
                    <div
                      className="category-header d-flex align-items-center"
                      role="button"
                      tabIndex={0}
                      aria-expanded={expanded.has(group.name)}
                      aria-label={`Toggle ${group.name} breakdown`}
                      onKeyDown={(event) => {
                        if (
                          event.target === event.currentTarget &&
                          ['Enter', ' '].includes(event.key)
                        ) {
                          event.preventDefault();
                          toggle(group.name);
                        }
                      }}
                      onClick={() => toggle(group.name)}
                    >
                      <div className="flex-grow-1">
                        <div className="d-flex justify-content-between align-items-start mb-1">
                          <div className={tag ? "tag-name-row" : undefined}>
                            <span title={tag ? group.name : undefined}
                              className="fw-bold d-inline-block"
                              style={{ fontSize: '1.1rem' }}
                            >
                              {group.name}
                            </span>{' '}
                            <ViewTransactions
                              name={group.name}
                              scope={tag ? { kind, tag: group.name, label: group.name } : { kind, category: group.name, label: group.name }}
                              onDrilldown={onDrilldown}
                            />
                          </div>
                          <div className="text-end">
                            <span
                              className={`category-amount-badge ${tag ? netTone : ''}`}
                              style={{ fontSize: '1.1rem', fontWeight: 700 }}
                            >
                              <Money value={kind === 'expenses' ? -amount : amount} signed={income || (tag && amount > 0)} />
                            </span>
                            {!tag && <div className="text-muted small">{percent.toFixed(1)}%</div>}
                          </div>
                        </div>
                        {!tag && <div className="category-progress">
                          <div
                            className="category-progress-bar"
                            style={{ width: `${percent}%` }}
                          />
                        </div>}
                      </div>
                      <div className="ms-3">
                        <i className="bi bi-chevron-down chevron-icon text-muted" />
                      </div>
                    </div>
                    <div
                      className={`subcategory-list ${expanded.has(group.name) ? 'show' : ''}`}
                    >
                      {tag ? (
                        <>
                          <div className="subcategory-item d-flex justify-content-between align-items-center">
                            <span className="breakdown-label">Net <ViewTransactions small name="Net" scope={{ kind, tag: group.name, label: group.name + " · Net" }} onDrilldown={onDrilldown} /></span>
                            <span className={`fw-semibold ${netTone}`}>
                              <Money value={group.total} signed={group.total > 0} />
                            </span>
                          </div>
                          <div className="subcategory-item tag-income d-flex justify-content-between align-items-center">
                            <span className="breakdown-label">Income <ViewTransactions small name="Income" scope={{ kind, tag: group.name, side: 'income', label: group.name + " · Income" }} onDrilldown={onDrilldown} /></span>
                            <span className="fw-semibold text-success">
                              <Money value={group.income} signed />
                            </span>
                          </div>
                          <div className="subcategory-item tag-expenses d-flex justify-content-between align-items-center">
                            <span className="breakdown-label">Expenses <ViewTransactions small name="Expenses" scope={{ kind, tag: group.name, side: 'expenses', label: group.name + " · Expenses" }} onDrilldown={onDrilldown} /></span>
                            <span className="fw-semibold text-danger">
                              <Money value={-group.expenses} />
                            </span>
                          </div>
                          <div className="tag-spending-categories" role="group" aria-label={`Spending categories for ${group.name}`}>
                            <p className="tag-spending-title">Spending by category</p>
                            {group.spending.length ? group.spending.map(({ name: category, total, subcategories }) => {
                              const label = `${group.name} · ${category}`;
                              const scope = { kind, tag: group.name, side: 'expenses', category, label };
                              return (
                                <div key={category} className="tag-spending-category">
                                  <div className="subcategory-item tag-category-row">
                                    <span className="breakdown-label">{category}</span>
                                    <span className="text-danger"><Money value={-total} /></span>
                                    <ViewTransactions small name={category} scope={scope} onDrilldown={onDrilldown} />
                                  </div>
                                  <ul className="tag-subcategories" role="list" aria-label={`Subcategories for ${category}`}>
                                    {subcategories.map(([subcategory, amount]) => (
                                      <li key={subcategory} className="tag-category-row">
                                        <span className="breakdown-label">{subcategory}</span>
                                        <span className="text-danger"><Money value={-amount} /></span>
                                        <ViewTransactions small name={subcategory} scope={{ ...scope, subcategory, label: `${label} → ${subcategory}` }} onDrilldown={onDrilldown} />
                                      </li>
                                    ))}
                                  </ul>
                                </div>
                              );
                            }) : <p className="tag-spending-empty">No expenses for this tag in the selected period.</p>}
                          </div>
                        </>
                      ) : (
                        group.subcategories.map(([sub, amount]) => (
                          <div
                            key={sub}
                            className="subcategory-item d-flex justify-content-between align-items-center"
                          >
                            <span className="breakdown-label">{sub}</span>
                            <div className="d-flex align-items-center gap-2">
                              <span className="fw-semibold">
                                <Money value={kind === 'expenses' ? -amount : amount} signed={income} />
                              </span>
                              <ViewTransactions
                                name={sub}
                                scope={{ kind, category: group.name, subcategory: sub, label: `${group.name} → ${sub}` }}
                                onDrilldown={onDrilldown}
                                small
                              />
                            </div>
                          </div>
                        ))
                      )}
                    </div>
                  </div>
                );
              })
            ) : (
              <div className="p-4 text-center text-muted">
                No {tag ? 'tags' : income ? 'income' : 'expenses'} recorded for
                this period.
              </div>
            )}
          </div>
        </div>
        <div
          className={`card-footer bg-transparent border-top-0 text-center pb-3 ${remaining > 0 ? '' : 'd-none'}`}
        >
          <button
            id={showId}
            className="btn btn-link text-decoration-none fw-semibold"
            onClick={() => setShowAll((value) => !value)}
          >
            {showAll ? 'Show Less' : `Show More (${remaining} others)`}{' '}
            <i className={`bi bi-chevron-${showAll ? 'up' : 'down'}`} />
          </button>
        </div>
      </div>
    </div>
  );
}

export default function Analytics({
  reviewRequest,
  state,
  dispatch,
  onDrilldown,
  onView,
  health,
  onReviewHealth,
  onReviewExclusions,
  active,
  theme,
  reducedMotion,
}) {
  const reviewed = useRef(0);
  const matrixLink = useRef(null);
  const restoreLinkFocus = useRef(false);
  const monthly = state.analyticsView === 'monthly';
  const summaryActive = active && !monthly;
  const { categories, subcategories, transactions } = state.analyticsExclusions;
  useLayoutEffect(() => {
    if (!summaryActive || !restoreLinkFocus.current) return;
    restoreLinkFocus.current = false;
    matrixLink.current?.focus({ preventScroll: true });
  }, [summaryActive]);
  useEffect(() => {
    if (!summaryActive || !reviewRequest || reviewed.current === reviewRequest) return;
    reviewed.current = reviewRequest;
    const ids = [];
    if (state.analyticsExclusions.categories.size || state.analyticsExclusions.subcategories.size) ids.push('analyticsExclusionsPanel');
    if (state.analyticsExclusions.transactions.size) ids.push('analyticsTransactionExclusionsPanel');
    for (const id of ids) document.getElementById(id).open = true;
    const first = document.getElementById(ids[0]);
    first?.querySelector('summary')?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [summaryActive, reviewRequest, state.analyticsExclusions]);
  const period = state.analyticsPeriod;
  const setPeriod = value => dispatch({ type: 'analyticsPeriod', value });
  const [month, setMonth] = useState('');
  const months = useMemo(
    () =>
      [
        ...new Set(
          state.transactions
            .filter(t => isValidTransactionDate(t.DateTime))
            .map(t => analyticsMonthKey(new Date(t.DateTime))),
        ),
      ]
        .sort()
        .reverse(),
    [state.transactions],
  );
  const selectedMonth = months.includes(month) ? month : months[0] || '';
  const model = useMemo(
    () => analyticsModel(state.transactions, state.analyticsExclusions, period, selectedMonth),
    [state.transactions, state.analyticsExclusions, period, selectedMonth],
  );
  const openDrilldown = (scope) => onDrilldown({ ...scope, period, month: selectedMonth, now: model.now, label: `${scope.label} · ${model.periodLabel}` });
  const summary = (
    <>
      <div className="page-heading">
        <div>
          <h1>Analytics</h1>
          <p className="page-description">Explore cash flow and spending over time.</p>
        </div>
      </div>
      <div className="analytics-toolbar">
        <div className="analytics-period-controls">
          <label
            htmlFor="analyticsTimePeriod"
            className="form-label mb-0 text-nowrap fw-semibold small text-muted text-uppercase"
          >
            Time Period:
          </label>
          <select
            id="analyticsTimePeriod"
            className="form-select shadow-sm"
            style={{ maxWidth: 200 }}
            value={period}
            onChange={(e) => setPeriod(e.target.value)}
          >
            {[
              ['overall', 'Overall'],
              ['current_month', 'Current Month'],
              ['specific_month', 'Specific Month...'],
              ['last_3_months', 'Last 3 Months'],
              ['last_6_months', 'Last 6 Months'],
              ['last_12_months', 'Last 12 Months'],
            ].map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
          <div
            id="monthSelectContainer"
            className={period === 'specific_month' ? '' : 'd-none'}
          >
            <select
              id="analyticsSpecificMonth"
              aria-label="Specific month"
              className="form-select shadow-sm"
              style={{ maxWidth: 180 }}
              value={selectedMonth}
              onChange={(e) => setMonth(e.target.value)}
            >
              {months.map((value) => (
                <option key={value} value={value}>
                  {new Date(`${value}-01T12:00:00`).toLocaleString('en-GB', {
                    month: 'long',
                    year: 'numeric',
                  })}
                </option>
              ))}
            </select>
          </div>
        </div>
        <a ref={matrixLink} href="#category-breakdown" className="btn btn-link" onClick={event => {
          event.preventDefault();
          onView('monthly');
        }}>
          Category breakdown <i className="bi bi-arrow-right" aria-hidden="true" />
        </a>
      </div>
      <AnalyticsFilters
        transactions={state.transactions}
        exclusions={state.analyticsExclusions}
        onChange={(value) => dispatch({ type: 'exclusions', value })}
        model={model}
      />
      <div
        id="analyticsNoData"
        className={`alert alert-secondary ${model.rows.length ? 'd-none' : ''}`}
        role="status"
      >
        No transactions remain for the selected period and exclusions.
      </div>
      <div className="analytics-summary">
        <div className="analytics-net">
          <p className="eyebrow">NET FLOW · {model.periodLabel}</p>
          <h2
            id="metricDelta"
            className={model.net >= 0 ? 'positive' : 'negative'}
          >
            <Money value={model.net} signed fit={summaryActive} />
          </h2>
        </div>
        <div className="analytics-in-out">
          <div>
            <span className="eyebrow">↙ MONEY IN</span>
            <h2 id="metricIncome" className="positive">
              <Money value={model.income} fit={summaryActive} />
            </h2>
          </div>
          <div>
            <span className="eyebrow">↗ MONEY OUT</span>
            <h2 id="metricExpenses" className="negative">
              <Money value={model.expenses} fit={summaryActive} />
            </h2>
          </div>
        </div>
        <div className="analytics-comparison">
          <p className="eyebrow">MONTHLY SPEND COMPARISON</p>
          <div>
            <span className="analytics-kpi-label">Current month</span>
            <div className="comparison-value">
              <strong id="metricCurrentMonth"><Money value={model.current} fit={summaryActive} /></strong>
              <span
                id="metricComparisonPercent"
                className={
                  model.current > model.previous ? 'negative' : 'positive'
                }
              >
                ({model.percent >= 0 ? '+' : ''}
                {model.percent.toFixed(1)}%)
              </span>
            </div>
          </div>
          <div>
            <span className="analytics-kpi-label">Previous month</span>
            <div className="comparison-value"><strong id="metricPrevMonth"><Money value={model.previous} fit={summaryActive} /></strong></div>
          </div>
        </div>
      </div>
      <PeriodHighlights active={summaryActive} model={model} onDrilldown={openDrilldown} />
      <div className="analytics-charts">
        <ChartCard
          type="line"
          model={model}
          active={summaryActive}
          theme={theme}
          reducedMotion={reducedMotion}
          onDrilldown={onDrilldown}
        />
        <NeedWantSummary rows={model.rows} />
        <ChartCard
          type="pie"
          model={model}
          active={summaryActive}
          theme={theme}
          reducedMotion={reducedMotion}
        />
        <DatasetHealthCard health={health} onReview={onReviewHealth} />
      </div>
      <div className="analytics-breakdowns">
        <Breakdown
          kind="expenses"
          groups={model.spending}
          onDrilldown={openDrilldown}
        />
        <Breakdown
          kind="income"
          groups={model.incomeGroups}
          onDrilldown={openDrilldown}
        />
        <Breakdown
          kind="tags"
          groups={model.tags}
          onDrilldown={openDrilldown}
        />
      </div>
    </>
  );
  return (
    <>
      {monthly && (
        <MonthlyBreakdown model={model} selectedMonth={selectedMonth} datasetMonths={months} active={active} onDrilldown={onDrilldown}
          hasExclusions={Boolean(categories.size || subcategories.size || transactions.size)}
          onReviewExclusions={onReviewExclusions}
          onBack={() => {
            restoreLinkFocus.current = true;
            onView('summary');
          }} />
      )}
      <div hidden={monthly}>{summary}</div>
    </>
  );
}
