import NeedWantSummary from './NeedWantSummary.jsx';
import { useEffect, useMemo, useRef, useState } from 'react';
import AnalyticsChart from './AnalyticsChart.jsx';
import { analyticsModel } from '../../assets/js/analyticsModel.js';
import { isValidTransactionDate } from '../../assets/js/datasetHealth.js';
import AnalyticsFilters from './AnalyticsFilters.jsx';
import Money from './Money.jsx';

function ChartCard({ type, model, active, theme, reducedMotion }) {
  const title = `${type === 'pie' ? 'Expenses by Category' : 'Monthly Cash Flow Trend'} (${model.periodLabel})`;
  return (
    <div className={`analytics-chart chart-card-${type}`}>
      <div className="card shadow-sm h-100">
        <div className="card-header bg-transparent border-bottom-0">
          <h5 className="card-title mb-0">{title}</h5>
        </div>
        <div className="card-body">
          <AnalyticsChart type={type} model={model} active={active} theme={theme} reducedMotion={reducedMotion} id={type === 'pie' ? 'categoryPieChart' : 'cashFlowLineChart'} />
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

function PeriodHighlights({ model, onDrilldown }) {
  const sections = [
    { heading: 'Top spending', kind: 'expenses', groups: model.spending, total: model.expenses, tagField: 'expenses' },
    { heading: 'Top income', kind: 'income', groups: model.incomeGroups, total: model.income, tagField: 'income' },
  ];
  return (
    <section className="cream-panel period-highlights mb-4" aria-labelledby="highlightsHeading">
      <h2 id="highlightsHeading">Period highlights</h2>
      <div className="highlights-columns">
        {sections.map(({ heading, kind, groups, total, tagField }) => {
          const spending = kind === 'expenses';
          const ranked = groups.flatMap(group => group.subcategories.map(([subcategory, amount]) => ({
            category: group.name, subcategory, amount,
          }))).sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category) || a.subcategory.localeCompare(b.subcategory)).slice(0, 3);
          const highest = model.tags.reduce((max, tag) => Math.max(max, tag[tagField]), 0);
          const topTags = model.tags.filter(tag => highest > 0 && tag[tagField] === highest);
          return <div key={kind} className={spending ? 'highlight-spending' : 'highlight-income'}>
            <h3>{heading}</h3>
            {ranked.length === 0 && <p>No {kind} in this period.</p>}
            <ol>
              {ranked.map(({ category, subcategory, amount }) => {
                const label = category + ' → ' + subcategory;
                return <li key={JSON.stringify([category, subcategory])}>
                  <strong>{label}</strong>
                  <ViewTransactions name={label} scope={{ kind, category, subcategory, label }} onDrilldown={onDrilldown} />
                  <div className="highlight-amount"><Money value={spending ? -amount : amount} signed /> <small>{(100 * amount / total).toFixed(1)}%</small></div>
                </li>;
              })}
            </ol>
            <h4>{spending ? 'Top spending tag' : 'Top income tag'}</h4>
            {topTags.length ? topTags.map(tag => <div key={tag.name}>
              <strong>{tag.name}</strong>
              <ViewTransactions name={tag.name} scope={{ kind: 'tags', tag: tag.name, side: kind, label: tag.name + ' · ' + heading }} onDrilldown={onDrilldown} />
              <div className="highlight-amount"><Money value={spending ? -highest : highest} signed /></div>
            </div>) : <p className="text-muted">No tagged {spending ? 'expenses' : 'income'}.</p>}
          </div>;
        })}
      </div>
    </section>
  );
}

