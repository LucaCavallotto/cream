import Money from './Money.jsx';

function ViewTransactions({ name, scope, onDrilldown }) {
  return <button type="button" title="View Transactions" aria-label={`View transactions for ${name}`}
    className="btn btn-sm btn-filter-tx btn-link text-muted p-0"
    data-filter={name} onClick={() => onDrilldown(scope)}>
    <i className="bi bi-search" aria-hidden="true" />
  </button>;
}

export default function PeriodHighlights({ model, onDrilldown, active, compact = false }) {
  const List = compact ? 'ul' : 'ol';
  const sections = [
    { heading: 'Top spending category', kind: 'expenses', groups: model.spending, total: model.expenses },
    { heading: 'Top income category', kind: 'income', groups: model.incomeGroups, total: model.income },
  ];
  return (
    <section className="cream-panel period-highlights" aria-labelledby={compact ? 'overviewHighlightsHeading' : 'highlightsHeading'}>
      <h2 id={compact ? 'overviewHighlightsHeading' : 'highlightsHeading'}>Period highlights</h2>
      <div className="highlights-columns">
        {sections.map(({ heading, kind, groups, total }) => {
          const spending = kind === 'expenses';
          const tagHeading = spending ? 'Top spending tag' : 'Top income tag';
          const ranked = groups.flatMap(group => group.subcategories.map(([subcategory, amount]) => ({
            category: group.name, subcategory, amount,
          }))).sort((a, b) => b.amount - a.amount || a.category.localeCompare(b.category) || a.subcategory.localeCompare(b.subcategory)).slice(0, 3);
          const topTags = model.tags.filter(tag => spending
            ? tag.income - tag.expenses < 0
            : tag.income - tag.expenses > 0)
            .sort((a, b) => spending
              ? a.income - a.expenses - (b.income - b.expenses)
              : b.income - b.expenses - (a.income - a.expenses))
            .slice(0, 1);
          return <div key={kind} className={spending ? 'highlight-spending' : 'highlight-income'}>
            <h3>{heading}</h3>
            {ranked.length ? <List role={compact ? 'list' : undefined}>
              {ranked.slice(0, compact ? 1 : 3).map(({ category, subcategory, amount }) => {
                const label = category + ' → ' + subcategory;
                return <li key={JSON.stringify([category, subcategory])}>
                  <div className="highlight-row">
                    <span className="highlight-label">{label}</span>
                    <div className="highlight-amount">
                      <Money value={spending ? -amount : amount} signed fit={active} />
                      <small>{(100 * amount / total).toFixed(1)}%</small>
                    </div>
                    <ViewTransactions name={label} scope={{ kind, category, subcategory, label }} onDrilldown={onDrilldown} />
                  </div>
                </li>;
              })}
            </List> : <p className="highlight-empty">No {kind} in this period.</p>}
            <div className="highlight-tag">
              <h4>{tagHeading}</h4>
              {topTags.length ? topTags.map(tag => <div key={tag.name} className="highlight-row">
                <span className="highlight-label">{tag.name}</span>
                <div className="highlight-amount">
                  <Money value={tag.income - tag.expenses} signed fit={active} />
                </div>
                <ViewTransactions name={tag.name} scope={{ kind: 'tags', tag: tag.name, side: kind, label: tag.name + ' · ' + tagHeading }} onDrilldown={onDrilldown} />
              </div>) : <p className="highlight-empty">No tagged {spending ? 'expenses' : 'income'}.</p>}
            </div>
          </div>;
        })}
      </div>
    </section>
  );
}

