import {
  test,
  expect,
  launch,
  openRows,
  row,
  tab,
  addModal,
  saveModal,
  expectHeaderGaps,
} from './fixtures.mjs';

test('cream opens the bundled demo in Overview and the shortcuts reach real data and records', async ({
  page,
}) => {
  await launch(page);
  await expect(page).toHaveTitle('cream');
  await page.getByRole('button', { name: /Take a look around/ }).click();
  await expect(page.locator('#appView')).toBeVisible();
  await expect(page.locator('#overview-tab-pane')).toBeVisible();
  await expect(page.locator('#currentFileName')).toHaveText('demo.csv');
  await expect(page.locator('#overviewNet')).toHaveText('+€11,943.93');
  await expect(page.locator('#overviewExpenses')).toHaveText('€24,563.57');
  await page
    .getByRole('button', { name: 'Review dataset', exact: false })
    .click();
  await expect(page.locator('#cleanupDirty')).toHaveText('8');
  await expect(page.locator('.health-summary-review')).toHaveText('9 issues in 8 transactions');
  await expect(page.locator('#cleanupCustom')).toHaveText('3');
  await tab(page, 'Overview');
  await page.locator('.recent-transaction').first().click();
  await expect(page.locator('#inputDescription')).toHaveValue(
    'Pizza, salad and drinks',
  );
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: /View all transactions/ }).click();
  await expect(page.locator('#list-tab-pane')).toBeVisible();
  await expect(
    page.locator('#transactionsTbody .mobile-row-click'),
  ).toHaveCount(136);
  await tab(page, 'Pro Analytics');
  await page.getByRole('button', { name: 'Food & Dining', exact: true }).click();
  await page.getByRole('button', { name: /Food & Dining → Pizza, Sept? 2026/ }).click();
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(1);
  await expect(page.locator('#transactionsTbody')).toContainText('Pizza, supplì and drinks');
});

test('overview and ticker keep all-time totals when Analytics has exclusions', async ({
  page,
}) => {
  await launch(page);
  await openRows(page, [
    row('Salary', 1000, 'Income', 'Salary'),
    row('Coffee', -10),
    row('Investment', -500, 'Investments', 'ETFs'),
    row('Broken', 'bad'),
  ]);
  await tab(page, 'Overview');
  await expect(page.locator('#overviewNet')).toHaveText('+€490.00');
  const ticker = page.locator('.ticker-group').first();
  await expect(ticker).toContainText('+€490.00');
  await tab(page, 'Analytics');
  await page.getByText('Exclude categories', { exact: true }).click();
  await page
    .locator('#analyticsExcludeCategory')
    .selectOption(JSON.stringify('Investments'));
  await page.locator('#analyticsAddExclusion').click();
  await expect(page.locator('#metricExpenses')).toHaveText('€10.00');
  await tab(page, 'Overview');
  await expect(page.locator('#overviewNet')).toHaveText('+€490.00');
  await expect(page.locator('#overviewExpenses')).toHaveText('€510.00');
  await expect(ticker).toContainText('+€490.00');
  await expect(ticker).toContainText('NEEDS REPAIR');
  await expect(page.locator('.recent-transaction')).toHaveCount(4);
  await tab(page, 'Dataset Health');
  await expect(page.locator('#cleanupTotal')).toHaveText('4');
  await expect(page.locator('#cleanupDirty')).toHaveText('1');
  await expect(page.locator('#btnSaveChanges')).toBeDisabled();
});

test('ticker can pause and resume and respects reduced motion with keyboard-scrollable static values', async ({
  page,
}) => {
  await launch(page);
  await openRows(page, [row()]);
  await expect(page.locator('.money-ticker button')).toHaveCount(0);
  await page.locator('.ticker-viewport').hover();
  await expect(page.locator('.ticker-track')).toHaveCSS('animation-play-state', 'paused');
  await page.mouse.move(0, 300);
  await expect(page.locator('.ticker-track')).toHaveCSS('animation-play-state', 'running');
  await page.getByRole('button', { name: 'Pause ticker', exact: true }).click();
  await page.mouse.move(0, 300);
  await expect(page.locator('.ticker-track')).toHaveCSS(
    'animation-play-state',
    'paused',
  );
  await page
    .getByRole('button', { name: 'Resume ticker', exact: true })
    .click();
  await page.mouse.move(0, 300);
  await expect(page.locator('.ticker-track')).toHaveCSS(
    'animation-play-state',
    'running',
  );
  await page.locator('.ticker-viewport').focus();
  await page.keyboard.press('Enter');
  await expect(page.locator('.ticker-track')).toHaveCSS('animation-play-state', 'paused');
  await page.keyboard.press('Space');
  await expect(page.locator('.ticker-track')).toHaveCSS('animation-play-state', 'running');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await expect(page.locator('.ticker-track')).toHaveCSS(
    'animation-name',
    'none',
  );
  await expect(page.locator('.ticker-viewport')).toHaveCSS(
    'overflow-x',
    'auto',
  );
  await expect(page.locator('.ticker-group').nth(1)).toBeHidden();
  await expect(page.locator('.ticker-group').first()).toContainText('EXPENSES');
});

test('workspace tabs support arrow-key navigation and maintain a single keyboard entry point', async ({
  page,
}) => {
  await launch(page);
  await openRows(page, [row()]);
  await page.locator('#overview-tab').focus();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#list-tab')).toBeFocused();
  await page.keyboard.press('ArrowDown');
  await expect(page.locator('#analytics-tab')).toBeFocused();
  await expect(page.locator('#analytics-tab')).toHaveAttribute(
    'aria-selected',
    'true',
  );
  await page.keyboard.press('End');
  await expect(page.locator('#cleanup-tab')).toBeFocused();
  await page.keyboard.press('Home');
  await expect(page.locator('#overview-tab')).toBeFocused();
  await expect(page.locator('#appTabs [tabindex="0"]')).toHaveCount(1);
});

test('all sections and the editor reflow across narrow phones, tablets and desktop without page overflow', async ({
  page,
}) => {
  await launch(page);
  await openRows(page, [
    row('A fairly long transaction description for a smaller screen', -1234.56),
    row('Income', 2500, 'Income', 'Salary'),
  ]);
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const name of [
      'Overview',
      'Transactions',
      'Analytics',
      'Dataset Health',
    ]) {
      await tab(page, name);
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        `${name} at ${width}px`,
      ).toBe(true);
      await expect(page.locator('.money-ticker')).toBeVisible();
    }
    await addModal(page);
    expect(
      await page
        .locator('#expenseModal')
        .evaluate((element) => element.scrollWidth <= innerWidth),
      `Editor at ${width}px`,
    ).toBe(true);
    await page.keyboard.press('Escape');
  }
});

