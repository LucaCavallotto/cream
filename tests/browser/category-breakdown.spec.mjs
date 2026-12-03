import { test, expect, launch, openRows, row, tab } from './fixtures.mjs';

test('category breakdown expands and collapses all categories and distinguishes child rows', async ({ page }) => {
  await launch(page);
  await openRows(page, [
    row('Dinner', -20, 'Food & Dining', 'Restaurant'),
    row('Pizza dinner', -10, 'Food & Dining', 'Pizza'),
    row('Ticket', -5, 'Travel', 'Train'),
  ]);
  await tab(page, 'Pro Analytics');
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

test('category breakdown sorts both levels and keeps the selected order after a drilldown', async ({ page }) => {
  await launch(page);
  await openRows(page, [
    row('Art sale', 90, 'Art', 'Zest'),
    row('Art supplies', -70, 'Art', 'Apricot'),
    row('Art refund', 10, 'Art', 'Mango'),
    row('Power bill', -100, 'Bills', 'Power'),
    row('Credit refund', 100, 'Credit', 'Refunds'),
  ]);
  await tab(page, 'Pro Analytics');
  const sort = page.getByLabel('Sort by:');
  const categories = page.locator('.monthly-category .monthly-toggle');
  const art = page.getByRole('button', { name: 'Art', exact: true });
  const children = page.getByRole('rowgroup').filter({ has: art }).locator('.monthly-subcategory th');
  await art.click();
  await expect(sort).toHaveValue('magnitude');
  await expect(categories).toHaveText(['Bills', 'Credit', 'Art']);
  await expect(children).toHaveText(['Zest', 'Apricot', 'Mango']);
  await sort.selectOption('name-asc');
  await expect(categories).toHaveText(['Art', 'Bills', 'Credit']);
  await expect(children).toHaveText(['Apricot', 'Mango', 'Zest']);
  await sort.selectOption('total-desc');
  await expect(categories).toHaveText(['Credit', 'Art', 'Bills']);
  await expect(children).toHaveText(['Zest', 'Mango', 'Apricot']);
  await sort.selectOption('total-asc');
  await expect(categories).toHaveText(['Bills', 'Art', 'Credit']);
  await expect(children).toHaveText(['Apricot', 'Mango', 'Zest']);
  const amount = page.getByRole('button', { name: /Art → Apricot, Nov 2026/ });
  await amount.click();
  await expect(page.locator('#transactionsTbody')).toContainText('Art supplies');
  await page.getByRole('button', { name: 'Back to Pro Analytics' }).click();
  await expect(sort).toHaveValue('total-asc');
  await expect(amount).toBeFocused();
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
  const matrixTab = page.getByRole('tab', { name: 'Pro Analytics', exact: true });
  await analyticsTab.focus();
  await analyticsTab.press('ArrowDown');
  await expect(matrixTab).toBeFocused();
  await expect(matrixTab).toHaveAttribute('aria-selected', 'true');
  await expect(page.getByRole('heading', { name: 'Pro Analytics' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Back to Analytics', exact: true })).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Refresh page' })).toBeVisible();
  await expect(page.getByRole('table').getByRole('columnheader')).toHaveText([
    'Category / Subcategory', "Aug '26", "Sep '26", "Oct '26", "Nov '26", 'Total',
  ]);
  const group = page.getByRole('button', { name: 'Food & Dining', exact: true });
  const mode = name => page.getByRole('group', { name: 'Amounts to display' }).getByRole('button', { name, exact: true });
  await expect(mode('Net')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.getByRole('button', { name: 'Review exclusions' })).toHaveCount(0);
  await expect(page.getByRole('button', { name: /Food & Dining, Oct 2026/ }).locator('..')).toHaveClass('monthly-outflow');
  await expect(page.getByRole('button', { name: /Income, Oct 2026/ }).locator('..')).toHaveClass('monthly-inflow');
  const palette = await page.locator('.monthly-breakdown').evaluate(view => {
    const tones = name => getComputedStyle(view.querySelector(`td.monthly-${name}`)).getPropertyValue('--monthly-tone').trim();
    const theme = getComputedStyle(view);
    return [tones('outflow') === theme.getPropertyValue('--red').trim(), tones('inflow') === theme.getPropertyValue('--green').trim()];
  });
  expect(palette).toEqual([true, true]);
  await group.click();
  await expect(page.getByRole('rowheader', { name: 'Restaurant', exact: true })).toBeVisible();
  const back = page.getByRole('button', { name: 'Back to Pro Analytics' });
  await page.getByRole('button', { name: /Food & Dining → Restaurant, Aug 2026/ }).click();
  await expect(page.locator('#transactionsTbody')).toContainText('Lunch outside plan');
  await back.click();
  const pizza = page.getByRole('button', { name: /Food & Dining → Pizza, Aug 2026/ });
  await expect(pizza).toHaveText('€0.00');
  await mode('Spending').click();
  await expect(pizza).toHaveText('−€20.00');
  await pizza.click();
  await expect(page.locator('#filterType')).toHaveValue('expense');
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(1);
  await expect(page.locator('#transactionsTbody')).toContainText('Pizza dinner');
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
  await tab(page, 'Analytics');
  await expect(page.locator('#analytics-tab-pane .exclusions-notice')).toContainText('1 subcategory');
  await expect(page.locator('#analyticsTimePeriod')).toHaveValue('last_3_months');
});

test('category breakdown fills the desktop work area and scrolls inside the table', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await launch(page);
  await openRows(page, Array.from({ length: 42 }, (_, index) =>
    row(`Purchase ${index}`, -index - 1, `Category ${index}`, 'Expense',
      new Date(Date.UTC(2025, index % 20, 2, 12)).toISOString())));
  await tab(page, 'Pro Analytics');

  const area = page.getByRole('region', { name: 'Category breakdown table' });
  const frame = page.locator('.monthly-breakdown-frame');
  await expect(frame).toHaveCSS('border-radius', '12px');
  await expect(frame).toHaveCSS('overflow', 'clip');
  expect(await frame.evaluate(element => {
    const { left, right, top, bottom } = element.getBoundingClientRect();
    return [[left + 1, top + 1], [right - 1, top + 1], [left + 1, bottom - 1], [right - 1, bottom - 1]]
      .every(([x, y]) => !element.contains(document.elementFromPoint(x, y)));
  })).toBe(true);
  const matrix = await area.boundingBox();
  const sidebar = await page.getByRole('complementary', { name: 'Workspace navigation' }).boundingBox();
  const header = await page.locator('.app-chrome').boundingBox();
  expect(sidebar.width).toBe(76);
  expect(matrix.x - sidebar.x - sidebar.width).toBeLessThan(20);
  expect(1440 - matrix.x - matrix.width).toBeLessThan(20);
  expect(matrix.y - header.y - header.height).toBeLessThan(90);
  expect(900 - matrix.y - matrix.height).toBeLessThan(65);
  const totalRow = page.getByRole('rowheader', { name: 'Total', exact: true });
  const totalColumn = page.getByRole('columnheader', { name: 'Total', exact: true });
  const firstColumn = page.getByRole('columnheader', { name: 'Category / Subcategory' });
  const monthHeader = page.getByRole('columnheader', { name: 'Jan 2025', exact: true });
  const scrollbarPalettes = new Set();
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme });
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', colorScheme);
    const palette = await area.evaluate(element => {
      const heading = element.querySelector('thead tr:first-child th');
      const customScrollbar = CSS.supports('selector(::-webkit-scrollbar)');
      return {
        scrollbar: customScrollbar
          ? getComputedStyle(element, '::-webkit-scrollbar-track').backgroundColor
          : getComputedStyle(element).scrollbarColor,
        customScrollbar,
        corner: getComputedStyle(element, '::-webkit-scrollbar-corner').backgroundColor,
        railWidth: getComputedStyle(element, '::-webkit-scrollbar').width,
        heading: getComputedStyle(heading).backgroundColor,
      };
    });
    expect(palette.scrollbar).toContain(palette.heading);
    if (palette.customScrollbar) {
      expect(palette.corner).toBe(palette.heading);
      expect(palette.railWidth).toBe('12px');
    }
    scrollbarPalettes.add(palette.scrollbar);
  }
  expect(scrollbarPalettes.size).toBe(2);
  const rowBefore = await totalRow.boundingBox();
  const colBefore = await totalColumn.boundingBox();
  const firstBefore = await firstColumn.boundingBox();
  const monthBefore = await monthHeader.boundingBox();
  await expect(firstColumn).toHaveCSS('box-shadow', 'none');
  await expect(totalColumn).not.toHaveCSS('box-shadow', 'none');
  const scrolled = await area.evaluate(element => {
    element.scrollTop = (element.scrollHeight - element.clientHeight) / 2;
    element.scrollLeft = (element.scrollWidth - element.clientWidth) / 2;
    return { top: element.scrollTop, left: element.scrollLeft };
  });
  expect(scrolled.top).toBeGreaterThan(0);
  expect(scrolled.left).toBeGreaterThan(0);
  expect(Math.abs((await totalRow.boundingBox()).y - rowBefore.y)).toBeLessThan(1.5);
  expect(Math.abs((await totalColumn.boundingBox()).x - colBefore.x)).toBeLessThan(1.5);
  expect(Math.abs((await firstColumn.boundingBox()).x - firstBefore.x)).toBeLessThan(1.5);
  expect(Math.abs((await monthHeader.boundingBox()).y - monthBefore.y)).toBeLessThan(1.5);
  await expect(firstColumn).not.toHaveCSS('box-shadow', 'none');
  await expect(totalColumn).not.toHaveCSS('box-shadow', 'none');
  expect(await page.evaluate(() => window.scrollY)).toBe(0);

  const grandTotal = page.getByRole('button', { name: /View transactions for Total, Period total/ });
  const amount = grandTotal.locator('.money-amount');
  await expect(area).toHaveCSS('scrollbar-gutter', 'stable');
  const safeFromScrollbar = () => amount.evaluate(value => {
    const scroll = value.closest('.monthly-breakdown-scroll');
    const bounds = scroll.getBoundingClientRect();
    const rightEdge = value.getBoundingClientRect().right;
    const gutter = scroll.offsetWidth - scroll.clientWidth;
    return {
      needsVerticalScroll: scroll.scrollHeight > scroll.clientHeight,
      fits: bounds.right - rightEdge >= Math.max(12, gutter),
    };
  });
  await expect.poll(safeFromScrollbar).toEqual({ needsVerticalScroll: true, fits: true });
  const cell = await grandTotal.boundingBox();
  await page.mouse.click(cell.x + cell.width / 2, cell.y + cell.height / 2);
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(42);
  await page.getByRole('button', { name: 'Back to Pro Analytics' }).click();
  await expect.poll(() => area.evaluate(element => ({ top: element.scrollTop, left: element.scrollLeft }))).toEqual(scrolled);
  await area.evaluate(element => { element.scrollLeft = element.scrollWidth; });
  await expect(totalColumn).toHaveCSS('box-shadow', 'none');
  await expect.poll(safeFromScrollbar).toEqual({ needsVerticalScroll: true, fits: true });

  // Model a native overlay that leaves the scrollport height unchanged.
  const overlay = await page.addStyleTag({ content: `
    .monthly-breakdown-scroll { scrollbar-width: none; }
    .monthly-breakdown-scroll::-webkit-scrollbar { display: none; }
  ` });
  const guard = area.locator('.monthly-scrollbar-guard');
  await area.evaluate(element => {
    element.scrollLeft = element.scrollWidth / 3;
    element.scrollTop = element.scrollHeight / 3;
  });
  await expect(guard).toBeVisible();
  const bottom = await area.boundingBox();
  expect(Math.abs((await guard.boundingBox()).y + (await guard.boundingBox()).height - bottom.y - bottom.height)).toBeLessThan(1.5);
  expect(await guard.evaluate(element => {
    const { left, right, top, height } = element.getBoundingClientRect();
    return [left + 5, (left + right) / 2, right - 5]
      .every(x => document.elementFromPoint(x, top + height / 2) === element);
  })).toBe(true);
  await area.evaluate(element => { element.scrollTop = element.scrollHeight; });
  const lastRow = await area.locator('tbody tr').last().boundingBox();
  expect(lastRow.y + lastRow.height).toBeLessThanOrEqual((await guard.boundingBox()).y + 1);
  await overlay.evaluate(element => element.remove());
});

