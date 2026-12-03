export default function DatasetHealthCard({ health, onReview }) {
  const { total, clean, dirty } = health;
  const reviewCount = dirty.length;
  const cleanPercent = total
    ? Math.min(reviewCount ? 99 : 100, Math.round((clean / total) * 100))
    : 0;
  const caption = !total
    ? 'No transactions to check.'
    : reviewCount
      ? `${reviewCount} of ${total} transactions to review.`
      : 'All transactions pass the checks.';

  return <section className="cream-panel health-spotlight">
    <div className="panel-kicker">
      <h2>Dataset health</h2>
      <i className="bi bi-shield-check" aria-hidden="true" />
    </div>
    <div className="health-ring" style={{ '--clean-percent': `${cleanPercent}%` }}
      role="img" aria-label={total ? `${cleanPercent}% of transactions pass the checks` : 'No health score'}>
      <span>{total ? `${cleanPercent}%` : '—'}</span>
    </div>
    <p className="health-ring-caption">{caption}</p>
    <div className="card-callout">
      <button type="button" onClick={onReview}>Review dataset<span aria-hidden="true">↗</span></button>
    </div>
  </section>;
}