function Breakdown({ kind, groups, onDrilldown }) {
  const [showAll, setShowAll] = useState(false),
    [expanded, setExpanded] = useState(new Set());
  const tag = kind === 'tags',
    income = kind === 'income';
  const title = tag
    ? 'Detailed Tags Breakdown'
    : income
      ? 'Detailed Income Breakdown'
      : 'Detailed Spending Breakdown';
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
  const color = tag ? 'info' : income ? 'success' : 'primary';
  const orderedGroups = tag
    ? [...groups].sort((a, b) => a.total - b.total || a.name.localeCompare(b.name))
    : groups;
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
      <div className="card shadow-sm h-100">
        <div className="card-header bg-transparent border-bottom-0 d-flex justify-content-between align-items-center">
          <h5 className="card-title mb-0">
            {title}
          </h5>
        </div>
        <div className="card-body p-0">
          <div id={listId} className="list-group list-group-flush">
            {groups.length ? (
              orderedGroups.slice(0, showAll ? groups.length : 5).map((group) => {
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
                              className={`category-amount-badge ${tag ? netTone : 'text-success'}`}
                              style={{ fontSize: '1.1rem', fontWeight: 700 }}
                            >
                              <Money value={kind === 'expenses' ? -amount : amount} signed={income || (tag && amount > 0)} />
                            </span>
                            {!tag && <div className="text-muted small">{percent.toFixed(1)}%</div>}
                          </div>
                        </div>
                        {!tag && <div className="category-progress">
                          <div
                            className={`category-progress-bar ${tag ? 'bg-info' : income ? 'bg-success' : ''}`}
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
                            <span className="text-muted">Net <ViewTransactions small name="Net" scope={{ kind, tag: group.name, label: group.name + " · Net" }} onDrilldown={onDrilldown} /></span>
                            <span className={`fw-semibold ${netTone}`}>
                              <Money value={group.total} signed={group.total > 0} />
                            </span>
                          </div>
                          <div className="subcategory-item d-flex justify-content-between align-items-center">
                            <span className="text-muted">Income <ViewTransactions small name="Income" scope={{ kind, tag: group.name, side: 'income', label: group.name + " · Income" }} onDrilldown={onDrilldown} /></span>
                            <span className="fw-semibold text-success">
                              <Money value={group.income} signed />
                            </span>
                          </div>
                          <div className="subcategory-item d-flex justify-content-between align-items-center">
                            <span className="text-muted">Expenses <ViewTransactions small name="Expenses" scope={{ kind, tag: group.name, side: 'expenses', label: group.name + " · Expenses" }} onDrilldown={onDrilldown} /></span>
                            <span className="fw-semibold text-danger">
                              <Money value={-group.expenses} />
                            </span>
                          </div>
                          <div className="tag-spending-categories" role="group" aria-label={`Spending categories for ${group.name}`}>
                            <p className="tag-spending-title">Spending by category</p>
                            {group.spending.length ? group.spending.map(([category, amount]) => (
                              <div key={category} className="subcategory-item d-flex justify-content-between align-items-center gap-3">
                                <span className="text-muted">{category}<ViewTransactions small name={category} scope={{ kind, tag: group.name, side: "expenses", category, label: group.name + " · " + category }} onDrilldown={onDrilldown} /></span>
                                <span className="fw-semibold text-danger"><Money value={-amount} /></span>
                              </div>
                            )) : <p className="tag-spending-empty">No expenses for this tag in the selected period.</p>}
                          </div>
                        </>
                      ) : (
                        group.subcategories.map(([sub, amount]) => (
                          <div
                            key={sub}
                            className="subcategory-item d-flex justify-content-between align-items-center"
                          >
                            <span className="text-muted">{sub}</span>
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
          className={`card-footer bg-transparent border-top-0 text-center pb-3 ${groups.length > 5 ? '' : 'd-none'}`}
        >
          <button
            id={showId}
            className={`btn btn-link text-decoration-none fw-semibold ${kind === 'expenses' ? '' : `text-${color}`}`}
            onClick={() => setShowAll((value) => !value)}
          >
            {showAll ? 'Show Less' : `Show More (${groups.length - 5} others)`}{' '}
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
  active,
  theme,
  reducedMotion,
}) {
  const reviewed = useRef(0);
  useEffect(() => {
    if (!active || !reviewRequest || reviewed.current === reviewRequest) return;
    reviewed.current = reviewRequest;
    const ids = [];
    if (state.analyticsExclusions.categories.size || state.analyticsExclusions.subcategories.size) ids.push('analyticsExclusionsPanel');
    if (state.analyticsExclusions.transactions.size) ids.push('analyticsTransactionExclusionsPanel');
    for (const id of ids) document.getElementById(id).open = true;
    const first = document.getElementById(ids[0]);
    first?.querySelector('summary')?.focus({ preventScroll: true });
    first?.scrollIntoView({ block: 'start', behavior: 'instant' });
  }, [active, reviewRequest, state.analyticsExclusions]);
  const period = state.analyticsPeriod;
  const setPeriod = value => dispatch({ type: 'analyticsPeriod', value });
  const [month, setMonth] = useState('');
  const months = useMemo(
    () =>
      [
        ...new Set(
          state.transactions
            .filter(
              (t) =>
                Number.isFinite(t.Amount) && isValidTransactionDate(t.DateTime),
            )
            .map((t) => {
              const d = new Date(t.DateTime);
              return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
            }),
        ),
      ]
        .sort()
        .reverse(),
    [state.transactions],
  );
  const selectedMonth = months.includes(month) ? month : months[0] || '';
  const model = useMemo(
    () =>
      analyticsModel(
        state.transactions,
        state.analyticsExclusions,
        period,
        selectedMonth,
      ),
    [state.transactions, state.analyticsExclusions, period, selectedMonth],
  );
  const openDrilldown = (scope) => onDrilldown({ ...scope, period, month: selectedMonth, now: new Date().toISOString(), label: `${scope.label} · ${model.periodLabel}` });
  return (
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
            <Money value={model.net} signed fit={active} />
          </h2>
        </div>
        <div className="analytics-in-out">
          <div>
            <span className="eyebrow">↙ MONEY IN</span>
            <h2 id="metricIncome" className="positive">
              <Money value={model.income} fit={active} />
            </h2>
          </div>
          <div>
            <span className="eyebrow">↗ MONEY OUT</span>
            <h2 id="metricExpenses" className="negative">
              <Money value={model.expenses} fit={active} />
            </h2>
          </div>
        </div>
        <div className="analytics-comparison">
          <p className="eyebrow">MONTHLY SPEND COMPARISON</p>
          <div>
            <span className="analytics-kpi-label">Current month</span>
            <div className="comparison-value">
              <strong id="metricCurrentMonth"><Money value={model.current} fit={active} /></strong>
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
            <div className="comparison-value"><strong id="metricPrevMonth"><Money value={model.previous} fit={active} /></strong></div>
          </div>
        </div>
      </div>
      <PeriodHighlights model={model} onDrilldown={openDrilldown} />
      <NeedWantSummary rows={model.rows} />
      <div className="analytics-charts">
        <ChartCard
          type="line"
          model={model}
          active={active}
          theme={theme}
          reducedMotion={reducedMotion}
        />
        <ChartCard
          type="pie"
          model={model}
          active={active}
          theme={theme}
          reducedMotion={reducedMotion}
        />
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
}
