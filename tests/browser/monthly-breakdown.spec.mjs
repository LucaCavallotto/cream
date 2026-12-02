import { test, expect, launch, openRows, row, tab } from './fixtures.mjs';

test('monthly breakdown follows Analytics and restores the expanded matrix after cell drilldowns', async ({ page }) => {
  await launch(page);
  await openRows(page, [
    row('Before cutoff', -100, 'Food & Dining', 'Pizza', '2026-08-05'),
    row('Pizza dinner', -20, 'Food & Dining', 'Pizza', '2026-08-22'),
    row('Pizza reimbursement', 20, 'Food & Dining', 'Pizza', '2026-08-23'),
    row('Lunch outside plan', -40, 'Food & Dining', 'Restaurant', '2026-08-24'),
    row('Other pizza', -8, 'Travel', 'Pizza', '2026-08-24'),
    row('October pizza', -18, 'Food & Dining', 'Pizza', '2026-10-11'),
  ]);
  const search = page.getByRole('searchbox');
  await search.fill('my prior search');
  await tab(page, 'Analytics');
  await page.locator('#analyticsTimePeriod').selectOption('last_3_months');
  await page.locator('#analyticsExclusionsPanel summary').click();
  await page.locator('#analyticsExcludeCategory').selectOption(JSON.stringify('Food & Dining'));
  await page.locator('#analyticsExcludeSubcategory').selectOption(JSON.stringify('Restaurant'));
  await page.locator('#analyticsAddExclusion').click();
  await page.getByRole('link', { name: 'Monthly breakdown' }).click();
  await expect(page.getByRole('heading', { name: 'Monthly breakdown' })).toBeFocused();
  await expect(page.getByRole('tab', { name: 'Analytics' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('button', { name: 'Refresh page' })).toBeVisible();
  await expect(page.getByRole('table').getByRole('columnheader')).toHaveText([
    'Category / Subcategory', 'Aug 2026', /Sept? 2026/, 'Oct 2026', 'Nov 2026', 'Total',
  ]);
  const group = page.getByRole('button', { name: 'Food & Dining', exact: true });
  await group.click();
  await expect(page.getByRole('rowheader', { name: 'Restaurant', exact: true })).toHaveCount(0);
  const pizza = page.getByRole('button', { name: /Food & Dining → Pizza, Aug 2026/ });
  await expect(pizza).toHaveText('−€20.00');
  await pizza.click();
  await expect(page.locator('#filterType')).toHaveValue('expense');
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(1);
  await expect(page.locator('#transactionsTbody')).toContainText('Pizza dinner');
  const back = page.getByRole('button', { name: 'Back to Monthly breakdown' });
  await back.click();
  await expect(page.locator('#inputSearchTransaction')).toHaveValue('my prior search');
  await expect(group).toHaveAttribute('aria-expanded', 'true');
  await expect(pizza).toBeFocused();

  await page.getByRole('button', { name: 'Income', exact: true }).click();
  await expect(pizza).toHaveText('€20.00');
  await page.getByRole('button', { name: 'Net', exact: true }).click();
  await expect(pizza).toHaveText('€0.00');
  await pizza.click();
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(2);
  await expect(page.locator('#transactionsTbody')).toContainText('Pizza reimbursement');
  await back.click();
  await page.getByRole('button', { name: /Food & Dining → Pizza, Period total/ }).click();
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(3);
  await expect(page.locator('#transactionsTbody')).toContainText('October pizza');
  await back.click();
  await page.getByRole('button', { name: 'Back to Analytics', exact: true }).click();
  await expect(page.getByRole('link', { name: 'Monthly breakdown' })).toBeFocused();
  await expect(page.locator('#analyticsTimePeriod')).toHaveValue('last_3_months');
});
