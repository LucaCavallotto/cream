const periods = [
  ['overall', 'Overall'],
  ['current_month', 'Current Month'],
  ['specific_month', 'Specific Month...'],
  ['last_3_months', 'Last 3 Months'],
  ['last_6_months', 'Last 6 Months'],
  ['last_12_months', 'Last 12 Months'],
];

export default function AnalyticsPeriodControls({ period, month, months, dispatch, matrix = false }) {
  const periodId = matrix ? 'breakdownTimePeriod' : 'analyticsTimePeriod';
  return (
    <div className="analytics-period-controls">
      <label htmlFor={periodId} className="form-label mb-0 text-nowrap fw-semibold small text-muted text-uppercase">Time Period:</label>
      <select id={periodId} className="form-select shadow-sm" style={{ maxWidth: 200 }}
        value={period} onChange={event => dispatch({ type: 'analyticsPeriod', value: event.target.value })}>
        {periods.map(([value, label]) => <option key={value} value={value}>{label}</option>)}
      </select>
      <div id={matrix ? 'breakdownMonthSelectContainer' : 'monthSelectContainer'} className={period === 'specific_month' ? '' : 'd-none'}>
        <select id={matrix ? 'breakdownSpecificMonth' : 'analyticsSpecificMonth'} aria-label="Specific month"
          className="form-select shadow-sm" style={{ maxWidth: 180 }} value={month}
          onChange={event => dispatch({ type: 'analyticsMonth', value: event.target.value })}>
          {months.map(value => (
            <option key={value} value={value}>
              {new Date(`${value}-01T12:00:00`).toLocaleString('en-GB', { month: 'long', year: 'numeric' })}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
