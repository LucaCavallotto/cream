import { test, expect, launch, openRows, row, tab } from './fixtures.mjs';
test('Other subcategory drilldown matches its parent, sign, month and exclusions', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Wanted', -10, 'Shopping', 'Other'), row('Wrong parent', -20, 'Other', 'Other'), row('Refund', 10, 'Shopping', 'Other'), row('Old', -30, 'Shopping', 'Other', '2025-01-02')]);
  await page.getByRole('searchbox').fill('Refund');
  await tab(page, 'Analytics');
  await page.locator('#analyticsTimePeriod').selectOption('specific_month');
  await page.locator('#analyticsSpecificMonth').selectOption('2026-11');
  const group = page.locator('#detailedCategoryList [data-breakdown-key="Shopping"]');
  await group.locator('.category-header').click();
  await group.locator('.subcategory-list .btn-filter-tx').click();
  await expect(page.locator('#filterType')).toHaveValue('expense');
  await expect(page.locator('#filter-from')).toHaveValue('2026-11-01');
  await expect(page.locator('#filter-to')).toHaveValue('2026-11-30');
  await expect(page.locator('#filterSubcategory')).toHaveValue(JSON.stringify(['Shopping', 'Other']));
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(1);
  await expect(page.locator('#transactionsTbody')).toContainText('Wanted');
  await page.locator('#btnBackToAnalytics').click();
  await expect(page.locator('#inputSearchTransaction')).toHaveValue('Refund');
  await expect(page.locator('#analyticsTimePeriod')).toHaveValue('specific_month');
});

test('scrolling across cash flow stays in Analytics and clicking a month opens its transactions', async ({ page }) => {
  await launch(page);
  await openRows(page, [
    row('Before chart cutoff', -100, 'Bar', 'Coffee', '2026-08-01'),
    row('August expense', -10, 'Bar', 'Coffee', '2026-08-20'),
    row('August income', 25, 'Income', 'Salary', '2026-08-25'),
    row('Excluded from chart', -50, 'Shopping', 'Home', '2026-08-22'),
    row('September expense', -20, 'Bar', 'Coffee', '2026-09-10'),
    row('October expense', -30, 'Bar', 'Coffee', '2026-10-10'),
  ]);
  await page.getByRole('searchbox').fill('Before chart cutoff');
  await tab(page, 'Analytics');
  await page.locator('#analyticsTimePeriod').selectOption('last_3_months');
  await expect(page.locator('.chart-card-line select')).toHaveCount(0);
  await page.locator('#analyticsExclusionsPanel summary').click();
  await page.locator('#analyticsExcludeCategory').selectOption(JSON.stringify('Shopping'));
  await page.locator('#analyticsAddExclusion').click();
  const chart = page.locator('#cashFlowLineChart');
  await chart.scrollIntoViewIfNeeded();
  const bounds = await chart.boundingBox();
  const position = { x: bounds.width * 0.15, y: bounds.height / 2 };
  await chart.hover({ position });
  const beforeScroll = await page.evaluate(() => window.scrollY);
  await page.mouse.wheel(0, 100);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(beforeScroll);
  await expect(page.getByRole('tab', { name: 'Analytics', exact: true })).toHaveAttribute('aria-selected', 'true');
  await chart.scrollIntoViewIfNeeded();
  const scrollY = await page.evaluate(() => window.scrollY);
  await chart.click({ position });
  await expect(page.locator('#filter-from')).toHaveValue('2026-08-01');
  await expect(page.locator('#filter-to')).toHaveValue('2026-08-31');
  await expect(page.locator('#filterType')).toHaveValue('');
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(2);
  await expect(page.locator('#transactionsTbody')).toContainText('August expense');
  await expect(page.locator('#transactionsTbody')).toContainText('August income');
  await page.locator('#btnBackToAnalytics').click();
  await expect(page.locator('#inputSearchTransaction')).toHaveValue('Before chart cutoff');
  await expect(page.locator('#analyticsTimePeriod')).toHaveValue('last_3_months');
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(scrollY);

  await page.locator('#analyticsTimePeriod').selectOption('specific_month');
  await page.locator('#analyticsSpecificMonth').selectOption('2026-10');
  await expect(chart).toHaveAttribute('aria-label', 'Monthly cash flow: Oct 2026');
  await chart.click();
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(1);
  await expect(page.locator('#transactionsTbody')).toContainText('October expense');
});
