import { useLayoutEffect, useMemo, useRef, useState } from 'react';
import { breakdownBands, monthlyBreakdown } from '../../assets/js/monthlyBreakdown.js';
import { formatMoney } from '../../assets/js/money.js';
import Money from './Money.jsx';

const modes = [
  ['net', 'Net'],
  ['expenses', 'Spending'],
  ['income', 'Income'],
];

const heatLevels = ['6%', '12%', '22%', '38%'];

function highlightColumn(table, index) {
  const highlighted = table.querySelectorAll('.monthly-column-hover');
  if (highlighted[0]?.cellIndex === index && highlighted.length === table.rows.length) return;
  highlighted.forEach(cell => cell.classList.remove('monthly-column-hover'));
  if (index === undefined) return;
  for (const row of table.rows) row.cells[index]?.classList.add('monthly-column-hover');
}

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
        ) : <span className="monthly-empty-cell" aria-label="No transactions">—</span>}
      </td>
    );
  });
}

export default function MonthlyBreakdown({ model, selectedMonth, datasetMonths, active, hasExclusions, periodControls, onReviewExclusions, onDrilldown }) {
  const [mode, setMode] = useState('net');
  const [order, setOrder] = useState('magnitude');
  const [expanded, setExpanded] = useState(new Set());
  const [opened, setOpened] = useState(active);
  const shouldRender = active || opened;
  const lastCell = useRef(null);
  const scrollArea = useRef(null);
  const table = useRef(null);
  const position = useRef(null);
  const matrix = useMemo(
    () => shouldRender ? monthlyBreakdown(model, selectedMonth, mode, datasetMonths, order) : null,
    [shouldRender, model, selectedMonth, mode, datasetMonths, order],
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
  useLayoutEffect(() => {
    if (!active || !hasMonths) return;
    const area = scrollArea.current;
    const grid = table.current;
    const header = grid.tHead.rows[0];
    const first = header.cells[0];
    const last = header.cells[header.cells.length - 1];
    const updateShadows = () => {
      const bounds = grid.getBoundingClientRect();
      const left = first.getBoundingClientRect().left;
      const right = last.getBoundingClientRect().right;
      const scrolledStart = left - bounds.left > 1;
      const moreEnd = bounds.right - right > 1;
      area.toggleAttribute('data-scrolled-start', scrolledStart);
      area.toggleAttribute('data-more-end', moreEnd);
      area.toggleAttribute('data-overlay-scrollbar',
        (scrolledStart || moreEnd) && area.offsetHeight - area.clientHeight < 2);
    };
    updateShadows();
    const observer = new ResizeObserver(updateShadows);
    observer.observe(area);
    observer.observe(grid);
    area.addEventListener('scroll', updateShadows, { passive: true });
    return () => {
      observer.disconnect();
      area.removeEventListener('scroll', updateShadows);
      highlightColumn(grid);
    };
  }, [active, hasMonths]);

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
          <div className="monthly-sort">
            <label htmlFor="breakdownSort" className="small text-muted text-nowrap">Sort by:</label>
            <select id="breakdownSort" className="form-select" value={order} onChange={event => setOrder(event.target.value)}>
              <option value="magnitude">Amount (absolute)</option>
              <option value="name-asc">Name A–Z</option>
              <option value="name-desc">Name Z–A</option>
              <option value="total-desc">Highest total</option>
              <option value="total-asc">Lowest total</option>
            </select>
          </div>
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
        <div className="monthly-breakdown-frame">
          <div className="monthly-breakdown-scroll" ref={scrollArea} role="region" aria-label="Category breakdown table" tabIndex={0}>
            <table ref={table} className="monthly-breakdown-table" aria-label="Totals by category, subcategory and month"
              onMouseOver={event => highlightColumn(event.currentTarget, event.target.closest('td, th')?.cellIndex)}
              onMouseLeave={event => highlightColumn(event.currentTarget)}>
              <thead>
                <tr>
                  <th scope="col">Category / Subcategory</th>
                  {months.map(({ key, label }) => (
                    <th scope="col" key={key} aria-label={label} title={label}>{label.slice(0, 3)} '{key.slice(2, 4)}</th>
                  ))}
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
                        <button type="button" className="monthly-toggle" title={group.name} aria-expanded={isExpanded} onClick={() => toggle(category)}>
                          <i className={`bi bi-chevron-${isExpanded ? 'down' : 'right'}`} aria-hidden="true" />
                          <span className="monthly-row-name">{group.name}</span>
                        </button>
                      </th>
                      <BreakdownAmounts row={group} months={months} mode={mode} onOpen={openTransactions} />
                    </tr>
                    {isExpanded && group.children.map(row => (
                      <tr className="monthly-subcategory" key={row.filters.subcategory}>
                        <th scope="row" title={row.name}><span className="monthly-row-name">{row.name}</span></th>
                        <BreakdownAmounts row={row} months={months} mode={mode} parent={group.name} onOpen={openTransactions} />
                      </tr>
                    ))}
                  </tbody>
                );
              })}
            </table>
            <div className="monthly-scrollbar-guard" aria-hidden="true" />
          </div>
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