test('category breakdown fits a year of ordinary amounts on laptop screens and reveals long names', async ({ page }) => {
  const category = 'Household purchases and everyday maintenance supplies';
  const subcategory = 'Scheduled repairs and replacement parts for household appliances';
  await launch(page);
  await openRows(page, [
    ...Array.from({ length: 12 }, (_, index) =>
      row(`Purchase ${index}`, -836.50, category, subcategory, `2026-${String(index + 1).padStart(2, '0')}-02`)),
    row('Salary', 240, 'Income', 'Salary', '2026-01-02'),
  ]);
  await tab(page, 'Pro Analytics');
  const area = page.getByRole('region', { name: 'Category breakdown table' });
  const sidebar = page.getByRole('complementary', { name: 'Workspace navigation' });
  const heading = page.getByRole('columnheader', { name: 'Jan 2026', exact: true });
  const categoryButton = page.getByRole('button', { name: category, exact: true });
  await expect(heading).toHaveText("Jan '26");
  await expect(categoryButton).toHaveAttribute('title', category);
  await categoryButton.click();
  const subcategoryHeader = page.getByRole('rowheader', { name: subcategory, exact: true });
  await expect(subcategoryHeader).toHaveAttribute('title', subcategory);
  for (const width of [1024, 1180, 1280, 1366, 1440]) {
    await page.setViewportSize({ width, height: 768 });
    if (width === 1024) {
      await expect(area).toHaveAttribute('data-more-end', '');
      await area.evaluate(element => { element.scrollLeft = element.scrollWidth; });
      await expect(area).toHaveAttribute('data-scrolled-start', '');
      await expect(area).not.toHaveAttribute('data-more-end', '');
      const lastMonth = page.getByRole('button', { name: new RegExp(`View transactions for ${category}, Dec 2026`) });
      await expect(lastMonth).toHaveText('−€836.50');
      const value = await lastMonth.locator('.money-amount').boundingBox();
      const total = await page.getByRole('columnheader', { name: 'Total', exact: true }).boundingBox();
      expect(value.x + value.width).toBeLessThanOrEqual(total.x);
    } else {
      await expect(area, `all months visible at ${width}px`).not.toHaveAttribute('data-more-end', '');
    }
    await expect(sidebar).toHaveCSS('width', '76px');
    await expect(sidebar.locator('#breakdown-tab > span')).toBeHidden();
    for (const label of [categoryButton, subcategoryHeader]) {
      const name = label.locator('.monthly-row-name');
      await expect(name).toHaveCSS('text-overflow', 'ellipsis');
      expect(await name.evaluate(element => element.scrollWidth > element.clientWidth)).toBe(true);
    }
  }
  const amount = page.getByRole('button', { name: new RegExp(`View transactions for ${category}, Jan 2026`) });
  await expect(amount).toHaveCSS('font-size', '13.5px');
  expect((await amount.boundingBox()).height).toBeLessThan(30);
  await expect(amount.locator('.money-number')).toHaveCSS('font-variant-numeric', 'tabular-nums');
  const income = page.getByRole('row', { name: /^Income/ });
  const februaryCell = income.getByRole('cell').nth(1);
  const janIncome = income.getByRole('cell').first();
  const otherCellInRow = amount.locator('xpath=../../td').nth(1);
  await amount.hover();
  await expect(heading).not.toHaveCSS('background-image', 'none');
  await expect(janIncome).not.toHaveCSS('background-image', 'none');
  await expect(otherCellInRow).not.toHaveCSS('background-image', 'none');
  await expect(februaryCell).toHaveCSS('background-image', 'none');
  await page.getByRole('heading', { name: 'Pro Analytics' }).hover();
  await expect(heading).toHaveCSS('background-image', 'none');
  await tab(page, 'Analytics');
  await expect(sidebar).toHaveCSS('width', '232px');
  await page.setViewportSize({ width: 1180, height: 768 });
  await expect(sidebar).toHaveCSS('width', '180px');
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
  await tab(page, 'Pro Analytics');
  const months = page.getByRole('table').getByRole('columnheader');
  await expect(months).toHaveText(['Category / Subcategory', "Jan '22", "Apr '24", "Aug '26", "Nov '26", 'Total']);
  await expect(page.getByRole('button', { name: 'Travel', exact: true })).toBeVisible();
  const matrixPeriod = page.locator('#breakdownTimePeriod');
  await expect(matrixPeriod).toHaveValue('overall');
  await matrixPeriod.selectOption('specific_month');
  await page.locator('#breakdownSpecificMonth').selectOption('2022-01');
  await expect(months).toHaveText(['Category / Subcategory', "Jan '22", 'Total']);
  await tab(page, 'Analytics');
  await expect(period).toHaveValue('specific_month');
  await expect(page.locator('#analyticsSpecificMonth')).toHaveValue('2022-01');
  await page.locator('#analyticsSpecificMonth').selectOption('2026-11');
  await tab(page, 'Pro Analytics');
  await expect(months).toHaveText(['Category / Subcategory', "Nov '26", 'Total']);
  await tab(page, 'Analytics');
  await period.selectOption('current_month');
  await tab(page, 'Pro Analytics');
  await expect(matrixPeriod).toHaveValue('current_month');
  await expect(months).toHaveText(['Category / Subcategory', "Nov '26", 'Total']);

  await page.setViewportSize({ width: 600, height: 900 });
  await expect(page.getByRole('tab', { name: 'Pro Analytics' })).toHaveCount(0);
  await expect(page.getByRole('tab', { name: 'Analytics' })).toHaveAttribute('aria-selected', 'true');
  await expect(period).toHaveValue('current_month');
  await page.setViewportSize({ width: 768, height: 900 });
  await tab(page, 'Pro Analytics');
  await expect(months).toHaveText(['Category / Subcategory', "Nov '26", 'Total']);
  await page.getByRole('button', { name: /View transactions for Total, Period total/ }).click();
  await page.setViewportSize({ width: 600, height: 900 });
  await page.getByRole('button', { name: 'Back to Analytics', exact: true }).click();
  await expect(page.getByRole('tab', { name: 'Analytics' })).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('#btnBackToAnalytics')).toBeHidden();
});
