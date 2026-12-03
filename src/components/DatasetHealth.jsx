import { confirmAction } from './appDialog.js';
import Money from './Money.jsx';
import { formatDate } from '../../assets/js/dateTime.js';
import { useState } from 'react';
import {
  isValidTransactionDate,
  HEALTH_CHECKS,
} from '../../assets/js/datasetHealth.js';

export default function DatasetHealth({
  report,
  catalog,
  onBulk,
  viewOnly,
  onEdit,
}) {
  const [filter, setFilter] = useState(''),
    [limit, setLimit] = useState(50);
  const [selected, setSelected] = useState(null);
  const [field, setField] = useState('Subcategory');
  const [value, setValue] = useState('');
  const filtered = filter === 'custom' ? report.customRows : report.dirty.filter(
    row => !filter || row.issues.some(issue => issue.code === filter),
  );
  const ids = filtered.filter(row => selected?.includes(row.transaction.id)).map(row => row.transaction.id);
  const valid = value.trim() && (field !== 'DateTime' || isValidTransactionDate(value))
    && (field !== 'Amount' || Number.isFinite(Number(value)));
  async function apply() {
    if (viewOnly || !valid || !ids.length || !await confirmAction(`Apply this ${field.toLowerCase()} to ${ids.length} selected transactions?`)) return;
    const replacement = field === 'Subcategory' ? JSON.parse(value) : field === 'Amount' ? Number(value) : value;
    onBulk({ field, value: replacement, ids });
    setSelected(null);
    setValue('');
  }
  return (
    <>
      <div
        id="cleanupReadOnly"
        className={`alert alert-info ${viewOnly ? '' : 'd-none'}`}
        role="status"
      >
        View Only Mode is active. You can inspect transactions, but editing is
        disabled.
      </div>
      <div className="page-heading health-heading">
        <div>
          <h1>Dataset Health</h1>
          <p className="page-description">Find missing values and records that need attention.</p>
        </div>
      </div>
      <details className="health-explainer">
        <summary>What gets checked?</summary>
        <p>
          Missing fields, invalid dates or amounts, and possible duplicate classifications. Custom categories are valid; similar names are suggestions for manual review. Tags and notes are optional. Missing
          subcategories and explicitly uncategorized records are reminders to
          review, not blocked transactions.
        </p>
        <p>
          The Needs review summary shows the number of issues and how many transactions have them. A transaction can have several issues. Checks cover the entire open dataset, independently of search and
          analytics filters. Invalid dates and amounts stay outside analytics
          until corrected. Corrections stay in memory until Save Changes; Undo
          Changes restores your last saved data.
        </p>
        <div id="customClassifications">
          <h3>Custom classifications ({report.custom.length})</h3>
          <p>These values come from your dataset and extend the suggested catalog. They are not errors simply because they are custom. To classify a sale, use Income → Sales.</p>
          <ul>{report.custom.map(entry => <li key={JSON.stringify([entry.category, entry.subcategory])}>{entry.category}{entry.subcategory ? ` → ${entry.subcategory}` : ''} · {entry.count} transaction(s){entry.suggestion ? ` · Review similarity to “${entry.suggestion}”` : ''}</li>)}</ul>
        </div>
      </details>
      <div className="health-summary" aria-live="polite">
        {[
          ['cleanupTotal', 'Total transactions', report.total, ''],
          ['cleanupClean', 'No detected issues', report.clean, 'text-success'],
        ].map(([id, label, value, color]) => (
          <div key={id}>
            <h6 className="text-muted">{label}</h6>
            <p id={id} className={`h3 mb-0 ${color}`}>{value}</p>
          </div>
        ))}
        <div>
          <h6 className={report.issueCount ? 'text-danger' : 'text-muted'}>Needs review</h6>
          <p className="h3 mb-0 health-summary-review">
            <span>
              <span id="cleanupIssueCount" className={report.issueCount ? 'text-danger' : undefined}>{report.issueCount}</span>
              {' '}<span className="health-review-text">{report.issueCount === 1 ? 'issue' : 'issues'}</span>
            </span>
            {' '}<span className="health-review-text">
              in <span id="cleanupDirty">{report.dirty.length}</span>
              {' '}{report.dirty.length === 1 ? 'transaction' : 'transactions'}
            </span>
          </p>
        </div>
        <div>
          <h6 className="text-warning">Transactions with custom classifications</h6>
          <p id="cleanupCustom" className="h3 mb-0 text-warning">
            <button type="button" className="health-summary-button" aria-label="Show transactions with custom classifications" onClick={() => { setFilter('custom'); setLimit(50); setSelected(null); }}>
              {report.customRows.length}
            </button>
          </p>
        </div>
      </div>
      <div className="mb-3" style={{ maxWidth: 420 }}>
        <label htmlFor="cleanupFilter" className="form-label">
          Filter by issue
        </label>
        <select
          id="cleanupFilter"
          className="form-select"
          value={filter}
          onChange={(e) => {
            setFilter(e.target.value);
            setSelected(null);
            setLimit(50);
          }}
        >
          <option value="">All issues</option>
          <option value="custom">Custom classifications ({report.customRows.length})</option>
          {Object.entries(HEALTH_CHECKS)
            .filter(([code]) => report.counts[code] || code === filter)
            .map(([code, label]) => (
              <option key={code} value={code}>
                {label} ({report.counts[code] || 0})
              </option>
            ))}
        </select>
      </div>
      {!viewOnly && filtered.length > 0 && <div className="d-flex flex-wrap gap-2 align-items-center mb-3">
        <button className="btn btn-outline-secondary" onClick={() => { setSelected(selected ? null : []); setValue(''); }}>{selected ? 'Cancel selection' : 'Select transactions'}</button>
        {selected && <>
          <button className="btn btn-outline-secondary" onClick={() => setSelected(filtered.map(row => row.transaction.id))}>Select all matching</button>
          <span>{ids.length} selected</span>
          <select className="form-select w-auto" aria-label="Field to correct" value={field} onChange={e => { setField(e.target.value); setValue(''); }}>
            {['Category', 'Subcategory', 'Description', 'Amount', 'DateTime'].map(name => <option key={name}>{name}</option>)}
          </select>
          {['Category', 'Subcategory'].includes(field) ? <select className="form-select w-auto" aria-label="Replacement classification" value={value} onChange={e => setValue(e.target.value)}>
            <option value="">Choose classification…</option>
            {Object.entries(catalog).map(([category, subs]) => field === 'Category' ? <option key={category}>{category}</option> :
              <optgroup key={category} label={category}>{subs.map(sub => <option key={sub} value={JSON.stringify([category, sub])}>{sub}</option>)}</optgroup>)}
          </select> : <input className="form-control w-auto" aria-label="Replacement value" type={field === 'Amount' ? 'number' : 'text'} placeholder={field === 'DateTime' ? 'ISO date or timestamp' : field} value={value} onChange={e => setValue(e.target.value)} />}
          <button className="btn btn-primary" disabled={!valid || !ids.length} onClick={apply}>Apply correction</button>
        </>}
      </div>}
      <div id="cleanupRecords" className="list-group mb-3">
        {filtered
          .slice(0, limit)
          .map(({ transaction: t, recordNumber, issues }) => (
            <article className="list-group-item p-3" key={t.id}>
              <div className="health-record-content">
                <div className="overflow-hidden">
                  <h6 className="fw-bold text-break mb-1">
                    {!viewOnly && selected && <input type="checkbox" className="form-check-input me-2" aria-label={`Select transaction ${recordNumber}`} checked={selected.includes(t.id)} onChange={e => setSelected(e.target.checked ? [...selected, t.id] : selected.filter(id => id !== t.id))} />}
                    #{recordNumber} ·{' '}
                    {t.Description.trim() || '(Missing description)'}
                  </h6>
                  <p className="small text-muted text-break mb-2">
                    {formatDate(t.DateTime)} · {Number.isFinite(t.Amount) ? <Money value={t.Amount} /> : t.Amount || '(Missing amount)'} · {t.Category || '(Missing category)'} · {t.Subcategory || '(Missing subcategory)'}
                  </p>
                  <ul className="small mb-0 ps-3">
                    {issues.map((issue) => (
                      <li key={issue.code}>{issue.message}</li>
                    ))}
                  </ul>
                </div>
                <button
                  type="button"
                  className="btn btn-outline-primary btn-sm flex-shrink-0"
                  aria-label={`${viewOnly ? 'View' : 'Review / Edit'} transaction ${recordNumber}`}
                  onClick={(event) => onEdit(t, event.currentTarget)}
                >
                  {viewOnly ? 'View' : 'Review / Edit'}
                </button>
              </div>
            </article>
          ))}
      </div>
      <div
        id="cleanupEmpty"
        className={`alert alert-success ${filtered.length ? 'd-none' : ''}`}
        role="status"
      >
        {filter === 'custom' ? 'No transactions with custom classifications.' : report.dirty.length
          ? 'No transactions match this issue filter.'
          : report.total
            ? 'All transactions pass the dataset checks.'
            : 'No transactions yet.'}
      </div>
      <div className="d-flex flex-wrap align-items-center justify-content-between gap-2 mb-3">
        <span id="cleanupVisibleCount" className="small text-muted">
          Showing {Math.min(filtered.length, limit)} of {filtered.length}{' '}
          matching transactions
        </span>
        <button
          id="cleanupShowMore"
          type="button"
          className={`btn btn-outline-secondary ${limit >= filtered.length ? 'd-none' : ''}`}
          onClick={() => setLimit((value) => value + 50)}
        >
          Show 50 more
        </button>
      </div>
    </>
  );
}
