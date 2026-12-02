import { useEffect, useRef, useState } from 'react';
import Chart from 'chart.js/auto';
import { getRelativePosition } from 'chart.js/helpers';
import { chartConfig } from '../../assets/js/analyticsModel.js';

// Shared rendering and lifecycle for Overview and Analytics.
export default function AnalyticsChart({ type, model, active, theme, reducedMotion, id, onMonth }) {
  const canvas = useRef(null), instance = useRef(null);
  const [hiddenCategories, setHiddenCategories] = useState([]);
  const [compact, setCompact] = useState(() => window.matchMedia('(max-width: 767px)').matches);
  useEffect(() => {
    const media = window.matchMedia('(max-width: 767px)');
    const update = () => setCompact(media.matches);
    media.addEventListener('change', update);
    return () => media.removeEventListener('change', update);
  }, []);
  const fullWidth = Boolean(onMonth);
  const config = chartConfig(type, model, { dark: theme === 'dark', reducedMotion, compact, fullWidth });
  useEffect(() => {
    const chart = new Chart(canvas.current, chartConfig(type, model, { dark: theme === 'dark', reducedMotion, compact, fullWidth }));
    instance.current = chart;
    setHiddenCategories([]);
    return () => { instance.current = null; chart.destroy(); };
  }, [type, model, theme, reducedMotion, compact, fullWidth]);
  useEffect(() => { if (active) instance.current?.resize(); }, [active]);
  const openMonth = (event) => {
    const chart = instance.current;
    if (!active || !chart?.chartArea || !chart.isPointInArea(getRelativePosition(event.nativeEvent, chart))) return;
    const [point] = chart.getElementsAtEventForMode(event.nativeEvent, 'index', { intersect: false }, true);
    if (point) onMonth(model.monthly[point.index].key);
  };
  return <><div className={`shared-chart chart-${type}`} style={{ aspectRatio: '2 / 1', position: 'relative' }}>
    <canvas ref={canvas} id={id} style={{ position: 'absolute', inset: 0 }} role="img"
      onPointerMove={onMonth ? event => { if (event.pointerType === 'mouse') openMonth(event); } : undefined}
      onClick={onMonth ? openMonth : undefined}
      aria-label={type === 'pie' ? `Expenses by category: ${model.pie.map(([name]) => name).join(', ')}` : `Monthly cash flow: ${model.monthly.map(m => m.label).join(', ')}`} />
  </div>
    {type === 'pie' && <ul className="chart-category-legend" aria-label="Expense categories">
      {model.pie.map(([name], index) => <li key={name}><button type="button" aria-pressed={!hiddenCategories.includes(index)} onClick={() => {
        const chart = instance.current;
        if (!chart) return;
        chart.toggleDataVisibility(index);
        chart.update();
        setHiddenCategories(previous => previous.includes(index) ? previous.filter(value => value !== index) : [...previous, index]);
      }}>
        <span aria-hidden="true" style={{ backgroundColor: config.data.datasets[0].backgroundColor[index % config.data.datasets[0].backgroundColor.length] }} />{name}</button>
      </li>)}
    </ul>}
  </>;
}