test('live system theme changes update the palette without resetting the section, period or exclusions', async ({
  page,
}) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await launch(page);
  await openRows(page, [row(), row('ETF', -500, 'Investments', 'ETFs')]);
  await tab(page, 'Analytics');
  await page.locator('#analyticsTimePeriod').selectOption('overall');
  await page.getByText('Exclude categories', { exact: true }).click();
  await page
    .locator('#analyticsExcludeCategory')
    .selectOption(JSON.stringify('Investments'));
  await page.locator('#analyticsAddExclusion').click();
  await page.emulateMedia({ colorScheme: 'dark' });
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(11, 12, 11)',
  );
  await expect(page.locator('#metricExpenses')).toHaveText('€1.00');
  await expect(page.locator('#analyticsTimePeriod')).toHaveValue('overall');
  await expect(page.locator('#analyticsExclusionsPanel')).toHaveAttribute(
    'open',
  );
  await page.emulateMedia({ colorScheme: 'light' });
  await expect(page.locator('body')).toHaveCSS(
    'background-color',
    'rgb(255, 255, 255)',
  );
  await expect(page.locator('#analytics-tab')).toHaveAttribute(
    'aria-selected',
    'true',
  );
});

test('opening and closing a file start at the top even after scrolling the landing page or overview', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 664 });
  await launch(page);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.getByRole('button', { name: /Take a look around/ }).click();
  await expect(page.locator('#overview-tab-pane')).toBeVisible();
  await expect(page.locator('.cream-header')).toBeVisible();
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
  await page.evaluate(() => scrollTo(0, document.body.scrollHeight));
  await page.getByRole('button', { name: 'Close File', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.locator('#landingView')).toBeVisible();
  await expect(page.locator('.cream-header')).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(0);
});

test('Now fills the current local date and time without submitting the transaction', async ({
  page,
}) => {
  await launch(page);
  await openRows(page, []);
  await addModal(page);
  await page.getByRole('button', { name: 'Now', exact: true }).click();
  await expect(page.locator('#inputDate')).toHaveValue('2026-11-18');
  await expect(page.locator('#inputTime')).toHaveValue(/^12:00:/);
  await expect(page.locator('#expenseModal')).toBeVisible();
  await expect(page.locator('#btnSaveChanges')).toBeDisabled();
});

test('open files are protected from unload and saving a download does not trigger a browser prompt', async ({
  page,
}) => {
  await launch(page);
  await openRows(page, [row()]);
  const wouldWarn = () =>
    page.evaluate(() => {
      const event = new Event('beforeunload', { cancelable: true });
      window.dispatchEvent(event);
      return event.defaultPrevented;
    });
  expect(await wouldWarn()).toBe(true);
  await addModal(page);
  await page.locator('#inlineInput').fill('2026-11-18, -5, Save test');
  await page
    .getByRole('button', { name: 'Save Transaction', exact: true })
    .click();
  expect(await wouldWarn()).toBe(true);
  const dialogs = [];
  page.on('dialog', async (dialog) => {
    dialogs.push(dialog.type());
    await dialog.dismiss();
  });
  const download = page.waitForEvent('download');
  await page.locator('#btnSaveChanges').click();
  await (await download).path();
  await expect(page.locator('#unsavedWarning')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm saved', exact: true }).click();
  await expect(page.locator('#unsavedWarning')).toBeHidden();
  await expect(page.locator('#btnSaveChanges')).toBeDisabled();
  expect(dialogs).toEqual([]);
  expect(await wouldWarn()).toBe(true);
});

test('LAN-compatible IDs support CSV import, manual and multiline entry, and download without randomUUID', async ({ page }) => {
  await page.addInitScript(() => Object.defineProperty(crypto, 'randomUUID', { value: undefined, configurable: true }));
  await launch(page);
  await openRows(page, [row('Imported')]);
  await addModal(page);
  await page.locator('#inputDate').fill('2026-11-18');
  await page.locator('#inputAmount').fill('-2');
  await page.locator('#inputDescription').fill('Manual');
  await page.getByRole('button', { name: 'Save Transaction', exact: true }).click();
  await addModal(page);
  await page.locator('#inlineInput').fill('2026-11-18, -3, Inline one\n2026-11-18, -4, Inline two');
  await page.getByRole('button', { name: 'Save Transaction', exact: true }).click();
  const ids = await page.locator('#transactionsTbody .mobile-row-click').evaluateAll(rows => rows.map(row => row.dataset.id));
  expect(ids).toHaveLength(4);
  expect(new Set(ids).size).toBe(4);
  const download = page.waitForEvent('download');
  await page.locator('#btnSaveChanges').click();
  await (await download).path();
  await expect(page.locator('#unsavedWarning')).toBeVisible();
  await page.getByRole('button', { name: 'Confirm saved', exact: true }).click();
  await expect(page.locator('#btnSaveChanges')).toBeDisabled();
});

test('issue counts highlight problems and the cream logo returns to Overview without discarding edits', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await launch(page);
  await openRows(page, [row('Needs review', -1, 'Unknown', '')]);
  await tab(page, 'Dataset Health');
  await expect(page.locator('#cleanupIssueCount')).toHaveClass(/text-danger/);
  await expect(page.locator('#cleanupDirty')).toHaveCSS('color', 'rgb(89, 95, 89)');
  await expect(page.locator('#cleanupCustom button')).toHaveCSS('color', 'rgb(145, 102, 32)');
  await expect(page.locator('#cleanupCustom button')).toHaveCSS('text-decoration-line', 'none');
  await expect(page.getByRole('heading', { name: 'Transactions with custom classifications', exact: true })).toHaveClass(/text-warning/);
  await expect(page.locator('.health-summary-review')).toHaveText('1 issue in 1 transaction');
  await expect(page.getByRole('heading', { name: 'Needs review', exact: true })).toHaveClass(/text-danger/);
  await addModal(page);
  await page.locator('#inlineInput').fill('2026-11-18, -1, Pending');
  await page.getByRole('button', { name: 'Save Transaction', exact: true }).click();
  await page.getByRole('button', { name: 'cream home', exact: true }).click();
  await expect(page.locator('#overview-tab-pane')).toBeVisible();
  await expect(page.locator('#currentFileName')).toHaveText('test.csv');
  await expect(page.locator('#unsavedWarning')).toBeVisible();
  await page.locator('#btnCloseFile').click({ trial: true });

});

test('subcategory choices narrow by category and clearing the category restores all groups', async ({ page }) => {
  await launch(page); await openRows(page, []); await addModal(page);
  await expect(page.locator('#inputSubcategory optgroup')).toHaveCount(21);
  await page.locator('#inputCategory').selectOption('Travel');
  await expect(page.locator('#inputSubcategory optgroup')).toHaveCount(1);
  await page.locator('#inputSubcategory').selectOption(JSON.stringify(['Travel', 'Accommodation']));
  await page.locator('#inputCategory').selectOption('');
  await page.locator('#inputSubcategory').selectOption(JSON.stringify(['Income', 'Salary']));
  await expect(page.locator('#inputCategory')).toHaveValue('Income');
});

