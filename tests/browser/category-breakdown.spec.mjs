import { test, expect, launch, openRows, row, tab } from './fixtures.mjs';

test('category breakdown expands and collapses all categories and distinguishes child rows', async ({ page }) => {
  await launch(page);
  await openRows(page, [
    row('Dinner', -20, 'Food & Dining', 'Restaurant'),
    row('Pizza dinner', -10, 'Food & Dining', 'Pizza'),
    row('Ticket', -5, 'Travel', 'Train'),
  ]);
  await tab(page, 'Categories');
  const expand = page.getByRole('button', { name: 'Expand all' });
  const collapse = page.getByRole('button', { name: 'Collapse all' });
  const food = page.getByRole('button', { name: 'Food & Dining', exact: true });
  const travel = page.getByRole('button', { name: 'Travel', exact: true });
  const restaurant = page.getByRole('rowheader', { name: 'Restaurant', exact: true });
  const train = page.getByRole('rowheader', { name: 'Train', exact: true });

  await expect(collapse).toBeDisabled();
  await expand.click();
  await expect(expand).toBeDisabled();
  await expect(food).toHaveAttribute('aria-expanded', 'true');
  await expect(travel).toHaveAttribute('aria-expanded', 'true');
  await expect(restaurant).toBeVisible();
  await expect(train).toBeVisible();

  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', colorScheme);
    const backgrounds = await page.locator('.monthly-breakdown-table').evaluate(table => {
      const shades = kind => Array.from(table.querySelectorAll(`.monthly-${kind} > th`),
        cell => getComputedStyle(cell).backgroundColor);
      return { categories: shades('category'), subcategories: shades('subcategory') };
    });
    const [category] = backgrounds.categories;
    const [subcategory] = backgrounds.subcategories;
    expect(backgrounds.categories).toEqual([category, category]);
    expect(backgrounds.subcategories).toEqual([subcategory, subcategory, subcategory]);
    expect(category).not.toBe(subcategory);
  }
  await food.click();
  await expect(restaurant).toHaveCount(0);
  await expect(train).toBeVisible();
  await expect(expand).toBeEnabled();
  await collapse.click();
  await expect(collapse).toBeDisabled();
  await expect(food).toHaveAttribute('aria-expanded', 'false');
  await expect(travel).toHaveAttribute('aria-expanded', 'false');
  await expect(train).toHaveCount(0);
});

test('category breakdown follows Analytics and restores the expanded matrix after cell drilldowns', async ({ page }) => {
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
  await expect(page.getByRole('link', { name: 'Category breakdown' })).toHaveCount(0);
  const analyticsTab = page.getByRole('tab', { name: 'Analytics', exact: true });
  const matrixTab = page.getByRole('tab', { name: 'Categories', exact: true });
  await analyticsTab.focus();
  await analyticsTab.press('ArrowDown');
  await expect(matrixTab).toBeFocused();
  await expect(matrixTab).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Category breakdown' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back to Analytics', exact: true })).toHaveCount(0);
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
  const back = page.getByRole('button', { name: 'Back to Category breakdown' });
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
  await page.getByRole('button', { name: 'Review exclusions' }).click();
  await expect(page.locator('#analyticsExclusionsPanel summary')).toBeFocused();
  await expect(page.locator('#analyticsTimePeriod')).toHaveValue('last_3_months');
});

