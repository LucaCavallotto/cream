import { test, expect, launch, openRows, row, tab } from './fixtures.mjs';

test('tag filtering matches whole tags and combines with the other ledger filters', async ({ page }) => {
  await launch(page);
  await openRows(page, [
    { ...row('Dinner', -20, 'Food & Dining', 'Restaurant'), Tags: '#trip #food' },
    { ...row('Lunch', -10, 'Food & Dining', 'Fast Food'), Tags: '#trip-next' },
    { ...row('Train', -40, 'Transportation', 'Train'), Tags: '#trip' },
    row('Coffee'),
  ]);
  await page.getByText('Transaction filters', { exact: true }).click();
  const tag = page.getByLabel('Tag', { exact: true });
  await expect(tag.locator('option')).toHaveText(['All tags', '#food', '#trip', '#trip-next']);
  await tag.selectOption('#trip');
  await expect(page.locator('.btn-edit')).toHaveCount(2);
  await page.locator('#filterCategory').selectOption(JSON.stringify('Food & Dining'));
  await expect(page.locator('.btn-edit')).toHaveCount(1);
  await expect(page.getByRole('row', { name: /Dinner Restaurant/ })).toBeVisible();
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await expect(tag).toHaveValue('');
  await expect(page.locator('.btn-edit')).toHaveCount(4);
});