test('analytics period and exclusions remain adjustable without a global reset', async ({ page }) => {
  await launch(page); await openRows(page, [row()]); await tab(page, 'Analytics');
  await expect(page.locator('#analyticsExclusionSummary')).toBeHidden();
  await page.getByText('Exclude categories', { exact: true }).click();
  await page.locator('#analyticsExcludeAll').click();
  await page.locator('#analyticsTimePeriod').selectOption('overall');
  await expect(page.getByRole('button', { name: 'Clear filters', exact: true })).toHaveCount(0);
  await page.locator('#analyticsTimePeriod').selectOption('last_12_months');
  await page.locator('#analyticsIncludeAll').click();
  await expect(page.locator('#analyticsTimePeriod')).toHaveValue('last_12_months');
  await expect(page.locator('#metricExpenses')).toHaveText('€1.00');
  await expect(page.locator('#analyticsExclusionSummary')).toContainText('0 categories');
});

test('ledger filters compose with search, scope bulk selection and survive analytics drilldown round trips', async ({ page }) => {
  await launch(page); await openRows(page, [row('Coffee', -10), row('Pay', 100, 'Income', 'Salary'), row('Earlier coffee', -20, 'Bar', 'Coffee', '2026-10-01T12:00:00+02:00')]);
  await page.getByText('Transaction filters', { exact: true }).click();
  await page.locator('#filterCategory').selectOption(JSON.stringify('Bar'));
  await page.locator('#filter-from').fill('2026-11-01');
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(1);
  await page.locator('#btnSelectMode').click(); await page.locator('#selectAllCheckbox').check();
  await expect(page.locator('#selectedCount')).toHaveText('1');
  await page.getByRole('button', { name: 'Clear', exact: true }).click();
  await page.locator('#filterType').selectOption('income');
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(1);
  await tab(page, 'Analytics');
  await page.locator('#detailedCategoryList .category-header .btn-filter-tx').click();
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(2);
  await page.locator('#btnBackToAnalytics').click(); await tab(page, 'Transactions');
  await expect(page.locator('#filterType')).toHaveValue('income');
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(1);
  await expect(page.locator('#btnSaveChanges')).toBeDisabled();
});

test('transaction search uses one custom clear control without the native search cancel button', async ({ page }) => {
  await launch(page); await openRows(page, [row('Coffee'), row('Salary', 100, 'Income', 'Salary')]);
  const search = page.getByRole('searchbox', { name: 'Search transactions', exact: true });
  await expect(search).toHaveAttribute('type', 'text');
  await search.fill('Coffee');
  await expect(page.locator('#btnClearSearch')).toBeVisible();
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(1);
  await page.locator('#btnClearSearch').click();
  await expect(search).toHaveValue('');
  await expect(page.locator('#btnClearSearch')).toBeHidden();
  await expect(page.locator('#transactionsTbody .mobile-row-click')).toHaveCount(2);
});