test('category breakdown fills the desktop work area and scrolls inside the table', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await launch(page);
  await openRows(page, Array.from({ length: 42 }, (_, index) =>
    row(`Purchase ${index}`, -index - 1, `Category ${index}`, 'Expense')));
  await tab(page, 'Analytics');
  await page.locator('#analyticsTimePeriod').selectOption('last_12_months');
  await tab(page, 'Categories');

  const area = page.getByRole('region', { name: 'Category breakdown table' });
  const matrix = await area.boundingBox();
  const sidebar = await page.getByRole('complementary', { name: 'Workspace navigation' }).boundingBox();
  const header = await page.locator('.app-chrome').boundingBox();
  expect(matrix.x - sidebar.x - sidebar.width).toBeLessThan(20);
  expect(1440 - matrix.x - matrix.width).toBeLessThan(20);
  expect(matrix.y - header.y - header.height).toBeLessThan(90);
  expect(900 - matrix.y - matrix.height).toBeLessThan(65);
  const totalRow = page.getByRole('rowheader', { name: 'Total', exact: true });
  const totalColumn = page.getByRole('columnheader', { name: 'Total', exact: true });
  const rowBefore = await totalRow.boundingBox();
  const colBefore = await totalColumn.boundingBox();
  const scrolled = await area.evaluate(element => {
    element.scrollTop = (element.scrollHeight - element.clientHeight) / 2;
    element.scrollLeft = (element.scrollWidth - element.clientWidth) / 2;
    return { top: element.scrollTop, left: element.scrollLeft };
  });
  expect(scrolled.top).toBeGreaterThan(0);
  expect(scrolled.left).toBeGreaterThan(0);
  expect(Math.abs((await totalRow.boundingBox()).y - rowBefore.y)).toBeLessThan(1.5);
  expect(Math.abs((await totalColumn.boundingBox()).x - colBefore.x)).toBeLessThan(1.5);
  await expect(page.getByRole('columnheader', { name: 'Category / Subcategory' })).toBeInViewport();
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  const grandTotal = page.getByRole('button', { name: /View transactions for Total, Period total/ });
  const cell = await grandTotal.boundingBox();
  await page.mouse.click(cell.x + cell.width / 2, cell.y + cell.height / 2);
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(42);
  await page.getByRole('button', { name: 'Back to Category breakdown' }).click();
  await expect.poll(() => area.evaluate(element => ({ top: element.scrollTop, left: element.scrollLeft }))).toEqual(scrolled);
});

test('category breakdown defaults to all dataset months and follows a selected period', async ({ page }) => {
  await launch(page);
  await openRows(page, [
    row('Older purchase', -20, 'Bar', 'Coffee', '2022-01-15'),
    row('Dated record with invalid amount', 'invalid', 'Bar', 'Coffee', '2024-04-03'),
    row('Excluded purchase', -75, 'Travel', 'Train', '2026-08-20'),
    row('Recent purchase', -5, 'Bar', 'Coffee', '2026-11-02'),
  ]);
  await tab(page, 'Analytics');
  const period = page.locator('#analyticsTimePeriod');
  await expect(period).toHaveValue('overall');
  await page.locator('#analyticsExclusionsPanel summary').click();
  await page.locator('#analyticsExcludeCategory').selectOption(JSON.stringify('Travel'));
  await page.locator('#analyticsAddExclusion').click();
  await tab(page, 'Categories');
  const months = page.getByRole('table').getByRole('columnheader');
  await expect(months).toHaveText(['Category / Subcategory', 'Jan 2022', 'Apr 2024', 'Aug 2026', 'Nov 2026', 'Total']);
  await expect(page.getByRole('button', { name: 'Travel', exact: true })).toHaveCount(0);
  const matrixPeriod = page.locator('#breakdownTimePeriod');
  await expect(matrixPeriod).toHaveValue('overall');
  await matrixPeriod.selectOption('specific_month');
  await page.locator('#breakdownSpecificMonth').selectOption('2022-01');
  await expect(months).toHaveText(['Category / Subcategory', 'Jan 2022', 'Total']);
  await tab(page, 'Analytics');
  await expect(period).toHaveValue('specific_month');
  await expect(page.locator('#analyticsSpecificMonth')).toHaveValue('2022-01');
  await page.locator('#analyticsSpecificMonth').selectOption('2026-11');
  await tab(page, 'Categories');
  await expect(months).toHaveText(['Category / Subcategory', 'Nov 2026', 'Total']);
  await tab(page, 'Analytics');
  await period.selectOption('current_month');
  await tab(page, 'Categories');
  await expect(matrixPeriod).toHaveValue('current_month');
  await expect(months).toHaveText(['Category / Subcategory', 'Nov 2026', 'Total']);

  await page.setViewportSize({ width: 600, height: 900 });
  await expect(page.getByRole('tab', { name: 'Categories' })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Analytics' })).toHaveAttribute('aria-selected', 'true');
  await expect(period).toHaveValue('current_month');
  await page.setViewportSize({ width: 768, height: 900 });
  await tab(page, 'Categories');
  await expect(months).toHaveText(['Category / Subcategory', 'Nov 2026', 'Total']);
  await page.getByRole('button', { name: /View transactions for Total, Period total/ }).click();
  await page.setViewportSize({ width: 600, height: 900 });
  await page.getByRole('button', { name: 'Back to Analytics', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Analytics' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#btnBackToAnalytics')).toBeHidden();
});
