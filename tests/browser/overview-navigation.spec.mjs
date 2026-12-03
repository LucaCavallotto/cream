import { test, expect, launch, openRows, openRawCSV, row, headers, tab, unlockFile, addModal, saveModal } from './fixtures.mjs';
import Papa from 'papaparse';
const text = Papa.unparse({ fields: headers, data: [row('Coffee', -10), row('Salary', 100, 'Income', 'Salary')].map(t => headers.map(key => t[key])) });

test('files open protected and cream returns to Overview without closing or losing edits', async ({ page }) => {
  await launch(page);
  await openRawCSV(page, text, 'protected.csv', { editable: false });
  await expect(page.locator('#btnToggleViewOnly')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#btnAddExpense')).toBeHidden();
  await unlockFile(page);
  await addModal(page);
  await page.locator('#inlineInput').fill('2026-11-18, -2, Pending');
  await saveModal(page);
  await tab(page, 'Transactions');
  await page.getByRole('searchbox').fill('Coffee');
  await page.getByRole('button', { name: 'cream home', exact: true }).click();
  await expect(page.locator('#overview-tab-pane')).toBeVisible();
  await expect(page.locator('#currentFileName')).toHaveText('protected.csv');
  await expect(page.locator('#unsavedWarning')).toBeVisible();
  await expect(page.locator('#inputSearchTransaction')).toHaveValue('Coffee');
  await page.locator('#btnCloseFile').click();
  await page.getByRole('button', { name: 'Discard changes', exact: true }).click();
  await openRawCSV(page, text, 'again.csv', { editable: false });
  await expect(page.locator('#btnToggleViewOnly')).toHaveAttribute('aria-pressed', 'true');
});

test('Overview callouts route to matching analytics periods and use the shared cash-flow chart', async ({ page }) => {
  await launch(page);
  await openRawCSV(page, text, 'overview.csv', { editable: false });
  await expect(page.locator('.ticker-caption')).toHaveCount(0);
  await expect(page.locator('.overview .card-callout')).toHaveCount(5);
  const highlights = page.locator('#overview-tab-pane .highlights-columns');
  await expect(highlights.locator('ol')).toHaveCount(0);
  await expect(highlights.locator('ul > li')).toHaveCount(2);
  await expect(highlights.locator('ul').first()).toHaveCSS('list-style-type', 'none');
  const ring = await page.locator('.overview .health-ring').boundingBox();
  const caption = await page.locator('.overview .health-ring-caption').boundingBox();
  expect(caption.y).toBeGreaterThanOrEqual(ring.y + ring.height);
  await page.getByRole('button', { name: 'This month.', exact: true }).click();
  await expect(page.locator('#analyticsTimePeriod')).toHaveValue('current_month');
  await page.getByRole('button', { name: 'cream home', exact: true }).click();
  await page.getByRole('button', { name: 'Explore cash flow', exact: false }).click();
  await expect(page.locator('#analyticsTimePeriod')).toHaveValue('last_12_months');
  await expect(page.locator('#analytics-tab-pane .highlights-columns ol > li')).toHaveCount(2);
  await expect(page.locator('#overviewCashFlowChart')).toHaveAttribute('aria-label', await page.locator('#cashFlowLineChart').getAttribute('aria-label'));
  await page.getByRole('button', { name: 'cream home', exact: true }).click();
  await page.getByRole('button', { name: 'Explore analytics', exact: false }).click();
  await expect(page.locator('#analyticsTimePeriod')).toHaveValue('overall');
  await expect(page.locator('.cream-footer')).toHaveCount(0);
  await expect(page.locator('.ledger-footer')).not.toContainText('↗');
});

test('clicking the Overview cash flow chart opens its month and returns to the chart', async ({ page }) => {
  await launch(page);
  await openRows(page, [
    row('October coffee', -10, 'Bar', 'Coffee', '2026-10-10'),
    row('October shopping', -50, 'Shopping', 'Home', '2026-10-15'),
    row('November salary', 100, 'Income', 'Salary'),
  ]);
  const search = page.locator('#inputSearchTransaction');
  await search.fill('salary');
  await tab(page, 'Analytics');
  await page.locator('#analyticsExclusionsPanel summary').click();
  await page.locator('#analyticsExcludeCategory').selectOption(JSON.stringify('Shopping'));
  await page.locator('#analyticsAddExclusion').click();
  await tab(page, 'Overview');
  const chart = page.locator('#overviewCashFlowChart');
  await expect(chart).toHaveAttribute('aria-label', 'Monthly cash flow: Oct 2026, Nov 2026');
  await chart.scrollIntoViewIfNeeded();
  const scrollY = await page.evaluate(() => window.scrollY);
  const bounds = await chart.boundingBox();
  const position = { x: bounds.width * 0.2, y: bounds.height / 2 };
  await chart.hover({ position });
  await expect(page.locator('#overview-tab')).toHaveAttribute('aria-selected', 'true');
  await chart.click({ position });
  await expect(page.locator('#filter-from')).toHaveValue('2026-10-01');
  await expect(page.locator('#filter-to')).toHaveValue('2026-10-31');
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(2);
  await expect(page.locator('#transactionsTbody')).toContainText('October coffee');
  await expect(page.locator('#transactionsTbody')).toContainText('October shopping');
  await page.getByRole('button', { name: 'Back to Overview' }).click();
  await expect(search).toHaveValue('salary');
  await expect(page.locator('#overview-tab')).toHaveAttribute('aria-selected', 'true');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrollY);
});

test('Overview gives cash flow a full row and pairs health and Need & Want when there is space', async ({ page }) => {
  await launch(page);
  await openRawCSV(page, text, 'overview.csv', { editable: false });
  const grid = page.locator('.overview-detail-grid');
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const area = await grid.boundingBox();
    const flow = await grid.locator('.flow-panel').boundingBox();
    const health = await grid.locator('.health-spotlight').boundingBox();
    const need = await grid.locator('.need-want-summary').boundingBox();
    expect(flow.width).toBe(area.width);
    expect(health.y).toBeGreaterThanOrEqual(flow.y + flow.height);
    if (width < 768) {
      expect(need.y).toBeGreaterThanOrEqual(health.y + health.height);
      expect(need.width).toBe(flow.width);
    } else {
      expect(need.y).toBe(health.y);
      expect(need.x + need.width).toBeCloseTo(flow.x + flow.width, 0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