test('analytics stacks cards in narrow windows and ranks tags by the visible amount', async ({ page }) => {
  await launch(page);
  await openRows(page, [
    { ...row('Hotel', -100, 'Travel', 'Accommodation'), Tags: '#trip' },
    { ...row('Refund', 95, 'Income', 'Reimbursement'), Tags: '#trip' },
    { ...row('Supplies', -70, 'Shopping', 'Home'), Tags: '#home' },
  ]);
  await tab(page, 'Analytics');
  const cards = page.locator('.analytics-breakdowns > .analytics-breakdown');
  await expect(cards.locator('.card-title')).toHaveText(['Spending Breakdown', 'Income Breakdown', 'Tags Breakdown']);
  for (const width of [320, 390, 768, 1024, 1199, 1200, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const [spending, income, tags] = await Promise.all((await cards.all()).map(card => card.boundingBox()));
    const pie = await page.locator('.chart-card-pie').boundingBox();
    const need = await page.locator('#analytics-tab-pane .need-want-summary').boundingBox();
    const health = await page.locator('#analytics-tab-pane .health-spotlight').boundingBox();
    const trend = await page.locator('.chart-card-line').boundingBox();
    expect(need.y).toBeGreaterThanOrEqual(trend.y + trend.height);
    expect(need.x).toBe(trend.x);
    expect(spending.y).toBeGreaterThanOrEqual(health.y + health.height);
    if (width < 768) {
      expect(pie.y).toBeGreaterThanOrEqual(need.y + need.height);
      expect(pie.width).toBe(trend.width);
    } else {
      expect(pie.y).toBe(need.y);
    }
    if (width < 1200) {
      expect(health.y).toBeGreaterThanOrEqual(pie.y + pie.height);
    } else {
      expect(health.y).toBe(pie.y);
      expect(health.x).toBeGreaterThanOrEqual(pie.x + pie.width);
    }
    expect(health.x + health.width).toBeCloseTo(trend.x + trend.width, 0);
    if (width < 1200) {
      expect(income.y).toBeGreaterThanOrEqual(spending.y + spending.height);
      expect(tags.y).toBeGreaterThanOrEqual(income.y + income.height);
      expect(tags.width).toBe(trend.width);
    } else {
      expect(income.y).toBe(spending.y);
      expect(tags.y).toBe(spending.y);
      expect(tags.x + tags.width).toBeCloseTo(trend.x + trend.width, 0);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  const sort = page.getByLabel('Sort tags by');
  const amounts = page.locator('#detailedTagsList .category-amount-badge');
  const names = page.locator('#detailedTagsList .category-header .fw-bold');
  await expect(sort).toHaveCount(0);
  await expect(names).toHaveText(['#home', '#trip']);
  await expect(amounts).toHaveText(['−€70.00', '−€5.00']);

});

for (const width of [390, 1280]) test(`expanded tags show expense categories and update with scope at ${width}px`, async ({ page }) => {
  await page.setViewportSize({ width, height: 900 });
  await launch(page);
  const tagged = (...args) => ({ ...row(...args), Tags: '#trip' });
  await openRows(page, [tagged('Lunch', -15, 'Food & Dining', 'Restaurant'),
    tagged('Snack', -5, 'Food & Dining', 'Fast Food'),
    tagged('Coffee', -10), tagged('Refund', 100, 'Income', 'Salary'),
    tagged('Missing classification', -3, '', ''),
    tagged('Earlier', -90, 'Travel', 'Transport', '2026-10-01'),
    row('Unrelated lunch', -7, 'Food & Dining', 'Restaurant'),
    { ...row('Salary', 200, 'Income', 'Salary'), Tags: '#income' }]);
  await tab(page, 'Analytics');
  await page.locator('#analyticsTimePeriod').selectOption('current_month');
  const toggle = page.getByRole('button', { name: 'Toggle #trip breakdown', exact: true });
  const categoryList = page.locator('.tag-subcategories[aria-label="Subcategories for Food & Dining"]');
  await expect(categoryList).toBeHidden();
  await toggle.press('Enter');
  const detail = page.getByRole('group', { name: 'Spending categories for #trip', exact: true });
  const subcategories = detail.getByRole('list', { name: 'Subcategories for Food & Dining', exact: true });
  await expect(subcategories).toBeVisible();
  await expect(subcategories.locator('li')).toHaveText(['Restaurant−€15.00', 'Fast Food−€5.00']);
  const categoryName = detail.locator('.subcategory-item .breakdown-label').first();
  const subcategoryName = subcategories.locator('.breakdown-label').first();
  await expect(categoryName).toHaveCSS('font-weight', '700');
  await expect(categoryName).toHaveCSS('font-size', '16px');
  await expect(subcategoryName).toHaveCSS('font-weight', '400');
  await expect(subcategoryName).toHaveCSS('font-size', '14px');
  await page.getByRole('button', { name: 'Toggle Food & Dining breakdown', exact: true }).press('Enter');
  await page.getByRole('button', { name: 'Toggle Income breakdown', exact: true }).press('Enter');
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await expect(detail.locator('.subcategory-item')).toHaveText(['Food & Dining−€20.00', 'Bar−€10.00', 'Uncategorized−€3.00']);
    await expect(detail).not.toContainText('Income');
    for (const kind of ['expenses', 'income', 'tags']) {
      const card = page.locator(`.breakdown-${kind}`);
      const accent = await card.locator('.card-title').evaluate(el => getComputedStyle(el).color);
      const detailLabel = kind === 'tags' ? subcategories.locator('li .breakdown-label').first()
        : card.locator('.subcategory-list.show .breakdown-label').first();
      await expect(detailLabel).toHaveCSS('color', accent);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
  await subcategories.locator('[data-filter="Restaurant"]').click();
  await expect(page.locator('#transactionsTbody tr[data-id]')).toHaveCount(1);
  await expect(page.locator('#transactionsTbody')).toContainText('Lunch');
  await page.locator('#btnBackToAnalytics').click();
  await expect(subcategories).toBeVisible();
  await page.getByRole('button', { name: 'Toggle #income breakdown', exact: true }).click();
  await expect(page.getByRole('group', { name: 'Spending categories for #income', exact: true })).toContainText('No expenses for this tag in the selected period.');
  await page.getByText('Exclude categories', { exact: true }).click();
  await page.locator('#analyticsExcludeCategory').selectOption(JSON.stringify('Bar'));
  await page.locator('#analyticsExcludeSubcategory').selectOption(JSON.stringify('Coffee'));
  await page.locator('#analyticsAddExclusion').click();
  await expect(detail.locator('.subcategory-item')).toHaveCount(2);
  await page.getByText('Exclude transactions', { exact: true }).click();
  await page.getByRole('checkbox', { name: /Exclude transaction: Missing classification/ }).check();
  await expect(detail.locator('.subcategory-item')).toHaveText(['Food & Dining−€20.00']);
  await page.locator('#analyticsTimePeriod').selectOption('overall');
  await expect(detail.locator('.subcategory-item')).toHaveText(['Travel−€90.00', 'Food & Dining−€20.00']);
  await tab(page, 'Overview');
  await tab(page, 'Analytics');
  await expect(detail).toBeVisible();
  await expect(subcategories).toBeVisible();
  await expect(page.locator('#unsavedWarning')).toBeHidden();
});

test('period highlights follow the selected month, exclusions and income source', async ({ page }) => {
  await launch(page);
  await openRows(page, [
    { ...row('Meal', -30), Tags: '#out' },
    row('Trip', -200, 'Travel', 'Tours', '2026-10-01'),
    { ...row('Pay', 90, 'Income', 'Salary'), Tags: '#pay' },
    { ...row('Pay adjustment', -100, 'Other', 'One-off'), Tags: '#pay' },
    { ...row('Freelance', 30, 'Income', 'Freelance'), Tags: '#profitable' },
    { ...row('Freelance costs', -5, 'Tools', 'Equipment'), Tags: '#profitable' },
  ]);
  await tab(page, 'Analytics');
  const panel = page.getByRole('region', { name: 'Period highlights' });
  await page.locator('#analyticsTimePeriod').selectOption('overall');
  await expect(panel.locator('.highlight-spending li .highlight-label')).toHaveText(['Travel → Tours', 'Other → One-off', 'Bar → Coffee']);
  await expect(panel.locator('.highlight-spending')).toContainText('#out');
  await expect(panel.locator('.highlight-income')).toContainText('#profitable');
  await expect(panel.locator('.highlight-income')).not.toContainText('#pay');
  await expect(panel.locator('.highlight-income .highlight-amount').last()).toContainText('€25.00');
  await page.locator('#analyticsTimePeriod').selectOption('current_month');
  await expect(panel).toContainText('Bar');
  await expect(panel).toContainText('Income → Freelance');
  await panel.locator('[data-filter="Income → Freelance"]').click();
  await expect(page.locator('#transactionsTbody tr[data-id]')).toHaveCount(1);
  await expect(page.locator('#transactionsTbody')).toContainText('Freelance');
  await page.locator('#btnBackToAnalytics').click();
  await page.getByText('Exclude categories', { exact: true }).click();
  await page.locator('#analyticsExcludeAll').click();
  await expect(panel).toContainText('No expenses in this period.');
  await expect(panel).toContainText('No income in this period.');
});