test('working text is comfortably sized and the overview balance separates sign currency and value', async ({ page }) => {
  await launch(page); await openRows(page, [row('Legible coffee', -10)]);
  await expect(page.locator('.transaction-table')).toHaveCSS('font-size', '16px');
  await expect(page.locator('#inputSearchTransaction')).toHaveCSS('font-size', '17px');
  await expect(page.locator('#transactionsTbody')).toContainText('02-11-2026 14:28');
  await expect(page.locator('#transactionsTbody')).not.toContainText('14:28:36');
  await tab(page, 'Overview');
  const parts = page.locator('#overviewNet .money-amount > span');
  await expect(parts).toHaveText(['−', '€', '10.00']);
  const sign = await parts.nth(0).boundingBox(), currency = await parts.nth(1).boundingBox(), value = await parts.nth(2).boundingBox();
  expect(currency.x - (sign.x + sign.width)).toBeGreaterThan(3);
  expect(value.x - (currency.x + currency.width)).toBeGreaterThan(3);
  await expect(page.locator('#overview-tab-pane h1')).toHaveText('Overview');
  await expect(page.locator('#overview-tab-pane .page-description')).toHaveText('Income, spending and dataset health at a glance.');
  await expect(page.getByText('All included data', { exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await tab(page, 'Transactions');
  await expect(page.locator('.mobile-visible .fw-bold.text-truncate')).toHaveCSS('font-size', '16px');
  await expect(page.locator('.mobile-visible .text-muted.small').first()).toHaveCSS('font-size', '14px');
});

test('section and metric labels stay readable on desktop', async ({ page }) => {
  await launch(page);
  await expect(page.locator('.landing-choice h2').first()).toHaveCSS('font-size', '30px');
  await openRows(page, [row()]);
  await tab(page, 'Overview');
  for (const selector of ['.month-spotlight .eyebrow', '.flow-panel .eyebrow', '.net-details > div > span']) {
    await expect(page.locator(selector).first()).toHaveCSS('font-size', '14px');
  }
  const headings = await page.locator('.overview section h2').evaluateAll(elements => elements.map(el => parseFloat(getComputedStyle(el).fontSize)));
  expect(headings).toHaveLength(7);
  expect(Math.min(...headings)).toBeGreaterThanOrEqual(25);
  expect(Math.max(...headings)).toBeLessThanOrEqual(28);
  await tab(page, 'Analytics');
  const netHeading = await page.locator('.analytics-net .eyebrow').evaluate(el => parseFloat(getComputedStyle(el).fontSize));
  expect(netHeading).toBeGreaterThanOrEqual(19);
  expect(netHeading).toBeLessThanOrEqual(21);
});

test('Dataset Health count stays inside narrow desktop navigation without clipping the label', async ({ page }) => {
  await launch(page);
  await openRows(page, Array.from({ length: 125 }, (_, i) => row(`Review ${i}`, -1, '', '')));
  for (const width of [768, 991, 992, 1024, 1199, 1200, 1280, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await tab(page, 'Dataset Health');
    const badge = page.locator('#cleanup-tab .health-nav-count');
    await expect(badge).toHaveText('125');
    const badgeBox = await badge.boundingBox();
    for (const selector of ['#cleanup-tab', '.workspace-sidebar']) {
      const box = await page.locator(selector).boundingBox();
      expect(badgeBox.x, `${selector} left at ${width}`).toBeGreaterThanOrEqual(box.x);
      expect(badgeBox.x + badgeBox.width, `${selector} right at ${width}`).toBeLessThanOrEqual(box.x + box.width);
      expect(badgeBox.y + badgeBox.height).toBeLessThanOrEqual(box.y + box.height);
    }
    if (width >= 992) {
      const labels = await page.locator('#appTabs .workspace-tab > span:not(.health-nav-count)').evaluateAll(elements => elements.map(element => {
        const range = document.createRange();
        range.selectNodeContents(element);
        return { text: element.textContent, lines: range.getClientRects().length, fits: element.scrollWidth <= element.clientWidth };
      }));
      expect(labels.map(({ text }) => text)).toEqual(['Overview', 'Transactions', 'Analytics', 'Pro Analytics', 'Health']);
      for (const { text, lines, fits } of labels) {
        expect(lines, `${text} lines at ${width}px`).toBe(1);
        expect(fits, `${text} fits at ${width}px`).toBe(true);
      }
      const label = page.locator('#cleanup-tab > span:not(.health-nav-count)');
      await expect(label).toBeVisible();
      expect(await label.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
      const labelBox = await label.boundingBox();
      expect(labelBox.x + labelBox.width).toBeLessThanOrEqual(badgeBox.x);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('a narrow desktop can unlock, edit and relock without header overlaps', async ({ page }) => {
  await page.setViewportSize({ width: 500, height: 900 });
  await launch(page);
  await openRows(page, [row()]);
  await expect(page.locator('#btnToggleViewOnly')).toBeVisible();
  for (const width of [320, 500, 767]) {
    await page.setViewportSize({ width, height: 900 });
    const controls = ['.brand-lockup', '#btnToggleViewOnly', '#btnAddExpense'];
    const boxes = await Promise.all(controls.map(selector => page.locator(selector).boundingBox()));
    expect(boxes[0].x + boxes[0].width).toBeLessThanOrEqual(boxes[1].x);
    expect(boxes[1].x + boxes[1].width).toBeLessThanOrEqual(boxes[2].x);
    await expectHeaderGaps(page, ['#btnRefreshPage', '#btnToggleViewOnly', '#btnUndoChanges', '#btnSaveChanges', '#btnAddExpense']);
    await expectHeaderGaps(page, ['#currentFileName', '#btnCloseFile']);
    const add = await page.locator('#btnAddExpense').boundingBox();
    const close = await page.locator('#btnCloseFile').boundingBox();
    expect(add.x).toBe(close.x);
    expect(add.y - close.y - close.height).toBeCloseTo(8, 0);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.locator('#btnToggleViewOnly').click();
    await expect(page.locator('#btnAddExpense')).toBeHidden();
    await expect(page.locator('#btnToggleViewOnly')).toBeVisible();
    await expectHeaderGaps(page, ['#currentFileName', '#btnToggleViewOnly', '#btnRefreshPage', '#btnCloseFile']);
    await page.locator('#btnToggleViewOnly').click();
    await expect(page.locator('#btnAddExpense')).toBeVisible();
  }
  await addModal(page); await page.locator('#inlineInput').fill('2026-11-21, -2, Narrow desktop'); await saveModal(page);
  await expect(page.locator('#unsavedWarning')).toBeVisible();
});

test('workspace headings pair section names with one helpful subtitle', async ({ page }) => {
  await launch(page); await openRows(page, [row()]);
  for (const [name, id] of [['Overview','overview'], ['Transactions','list'], ['Analytics','analytics'], ['Dataset Health','cleanup']]) {
    await tab(page, name);
    await expect(page.locator(`#${id}-tab-pane h1`)).toHaveText(name);
    await expect(page.locator(`#${id}-tab-pane .page-heading .eyebrow`)).toHaveCount(0);
    const subtitle = page.locator(`#${id}-tab-pane .page-heading .page-description`);
    await expect(subtitle).toHaveCount(1);
    await expect(subtitle).toBeVisible();
    expect((await subtitle.textContent()).length).toBeLessThan(85);
  }
});

test('desktop Dataset Health card uses a prominent contained percentage graphic', async ({ page }) => {
  await launch(page); await openRows(page, [row('Clean'), row('Review', -1, '', '')]);
  await tab(page, 'Overview');
  const overview = page.locator('#overview-tab-pane');
  for (const width of [1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1080 });
    const panel = await overview.locator('.health-spotlight').boundingBox();
    const ring = await overview.locator('.health-ring').boundingBox();
    expect(ring.width).toBeGreaterThanOrEqual(160);
    expect(ring.width).toBeLessThanOrEqual(224);
    expect(ring.height / panel.height).toBeGreaterThan(.25);
    expect(ring.x).toBeGreaterThanOrEqual(panel.x);
    expect(ring.x + ring.width).toBeLessThanOrEqual(panel.x + panel.width);
    const caption = await overview.locator('.health-ring-caption').boundingBox();
    expect(caption.y).toBeGreaterThanOrEqual(ring.y + ring.height);
  }
  await expect(overview.locator('.health-spotlight h2')).toHaveText('Dataset health');
});

test('Overview and Analytics share the full dataset health report and card colors', async ({ page }) => {
  await page.emulateMedia({ colorScheme: 'light' });
  await launch(page);
  await openRows(page, [
    ...Array.from({ length: 200 }, (_, i) => row(`Clean ${i}`)),
    row('Review', -1, '', '', '2026-10-10'),
    row('Salary', 100, 'Income', 'Salary'),
  ]);
  for (const [name, id] of [['Overview', 'overview'], ['Analytics', 'analytics']]) {
    await tab(page, name);
    const pane = page.locator(`#${id}-tab-pane`);
    if (name === 'Analytics') await pane.locator('#analyticsTimePeriod').selectOption('current_month');
    await expect(pane.locator('.health-ring')).toHaveText('99%');
    await expect(pane.locator('.health-ring-caption')).toHaveText('1 of 202 transactions to review.');
    await expect(pane.locator('.need-want-row-want h3')).toHaveCSS('color', 'rgb(193, 62, 59)');
    for (const [kind, color] of [['spending', 'rgb(193, 62, 59)'], ['income', 'rgb(20, 122, 75)']]) {
      await expect(pane.getByRole('heading', { name: `Top ${kind} category`, exact: true })).toHaveCSS('color', color);
      await expect(pane.getByRole('heading', { name: `Top ${kind} tag`, exact: true })).toHaveCSS('color', color);
      await expect(pane.locator(`.highlight-${kind} .highlight-label`).first()).toHaveCSS('color', 'rgb(22, 24, 23)');
      await expect(pane.locator(`.highlight-${kind} .highlight-amount`).first()).toHaveCSS('color', color);
    }
  }
  await page.getByRole('tabpanel', { name: 'Analytics' }).getByRole('button', { name: 'Review dataset' }).click();
  await expect(page.locator('.health-summary h6')).toHaveText([
    'Total transactions', 'No detected issues', 'Needs review', 'Transactions with custom classifications',
  ]);
  await expect(page.locator('#cleanupStatus')).toHaveCount(0);
});

test('the editable desktop ledger keeps amounts and actions in view with long transaction fields', async ({ page }) => {
  await launch(page);
  await openRows(page, [{
    ...row('Example transaction with a long description', -9876543210.12, 'LongCategory'.repeat(10), 'LongSubcategory'.repeat(10)),
    Tags: '#' + 'longtag'.repeat(20),
    Notes: 'A note with extra details. '.repeat(20),
  }]);
  const table = page.locator('#transactionsTable');
  for (const width of [768, 900, 1024, 1200, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await table.evaluate(el => el.parentElement.scrollWidth <= el.parentElement.clientWidth)).toBe(true);
    for (const selector of ['.amount-cell', '.btn-edit', '.btn-del']) {
      const bounds = await table.locator(selector).boundingBox();
      expect(bounds.x + bounds.width).toBeLessThanOrEqual(width);
    }
  }
});

test('desktop navigation stays anchored and file status stays beside the filename', async ({ page }) => {
  await launch(page);
  await openRows(page, Array.from({ length: 45 }, (_, i) => row(`Purchase ${i}`, -10)));
  for (const width of [768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 800 });
    await page.evaluate(() => window.scrollTo(0, 0));
    const sidebar = page.locator('.workspace-sidebar');
    await expect.poll(async () => (await sidebar.boundingBox()).y).toBeCloseTo((await page.locator('.app-chrome').boundingBox()).height, 0);
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    expect(await page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    await expect.poll(async () => (await sidebar.boundingBox()).y).toBeCloseTo((await page.locator('.app-chrome').boundingBox()).height, 0);
    const after = await sidebar.boundingBox();
    expect(after.y + after.height).toBe(800);
    await expect(page.locator('.cream-footer')).toHaveCount(0);
    const name = await page.locator('#currentFileName').boundingBox();
    const status = await page.locator('.file-status').boundingBox();
    expect(Math.abs(status.y + status.height / 2 - name.y - name.height / 2)).toBeLessThan(2);
    const context = ['.file-context > i', '#currentFileName', '.file-status'];
    await expectHeaderGaps(page, [...context, '#btnUndoChanges', '#btnSaveChanges', '#btnAddExpense', '#btnToggleViewOnly', '#btnRefreshPage', '#btnCloseFile']);
    await page.locator('#btnToggleViewOnly').click();
    await expect(page.locator('#btnAddExpense')).toBeHidden();
    await expectHeaderGaps(page, [...context, '#btnToggleViewOnly', '#btnRefreshPage', '#btnCloseFile']);
    await page.locator('#btnToggleViewOnly').click();
  }
});

test('the editable demo banner places the action alongside the message and stacks on narrow screens', async ({ page }) => {
  await launch(page);
  await expect(page.getByRole('heading', { name: 'Welcome to cream.', exact: true })).toBeVisible();
  await page.getByRole('button', { name: /Take a look around/ }).click();
  const notice = page.locator('#demoNotice');
  await expect(notice.locator('p')).toHaveText("Demo session — changes are temporary and won't be saved when closed.");
  const action = notice.getByRole('button', { name: 'Try adding a transaction' });
  await expect(action).toBeVisible();
  await expect(notice).toHaveCSS('flex-direction', 'row');
  await tab(page, 'Pro Analytics');
  await expect(notice).toHaveCount(0);
  await expect(page.getByRole('heading', { name: 'Pro Analytics' })).toBeVisible();
  await tab(page, 'Analytics');
  await expect(notice).toBeVisible();
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 520, height: 900 });
    await expect(notice).toHaveCSS('flex-direction', 'column');
    const message = await notice.locator('p').boundingBox();
    const button = await action.boundingBox();
    expect(button.y - message.y - message.height).toBeCloseTo(12, 0);
    expect(button.width).toBeCloseTo(message.width, 0);
  }
});

test('landing centers the hero, aligns the action cards, and keeps the demo close', async ({ page }, testInfo) => {
  await launch(page);
  const heading = page.getByRole('heading', { name: 'Welcome to cream.', exact: true });
  await expect(heading.locator('.cream-wordmark .cream-star')).toBeVisible();
  await expect(page.locator('.cream-header')).toHaveCount(0);
  await expect(page.locator('.money-ticker')).toBeVisible();
  for (const width of [320, 390, 767, 768, 1024, 1279, 1280, 1440, 1920]) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({ colorScheme: width === 390 ? 'dark' : 'light' });
    const welcome = await page.locator('.landing-welcome').boundingBox();
    const fresh = await page.locator('.landing-new-file').boundingBox();
    const open = await page.locator('#dropZone').boundingBox();
    expect(welcome.width).toBeLessThanOrEqual(620);
    expect(Math.abs(welcome.x + welcome.width / 2 - width / 2)).toBeLessThan(1);
    expect(welcome.y + welcome.height).toBeLessThan(fresh.y);
    expect((await page.locator('.money-ticker').boundingBox()).y).toBe(0);
    if (width >= 768) {
      expect(open.x - fresh.x - fresh.width).toBeCloseTo(24, 0);
      expect(fresh.y).toBe(open.y);
      expect(fresh.width).toBeCloseTo(open.width, 0);
      expect(fresh.height).toBeCloseTo(open.height, 0);
      expect(open.x + open.width - fresh.x).toBeLessThanOrEqual(920);
      for (const [left, right] of [
        ['.drop-zone-top .eyebrow', '.fresh-heading .eyebrow'],
        ['.file-illustration', '.landing-new-file .landing-visual'],
        ['#existingFileTitle', '#newFileTitle'],
        ['#btnOpenFile', '#btnCreateNewFile'],
        ['.drop-zone-note', '.fresh-note'],
      ]) {
        expect((await page.locator(left).boundingBox()).y).toBeCloseTo((await page.locator(right).boundingBox()).y, 0);
      }
    } else {
      expect(open.y - fresh.y - fresh.height).toBeCloseTo(24, 0);
      expect(fresh.x).toBe(open.x);
      expect(fresh.width).toBe(open.width);
    }
    await expect(page.locator('.landing-new-file #btnCreateNewFile')).toBeVisible();
    await expect(page.locator('.landing-demo-area .landing-demo')).toBeVisible();
    const demo = await page.locator('.landing-demo-area').boundingBox();
    expect(demo.y - open.y - open.height).toBeCloseTo(24, 0);
    if ([390, 1024, 1440].includes(width)) {
      await expect(page.locator('body')).toHaveCSS('background-color', width === 390 ? 'rgb(11, 12, 11)' : 'rgb(255, 255, 255)');
      await page.screenshot({ path: testInfo.outputPath(`landing-centered-${width}.png`), fullPage: true, animations: 'disabled', scale: 'css' });
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('landing explains the copy-based save flow when direct CSV saving is unavailable', async ({ page }) => {
  await launch(page);
  const note = page.getByRole('complementary', { name: 'Saving CSV files' });
  await expect(note).toBeVisible();
  await expect(note).toContainText('Safari on Mac, Firefox');
  await expect(note).toContainText('shares or downloads an updated CSV');
  await expect(note).toContainText('Use that copy next time');
  await expect(note).toContainText('desktop Chrome, use Browse Files to save directly');
  await expect(note).toContainText('over HTTPS or on localhost');

  await page.getByRole('button', { name: /Take a look around/ }).click();
  await expect(page.locator('#currentFileName')).toHaveText('demo.csv');
  await page.evaluate(() => {
    window.showOpenFilePicker = () => {};
    window.showSaveFilePicker = () => {};
  });
  await page.getByRole('button', { name: 'Close File', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.locator('#landingView')).toBeVisible();
  await expect(note).toHaveCount(0);
});

test('landing Open card highlights its full drop surface and imports the CSV', async ({ page }) => {
  await launch(page);
  await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
  const card = page.locator('#dropZone');
  const surface = card.locator('.file-illustration');
  await surface.hover();
  await expect(card).toHaveCSS('border-top-color', 'rgb(21, 128, 61)');
  await page.locator('.landing-welcome h1').hover();
  const dataTransfer = await page.evaluateHandle(() => {
    const data = new DataTransfer();
    data.items.add(new File([
      'DateTime,Amount,Description,Category,Subcategory,Tags,Notes\n2026-11-02,-1,Landing drop,Bar,Coffee,,',
    ], 'landing-drop.csv', { type: 'text/csv' }));
    return data;
  });
  const overlay = page.locator('#globalDropOverlay');
  try {
    await surface.dispatchEvent('dragenter', { dataTransfer });
    await expect(overlay).toBeVisible();
    await expect(card).toHaveCSS('outline-style', 'solid');
    await surface.dispatchEvent('dragleave', { dataTransfer });
    await expect(overlay).toBeHidden();
    await expect(card).toHaveCSS('outline-style', 'none');
    await surface.dispatchEvent('dragenter', { dataTransfer });
    await surface.dispatchEvent('drop', { dataTransfer });
    await expect(overlay).toBeHidden();
    await expect(page.locator('#currentFileName')).toHaveText('landing-drop.csv');
    await expect(page.locator('.recent-transaction')).toContainText('Landing drop');
  } finally {
    await dataTransfer.dispose();
  }
});

test('analytics uses consistent headings and section colors with readable monthly comparison', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Investment', -1000, 'Investments', 'ETFs'), row('Salary', 2000, 'Income', 'Salary')]);
  await tab(page, 'Analytics');
  for (const width of [320, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme });
      await expect(page.locator('html')).toHaveAttribute('data-bs-theme', theme);
      const titles = page.locator('.analytics-chart .card-title, .analytics-breakdown .card-title');
      const sizes = await titles.evaluateAll(elements => elements.map(el => parseFloat(getComputedStyle(el).fontSize)));
      expect(Math.min(...sizes)).toBeGreaterThanOrEqual(25);
      expect(Math.max(...sizes)).toBeLessThanOrEqual(28);
      await expect(page.locator('.analytics-chart-period').first()).toHaveCSS('font-size', '14px');
      for (const kind of ['expenses', 'income']) {
        const section = page.locator(`.breakdown-${kind}`);
        const color = await section.locator('.card-title').evaluate(el => getComputedStyle(el).color);
        await expect(section.locator('.category-header .fw-bold').first()).toHaveCSS('color', color);
        await expect(section.locator('.category-amount-badge').first()).toHaveCSS('color', color);
      }
      await expect(page.locator('.analytics-comparison > div').first()).toHaveCSS('font-size', '15px');
      await expect(page.locator('#metricCurrentMonth')).toHaveCSS('font-size', '23px');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});

test('sort stays visible and readable while breakdown bars and expansion controls follow their sections', async ({ page }) => {
  await launch(page);
  await openRows(page, Array.from({ length: 10 }, (_, i) => [
    { ...row(`Expense ${i}`, -10, `Expense category ${i}`), Tags: `#tag-${i}` },
    row(`Income ${i}`, 20, `Income category ${i}`),
  ]).flat());
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await tab(page, 'Transactions');
    const sort = page.locator('#transactionSort');
    await expect(sort).toBeVisible();
    await expect(sort).toHaveCSS('font-size', '17px');
    await expect(page.locator('label[for="transactionSort"]')).toHaveCSS('font-size', '16px');
    await sort.selectOption('Amount:desc');
    await expect(sort).toHaveValue('Amount:desc');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await tab(page, 'Analytics');
    for (const kind of ['expenses', 'income', 'tags']) {
      const section = page.locator(`.breakdown-${kind}`);
      const titleColor = await section.locator('.card-title').evaluate(el => getComputedStyle(el).color);
      if (kind !== 'tags') await expect(section.locator('.category-progress-bar').first()).toHaveCSS('background-color', titleColor);
      await expect(section.locator('.category-item')).toHaveCount(8);
      const more = section.getByRole('button', { name: /Show More/ });
      await expect(more).toHaveCSS('font-size', '16px');
      await more.click();
      await expect(section.locator('.category-item')).toHaveCount(10);
      const less = section.getByRole('button', { name: /Show Less/ });
      await expect(less).toHaveCSS('font-size', '16px');
      await less.click();
      await expect(section.locator('.category-item')).toHaveCount(8);
    }
  }
});

test('supporting text and tag bars remain readable in light and dark themes', async ({ page }, testInfo) => {
  await launch(page);
  await openRows(page, [{ ...row('Tagged purchase', -10), Tags: 'work' }, row('Missing category', -2, '', '')]);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme });
      await expect(page.locator('html')).toHaveAttribute('data-bs-theme', theme);
      await tab(page, 'Analytics');
      await expect(page.locator('.breakdown-tags .category-progress-bar')).toHaveCount(0);
      await page.locator('#analyticsExclusionsPanel > summary').click();
      await expect(page.locator('#analyticsExclusionsPanel > summary')).toHaveCSS('font-size', '16px');
      await expect(page.locator('#analyticsExclusionSummary')).toHaveCSS('font-size', '14px');
      await page.locator('#analyticsExclusionsPanel > summary').click();
      await tab(page, 'Dataset Health');
      await expect(page.locator('#cleanupRecords h6').first()).toHaveCSS('font-size', '16px');
      await page.getByRole('button', { name: 'Review / Edit transaction 2', exact: true }).click();
      const warning = page.locator('#transactionHealthIssues');
      await expect(warning).toBeVisible();
      await expect(warning).toHaveCSS('font-size', '16px');
      await expect(page.locator('#inlineInput')).toHaveCSS('font-size', '16px');
      await expect(page.locator('label[for="inputDescription"]')).toHaveCSS('font-size', '16px');
      await expect(page.locator('#expenseModal .form-text').first()).toHaveCSS('font-size', '15px');
      const contrast = await warning.evaluate(el => {
        const canvas = document.createElement('canvas');
        const context = canvas.getContext('2d');
        const luminance = color => {
          context.fillStyle = color;
          context.fillRect(0, 0, 1, 1);
          const channels = [...context.getImageData(0, 0, 1, 1).data].slice(0, 3).map(value => {
            const n = value / 255;
            return n <= .04045 ? n / 12.92 : ((n + .055) / 1.055) ** 2.4;
          });
          return channels[0] * .2126 + channels[1] * .7152 + channels[2] * .0722;
        };
        const style = getComputedStyle(el), text = luminance(style.color), background = luminance(style.backgroundColor);
        return (Math.max(text, background) + .05) / (Math.min(text, background) + .05);
      });
      expect(contrast).toBeGreaterThanOrEqual(4.5);
      if (width === 320) await page.screenshot({ path: testInfo.outputPath(`editor-${theme}.png`) });
      expect(await page.locator('#expenseModal').evaluate(el => el.scrollWidth <= innerWidth)).toBe(true);
      await page.keyboard.press('Escape');
      for (const section of ['Overview', 'Transactions', 'Analytics', 'Dataset Health']) {
        await tab(page, section);
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      }
    }
  }
});

test('result count sits above the ledger and period precedes the exclusion panels', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Coffee'), row('Second', -5)]);
  for (const width of [320, 768, 1200, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await tab(page, 'Transactions');
    const search = await page.locator('.ledger-search').boundingBox();
    const count = await page.locator('#transactionResultCount').boundingBox();
    expect(count.y).toBeGreaterThanOrEqual(search.y + search.height);
    expect(count.x).toBe(search.x);
    const table = await page.locator('#transactionsTable').boundingBox();
    expect(table.y - count.y - count.height).toBeLessThanOrEqual(12);
    if (width < 768) {
      const sort = await page.locator('.ledger-sort').boundingBox();
      expect(count.y).toBeGreaterThanOrEqual(sort.y + sort.height);
      expect(sort.x).toBe(search.x);
    }
    await tab(page, 'Analytics');
    await expect(page.locator('#clearAnalyticsFilters')).toHaveCount(0);
    await page.locator('#analyticsTimePeriod').selectOption('current_month');
    await page.locator('#analyticsTimePeriod').selectOption('last_12_months');
    await expect(page.locator('#analyticsTimePeriod')).toHaveValue('last_12_months');
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('cash flow fills its analytics card and the plain period row precedes exclusions', async ({ page }) => {
  await launch(page);
  await openRows(page, Array.from({ length: 5 }, (_, i) => row(`Expense ${i}`, -10, `Category ${i}`)));
  await tab(page, 'Analytics');
  for (const width of [320, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator('#clearAnalyticsFilters')).toHaveCount(0);
    const period = await page.locator('.analytics-toolbar').boundingBox();
    const exclusions = await page.locator('#analyticsExclusionsPanel').boundingBox();
    expect(exclusions.y).toBeGreaterThanOrEqual(period.y + period.height);
    await expect(page.locator('.analytics-toolbar')).toHaveCSS('background-color', 'rgba(0, 0, 0, 0)');
    const label = await page.locator('label[for="analyticsTimePeriod"]').boundingBox();
    const select = await page.locator('#analyticsTimePeriod').boundingBox();
    expect(select.x).toBeGreaterThanOrEqual(label.x + label.width);
    expect(Math.abs(select.y + select.height / 2 - label.y - label.height / 2)).toBeLessThan(2);
    await expect.poll(async () => page.locator('.chart-card-line').evaluate(card => {
      const body = card.querySelector('.card-body');
      const chart = card.querySelector('.shared-chart');
      const style = getComputedStyle(body);
      return Math.abs(chart.getBoundingClientRect().height - body.getBoundingClientRect().height + parseFloat(style.paddingTop) + parseFloat(style.paddingBottom));
    })).toBeLessThan(2);
    await expect(page.locator('#cashFlowLineChart')).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('empty search and filter results explain the request instead of suggesting a new transaction', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Existing purchase', -10)]);
  for (const width of [320, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.locator('#inputSearchTransaction').fill('No matching description');
    await expect(page.locator('#emptyState')).toHaveText('No transactions match your search or filters.');
    await expect(page.locator('#transactionResultCount')).toHaveText('0 transactions');
    await page.locator('#btnClearSearch').click();
    await page.locator('.transaction-filters summary').click();
    await page.locator('#filterType').selectOption('income');
    await expect(page.locator('#emptyState')).toHaveText('No transactions match your search or filters.');
    await page.locator('#filterType').selectOption('');
    await expect(page.locator('#emptyState')).toBeHidden();
    await expect(page.locator('#transactionResultCount')).toHaveText('1 transaction');
    await page.locator('.transaction-filters summary').click();
  }
});

test('monthly comparison aligns amounts independently of its delta and the summary has no in-out divider', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Current', -1214.48), row('Previous', -305.49, 'Bar', 'Coffee', '2026-10-02T12:00:00+02:00')]);
  await tab(page, 'Analytics');
  await page.getByText('Exclude categories', { exact: true }).click();
  await page.getByText('Exclude transactions', { exact: true }).click();
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme });
      await expect(page.locator('html')).toHaveAttribute('data-bs-theme', theme);
      const green = await page.locator('#metricIncome').evaluate(el => getComputedStyle(el).color);
      const red = await page.locator('#metricExpenses').evaluate(el => getComputedStyle(el).color);
      await expect(page.locator('.exclusion-actions .btn-outline-success').first()).toHaveCSS('color', green);
      await expect(page.locator('.exclusion-actions .btn-outline-danger').first()).toHaveCSS('color', red);
      const current = await page.locator('#metricCurrentMonth').boundingBox();
      const previous = await page.locator('#metricPrevMonth').boundingBox();
      const delta = await page.locator('#metricComparisonPercent').boundingBox();
      expect(Math.abs(current.x + current.width - previous.x - previous.width)).toBeLessThan(1);
      expect(delta.y).toBeGreaterThanOrEqual(current.y + current.height);
      for (const side of ['left', 'right', 'top']) await expect(page.locator('.analytics-in-out')).toHaveCSS(`border-${side}-width`, '0px');
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});


test('ledger search sorting and filter rectangles share dimensions and theme styling', async ({ page }) => {
  await launch(page);
  await openRows(page, [row()]);
  for (const width of [320, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme });
      await expect(page.locator('html')).toHaveAttribute('data-bs-theme', theme);
      await expect(page.locator('.transaction-filters')).toHaveCSS('background-color', theme === 'light' ? 'rgb(255, 255, 255)' : 'rgb(11, 12, 11)');
      const search = page.locator('#inputSearchTransaction');
      const background = await search.evaluate(el => getComputedStyle(el).backgroundColor);
      const border = await search.evaluate(el => getComputedStyle(el).borderColor);
      for (const selector of ['#inputSearchTransaction', '#transactionSort', '.transaction-filters']) {
        const control = page.locator(selector);
        await expect(control).toHaveCSS('border-radius', '10px');
        await expect(control).toHaveCSS('background-color', background);
        await expect(control).toHaveCSS('border-color', border);
        expect((await control.boundingBox()).height).toBe(48);
      }
      await page.locator('.transaction-filters summary').click();
      await expect(page.locator('#filterCategory')).toHaveCSS('height', '48px');
      await expect(page.locator('#filterCategory')).toHaveCSS('font-size', '17px');
      await page.locator('.transaction-filters summary').click();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});


test('ticker fills wide screens from launch and keeps constant speed across content and resizing', async ({ page }) => {
  await launch(page);
  await expect(page.locator('.brand-descriptor')).toHaveCount(0);
  for (const loaded of [false, true]) {
    if (loaded) await openRows(page, [row('Purchase', -10), row('Income', 100, 'Income', 'Salary')]);
    for (const width of [320, 1440, 2560]) {
      await page.setViewportSize({ width, height: 900 });
      await expect.poll(async () => page.locator('.ticker-viewport').evaluate(view => {
        const group = view.querySelector('.ticker-group');
        const track = view.querySelector('.ticker-track');
        const distance = group.getBoundingClientRect().width;
        const seconds = parseFloat(getComputedStyle(track).animationDuration);
        return distance >= view.clientWidth && Math.abs(distance / seconds - 40) < .1;
      })).toBe(true);
      const covered = await page.locator('.ticker-viewport').evaluate(view => {
        const track = view.querySelector('.ticker-track');
        const animation = track.getAnimations()[0];
        animation.pause();
        animation.currentTime = parseFloat(getComputedStyle(track).animationDuration) * 1000 * .99;
        const groups = [...view.querySelectorAll('.ticker-group')].map(el => el.getBoundingClientRect());
        const bounds = view.getBoundingClientRect();
        const result = groups[0].left <= bounds.left + .5 && groups[1].right >= bounds.right - .5 && Math.abs(groups[0].right - groups[1].left) < .5;
        animation.currentTime = 0;
        animation.play();
        return result;
      });
      expect(covered).toBe(true);
    }
  }
});

test('monthly divider follows the responsive KPI layout', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Salary', 2000, 'Income', 'Salary'), row('Purchase', -10)]);
  await tab(page, 'Analytics');
  for (const width of [320, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const comparison = page.locator('.analytics-comparison');
    await expect(comparison).toHaveCSS(width >= 992 ? 'border-left-width' : 'border-top-width', '1px');
    await expect(page.locator('.analytics-in-out')).toHaveCSS('border-left-width', '0px');
    for (const entry of await page.locator('.analytics-in-out > div').all()) {
      const label = await entry.locator('.eyebrow').boundingBox();
      const value = await entry.locator('h2').boundingBox();
      expect(value.x).toBeGreaterThanOrEqual(label.x + label.width);
    }
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});

test('ticker starts at a new random phase after reload while retaining its speed', async ({ page }) => {
  // Deterministic phases make this a reload test rather than a probabilistic check.
  await page.addInitScript(() => {
    const generation = Number(sessionStorage.getItem('tickerTestLoad') || 0);
    sessionStorage.setItem('tickerTestLoad', String(generation + 1));
    Math.random = () => generation % 2 === 0 ? .2 : .7;
  });
  const phases = [];
  for (let load = 0; load < 2; load++) {
    await launch(page);
    await expect.poll(async () => page.locator('.ticker-track').evaluate(el => {
      const style = getComputedStyle(el);
      return -parseFloat(style.animationDelay) / parseFloat(style.animationDuration);
    })).toBeCloseTo(load === 0 ? .2 : .7, 4);
    phases.push(await page.locator('.ticker-track').evaluate(el => getComputedStyle(el).animationDelay));
    await page.setViewportSize({ width: load ? 1440 : 2560, height: 900 });
    await expect.poll(async () => page.locator('.ticker-track').evaluate(el => {
      const style = getComputedStyle(el);
      return el.querySelector('.ticker-group').getBoundingClientRect().width / parseFloat(style.animationDuration);
    })).toBeCloseTo(40, 1);
  }
  expect(phases[0]).not.toBe(phases[1]);
});

test('large summary amounts remain whole across narrow layouts and restore normal text size', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Annual earnings', 1234567.89, 'Income', 'Salary'), row('Investment', -234567.89, 'Investments', 'ETFs')]);
  const contained = selector => page.locator(selector).evaluate(parent => {
    const money = parent.querySelector('.money-amount'), number = money.querySelector('.money-number');
    const bounds = parent.getBoundingClientRect(), value = money.getBoundingClientRect();
    return value.right <= bounds.right + 1 && value.left >= bounds.left - 1 && number.scrollWidth <= number.clientWidth + 1;
  });
  for (const width of [320, 390, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    for (const theme of ['light', 'dark']) {
      await page.emulateMedia({ colorScheme: theme });
      await tab(page, 'Overview');
      for (const selector of ['#overviewNet', '#overviewIncome', '#overviewExpenses', '.spotlight-amount']) await expect.poll(() => contained(selector)).toBe(true);
      if (width === 320) {
        expect((await page.locator('.recent-description').first().boundingBox()).width).toBeGreaterThanOrEqual(120);
        await expect(page.locator('.recent-description > strong').first()).toHaveText('Annual earnings');
      }
      await tab(page, 'Analytics');
      await expect.poll(() => contained('#metricDelta')).toBe(true);
      expect(await page.locator('.analytics-in-out').evaluate(parent => {
        const bounds = parent.getBoundingClientRect();
        return [...parent.querySelectorAll('.money-amount')].every(el => el.getBoundingClientRect().right <= bounds.right + 1);
      })).toBe(true);
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
  await page.locator('#btnCloseFile').click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await page.setViewportSize({ width: 320, height: 844 });
  await openRows(page, [row('Small total', 100, 'Income', 'Salary')]);
  await tab(page, 'Overview');
  const base = await page.locator('#overviewNet').evaluate(el => getComputedStyle(el).fontSize);
  await expect(page.locator('#overviewNet .money-amount')).toHaveCSS('font-size', base);
});

test('long classification names leave room for amounts and drilldown controls', async ({ page }) => {
  const category = 'ProfessionalSubscriptionsAndEquipmentForIndependentConsulting';
  await launch(page);
  await openRows(page, [row('Equipment', -1280, category, 'EssentialEquipmentAndMaterials')]);
  await tab(page, 'Analytics');
  for (const width of [320, 390, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const card = page.locator('.breakdown-expenses .card');
    const name = await card.locator('.category-header .fw-bold').boundingBox();
    const amount = await card.locator('.category-amount-badge').boundingBox();
    expect(amount.x - name.x - name.width).toBeGreaterThanOrEqual(10);
    const scope = card.locator('.category-header .btn-filter-tx');
    const bounds = await card.boundingBox(), scopeBounds = await scope.boundingBox();
    expect(scopeBounds.x + scopeBounds.width).toBeLessThanOrEqual(bounds.x + bounds.width);
    await card.getByRole('button', { name: `Toggle ${category} breakdown`, exact: true }).click();
    const sub = card.locator('.subcategory-list.show .subcategory-item');
    expect(await sub.evaluate(el => el.scrollWidth <= el.clientWidth)).toBe(true);
    await card.getByRole('button', { name: `Toggle ${category} breakdown`, exact: true }).click();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
});
