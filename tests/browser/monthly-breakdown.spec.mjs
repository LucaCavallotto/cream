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
    row('October salary', 900, 'Income', 'Salary', '2026-10-12'),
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
  const mode = name => page.getByRole('group', { name: 'Amounts to display' }).getByRole('button', { name, exact: true });
  await expect(mode('Net')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Review exclusions' })).toBeVisible();
  await expect(page.getByRole('button', { name: /Food & Dining, Oct 2026/ }).locator('..')).toHaveClass('monthly-outflow');
  await expect(page.getByRole('button', { name: /Income, Oct 2026/ }).locator('..')).toHaveClass('monthly-inflow');
  const palette = await page.locator('.monthly-breakdown').evaluate(view => {
    const tones = name => getComputedStyle(view.querySelector(`td.monthly-${name}`)).getPropertyValue('--monthly-tone').trim();
    const theme = getComputedStyle(view);
    return [tones('outflow') === theme.getPropertyValue('--red').trim(), tones('inflow') === theme.getPropertyValue('--green').trim()];
  });
  expect(palette).toEqual([true, true]);
  await group.click();
  await expect(page.getByRole('rowheader', { name: 'Restaurant', exact: true })).toHaveCount(0);
  const pizza = page.getByRole('button', { name: /Food & Dining → Pizza, Aug 2026/ });
  await expect(pizza).toHaveText('€0.00');
  await mode('Spending').click();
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

  await mode('Income').click();
  await expect(pizza).toHaveText('€20.00');
  await mode('Net').click();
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

test('monthly breakdown fills the desktop work area and scrolls inside the table', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await launch(page);
  await openRows(page, Array.from({ length: 42 }, (_, index) =>
    row(`Purchase ${index}`, -index - 1, `Category ${index}`, 'Expense')));
  await tab(page, 'Analytics');
  await page.getByRole('link', { name: 'Monthly breakdown' }).click();

  const area = page.getByRole('region', { name: 'Monthly breakdown table' });
  const matrix = await area.boundingBox();
  const sidebar = await page.getByRole('complementary', { name: 'Workspace navigation' }).boundingBox();
  const header = await page.locator('.app-chrome').boundingBox();
  expect(matrix.x - sidebar.x - sidebar.width).toBeLessThan(20);
  expect(1440 - matrix.x - matrix.width).toBeLessThan(20);
  expect(matrix.y - header.y - header.height).toBeLessThan(90);
  expect(900 - matrix.y - matrix.height).toBeLessThan(65);
  const scrolled = await area.evaluate(element => {
    element.scrollTop = element.scrollHeight;
    return element.scrollTop;
  });
  expect(scrolled).toBeGreaterThan(0);
  await expect(page.getByRole('columnheader', { name: 'Category / Subcategory' })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);
});
