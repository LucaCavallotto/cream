import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { breakdownBands, monthlyBreakdown } from '../../assets/js/monthlyBreakdown.js';
import { formatMoney } from '../../assets/js/money.js';
import Money from './Money.jsx';

const modes = [
  ['net', 'Net'],
  ['expenses', 'Spending'],
  ['income', 'Income'],
];

const heatLevels = ['12%', '23%', '36%', '52%'];

function BreakdownAmounts({ row, months, mode, parent, onOpen }) {
  const label = parent ? `${parent} → ${row.name}` : row.name;
  const cells = months.map(month => [month.key, month.label, row.months.get(month.key)]);
  cells.push(['total', 'Period total', row.total]);
  return cells.map(([key, period, cell]) => {
    const heat = key !== 'total' && row.filters.category !== undefined && Math.abs(cell?.amount) >= 0.005;
    const band = heat ? breakdownBands.findLastIndex(({ minimum }) => Math.abs(cell.amount) >= minimum) : -1;
    return (
      <td key={key} className={band >= 0 ? (cell.amount > 0 ? 'monthly-inflow' : 'monthly-outflow') : undefined}
        style={band >= 0 ? { '--monthly-heat': heatLevels[band] } : undefined}>
        {cell?.count ? (
          <button type="button" className="monthly-amount"
            aria-label={`View transactions for ${label}, ${period}, ${formatMoney(cell.amount, mode === 'net')}`}
            onClick={event => onOpen(row.filters, key === 'total' ? null : key, `${label} · ${period}`, event.currentTarget)}>
            <Money value={cell.amount} signed={mode === 'net'} />
          </button>
        ) : <span className="monthly-empty" aria-label="No transactions">—</span>}
      </td>
    );
  });
}

export default function MonthlyBreakdown({ model, selectedMonth, datasetMonths, active, hasExclusions, periodControls, onReviewExclusions, onDrilldown }) {
  const [mode, setMode] = useState('net');
  const [expanded, setExpanded] = useState(new Set());
  const [opened, setOpened] = useState(active);
  const shouldRender = active || opened;
  const lastCell = useRef(null);
  const scrollArea = useRef(null);
  const position = useRef(null);
  const matrix = useMemo(
    () => shouldRender ? monthlyBreakdown(model, selectedMonth, mode, datasetMonths) : null,
    [shouldRender, model, selectedMonth, mode, datasetMonths],
  );
  const hasMonths = Boolean(matrix?.months.length);
  useLayoutEffect(() => {
    if (!active) return;
    setOpened(true);
    if (!position.current) return;
    scrollArea.current?.scrollTo(position.current);
    if (lastCell.current?.isConnected) lastCell.current.focus({ preventScroll: true });
    position.current = null;
    lastCell.current = null;
  }, [active]);

  if (!matrix) return null;
  const { months, total, groups } = matrix;
  const allExpanded = groups.every(group => expanded.has(group.filters.category));
  const anyExpanded = groups.some(group => expanded.has(group.filters.category));

  function toggle(category) {
    setExpanded(previous => {
      const next = new Set(previous);
      if (next.has(category)) next.delete(category);
      else next.add(category);
      return next;
    });
  }
  function openTransactions(filters, month, label, element) {
    lastCell.current = element;
    const { scrollLeft: left, scrollTop: top } = scrollArea.current;
    position.current = { left, top };
    onDrilldown({
      ...filters,
      exactClassification: true,
      kind: mode === 'net' ? undefined : mode,
      period: month ? 'specific_month' : model.period,
      month: month || selectedMonth,
      sourcePeriod: month ? model.period : undefined,
      now: model.now,
      label,
    });
  }
  return (
    <section className="monthly-breakdown" aria-labelledby="category-breakdown">
      <div className="monthly-breakdown-heading">
        <div className="monthly-title">
          <h1 id="category-breakdown">Category breakdown</h1>
          <div className="monthly-period">
            {periodControls}
            {hasExclusions && <button type="button" className="btn btn-link monthly-review" onClick={onReviewExclusions}>Review exclusions</button>}
          </div>
        </div>
        <div className="monthly-actions">
          <div className="monthly-controls" role="group" aria-label="Category rows">
            <button type="button" className="btn btn-outline-secondary" disabled={allExpanded}
              onClick={() => setExpanded(previous => new Set([...previous, ...groups.map(group => group.filters.category)]))}>
              Expand all
            </button>
            <button type="button" className="btn btn-outline-secondary" disabled={!anyExpanded}
              onClick={() => setExpanded(new Set())}>
              Collapse all
            </button>
          </div>
          <div className="monthly-controls monthly-modes" role="group" aria-label="Amounts to display">
            {modes.map(([value, name]) => (
              <button type="button" key={value} className="btn btn-outline-secondary" aria-pressed={mode === value}
                onClick={() => setMode(value)}>{name}</button>
            ))}
          </div>
        </div>
      </div>
      {hasMonths && (
        <div className="monthly-breakdown-scroll" ref={scrollArea} role="region" aria-label="Category breakdown table" tabIndex={0}>
          <table className="monthly-breakdown-table" aria-label="Totals by category, subcategory and month">
            <thead>
              <tr>
                <th scope="col">Category / Subcategory</th>
                {months.map(({ key, label }) => <th scope="col" key={key}>{label}</th>)}
                <th scope="col">Total</th>
              </tr>
              <tr className="monthly-total">
                <th scope="row">Total</th>
                <BreakdownAmounts row={total} months={months} mode={mode} onOpen={openTransactions} />
              </tr>
            </thead>
            {groups.map(group => {
              const category = group.filters.category;
              const isExpanded = expanded.has(category);
              return (
                <tbody key={category}>
                  <tr className="monthly-category">
                    <th scope="row">
                      <button type="button" className="monthly-toggle" aria-expanded={isExpanded} onClick={() => toggle(category)}>
                        <i className={`bi bi-chevron-${isExpanded ? 'down' : 'right'}`} aria-hidden="true" />
                        {group.name}
                      </button>
                    </th>
                    <BreakdownAmounts row={group} months={months} mode={mode} onOpen={openTransactions} />
                  </tr>
                  {isExpanded && group.children.map(row => (
                    <tr className="monthly-subcategory" key={row.filters.subcategory}>
                      <th scope="row">{row.name}</th>
                      <BreakdownAmounts row={row} months={months} mode={mode} parent={group.name} onOpen={openTransactions} />
                    </tr>
                  ))}
                </tbody>
              );
            })}
          </table>
        </div>
      )}
      {!groups.length ? (
        <p className="monthly-empty mt-3" role="status">No transactions match this mode, period and exclusions.</p>
      ) : (
        <div className="monthly-legend" aria-label="Heatmap scale">
          {mode === 'net' ? <span>Red · Outflow / Green · Inflow</span> : <span>{mode === 'income' ? 'Income' : 'Spending'}</span>}
          {breakdownBands.map(({ label }, index) => (
            <span key={label} className="monthly-band">
              <i aria-hidden="true" className={mode === 'income' ? 'monthly-inflow' : 'monthly-outflow'}
                style={{ '--monthly-heat': heatLevels[index] }} />
              {mode === 'net' && <i aria-hidden="true" className="monthly-inflow" style={{ '--monthly-heat': heatLevels[index] }} />}
              {label}
            </span>
          ))}
          <span>— No transactions</span>
        </div>
      )}
    </section>
  );
}
