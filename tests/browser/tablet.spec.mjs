import Papa from 'papaparse';
import {
  test, expect, launch, openRawCSV, row, headers, tab, addModal, saveModal, downloadRows, expectHeaderGaps,
} from './fixtures.mjs';

const records = [
  row('Earnings', 1234567.89, 'Income', 'Salary'),
  row('Investment', -234567.89, 'Investments', 'ETFs'),
  row('Review this purchase', -4, '', ''),
];
const csv = () => Papa.unparse({ fields: headers, data: records.map(record => headers.map(field => record[field])) });
const filename = 'A deliberately long personal finance filename for portrait and landscape review.csv';
const protectedDevice = info => info.project.name === 'tablet-ipad';

test('category breakdown stays out of tablet navigation in both orientations', async ({ page }) => {
  await launch(page);
  await openRawCSV(page, csv(), filename, { editable: false });
  await tab(page, 'Analytics');
  const { width, height } = page.viewportSize();
  for (const viewport of [{ width, height }, { width: height, height: width }]) {
    await page.setViewportSize(viewport);
    await expect(page.getByRole('tab')).toHaveCount(4);
    await expect(page.getByRole('tab', { name: 'Pro Analytics' })).toHaveCount(0);
    await expect(page.getByRole('link', { name: 'Category breakdown' })).toHaveCount(0);
    await expect(page.getByRole('tab', { name: 'Analytics', exact: true })).toHaveAttribute('aria-selected', 'true');
  }
});

test('tablet sections preserve layout and navigation in both orientations and themes', async ({ page }, info) => {
  await launch(page);
  if (protectedDevice(info)) await expect(page.locator('#btnCreateNewFile')).toBeHidden();
  else await expect(page.locator('#btnCreateNewFile')).toBeVisible();
  await openRawCSV(page, csv(), filename, { editable: false });
  const portrait = page.viewportSize();
  const orientations = [portrait, { width: portrait.height, height: portrait.width }];
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const viewport of orientations) {
      await page.setViewportSize(viewport);
      for (const [name, id] of [['Overview', 'overview'], ['Transactions', 'list'], ['Analytics', 'analytics'], ['Dataset Health', 'cleanup']]) {
        await page.getByRole('tab', { name, exact: true }).tap();
        await expect(page.locator(`#${id}-tab-pane`)).toHaveCSS('opacity', '1');
        expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), `${name}: ${colorScheme}, ${viewport.width}`).toBe(true);
        await expect(page.locator('#btnSaveChanges')).toBeHidden();
        if (protectedDevice(info)) await expect(page.locator('#btnToggleViewOnly')).toBeHidden();
        const nav = page.locator('.workspace-sidebar');
        const box = await nav.boundingBox();
        expect(box.x).toBeGreaterThanOrEqual(0);
        expect(box.x + box.width).toBeLessThanOrEqual(viewport.width);
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        if (box.height < 100) {
          const content = await page.locator(`#${id}-tab-pane`).boundingBox();
          expect(content.y + content.height).toBeLessThanOrEqual(box.y - 24);
        }
      }
      await tab(page, 'Overview');
      await expect(page.locator('#currentFileName')).toHaveText(filename);
      const header = page.locator('.cream-header');
      expect(await header.evaluate(el => el.scrollWidth <= innerWidth)).toBe(true);
      const context = viewport.width < 768 ? ['#currentFileName'] : ['.file-context > i', '#currentFileName', '.file-status'];
      await expectHeaderGaps(page, [
        ...context,
        protectedDevice(info) ? '#textViewOnly' : '#btnToggleViewOnly', '#btnRefreshPage', '#btnCloseFile',
      ]);
      expect((await page.locator('#btnCloseFile').boundingBox()).height).toBeGreaterThanOrEqual(44);
      if (protectedDevice(info)) expect((await page.locator('#textViewOnly').boundingBox()).height).toBeGreaterThanOrEqual(44);
      const controls = ['.cream-wordmark', '#currentFileName', '#btnCloseFile'];
      const bounds = await Promise.all(controls.map(selector => page.locator(selector).boundingBox()));
      for (let i = 1; i < bounds.length; i++) {
        const a = bounds[i - 1], b = bounds[i];
        const sameRow = a.y < b.y + b.height && b.y < a.y + a.height;
        if (sameRow) expect(a.x + a.width).toBeLessThanOrEqual(b.x);
      }
      await page.screenshot({ path: info.outputPath(`overview-${viewport.width}-${colorScheme}.png`) });
    }
  }
});

test('tablet exclusion controls and read-only details remain usable without changing the file', async ({ page }, info) => {
  await launch(page);
  await openRawCSV(page, csv(), filename, { editable: false });
  await tab(page, 'Analytics');
  await page.locator('#analyticsTimePeriod').selectOption('overall');
  await page.getByText('Exclude categories', { exact: true }).tap();
  await page.locator('#analyticsExcludeCategory').selectOption(JSON.stringify('Investments'));
  await page.locator('#analyticsAddExclusion').tap();
  await expect(page.locator('#metricExpenses')).toHaveText('€4.00');
  await page.getByText('Exclude transactions', { exact: true }).tap();
  await page.locator('#analyticsExclusionSearch').fill('Review this purchase');
  await page.getByRole('checkbox', { name: /Exclude transaction: Review this purchase/ }).check();
  await expect(page.locator('#metricExpenses')).toHaveText('€0.00');
  await tab(page, 'Transactions');
  await tab(page, 'Analytics');
  await expect(page.locator('#analyticsTimePeriod')).toHaveValue('overall');
  await expect(page.locator('#analyticsExclusionCount')).toContainText('1 individual selection');
  await page.locator('#analyticsIncludeAllTransactions').tap();
  await page.locator('#analyticsIncludeAll').tap();
  await expect(page.locator('#metricExpenses')).toHaveText('€234,571.89');
  await tab(page, 'Dataset Health');
  await page.getByRole('button', { name: 'View transaction 3', exact: true }).tap();
  await expect(page.locator('#inputDescription')).toBeDisabled();
  await expect(page.locator('#inlineInput')).toHaveCount(0);
  await page.getByRole('button', { name: 'Cancel', exact: true }).tap();
  await expect(page.locator('#unsavedWarning')).toBeHidden();
});

test('tablet editing follows device protection and keeps exported changes available', async ({ page }, info) => {
  await launch(page);
  await openRawCSV(page, csv(), filename, { editable: false });
  if (protectedDevice(info)) {
    await expect(page.locator('#btnToggleViewOnly')).toBeHidden();
    await page.locator('#textViewOnly').tap();
    await expect(page.getByRole('dialog', { name: 'Read-only mode' })).toContainText('iPad stay read only');
    await page.getByRole('button', { name: 'Got it', exact: true }).tap();
    await expect(page.locator('#btnAddExpense')).toBeHidden();
  } else {
    await page.locator('#btnToggleViewOnly').tap();
    const portrait = page.viewportSize();
    await expectHeaderGaps(page, ['#btnRefreshPage', '#btnToggleViewOnly', '#btnUndoChanges', '#btnSaveChanges', '#btnAddExpense']);
    await expectHeaderGaps(page, ['#currentFileName', '#btnCloseFile']);
    await page.setViewportSize({ width: portrait.height, height: portrait.width });
    await expectHeaderGaps(page, [
      '.file-context > i', '#currentFileName', '.file-status', '#btnUndoChanges',
      '#btnSaveChanges', '#btnAddExpense', '#btnToggleViewOnly', '#btnRefreshPage', '#btnCloseFile',
    ]);
    await page.setViewportSize(portrait);
    await addModal(page);
    await page.locator('#inlineInput').fill('2026-11-18T12:00:00+01:00, -3, Tablet coffee, Bar, Coffee');
    await saveModal(page);
    const saved = await downloadRows(page);
    expect(saved.rows).toHaveLength(4);
    expect(saved.rows.some(record => record.Description === 'Tablet coffee')).toBe(true);
    await expect(page.locator('#unsavedWarning')).toBeHidden();
    await page.locator('#btnToggleViewOnly').tap();
    await expect(page.locator('#btnAddExpense')).toBeHidden();
  }
});

test('tablet landing follows device protection rather than viewport width', async ({ page }, info) => {
  const { checkProtectedLanding } = await import('./protected-landing.mjs');
  await checkProtectedLanding(page, info, protectedDevice(info));
});

test('ticker stays visible while tablet navigation follows the sticky header', async ({ page }) => {
  const { checkTickerScroll } = await import('./ticker-scroll.mjs');
  await checkTickerScroll(page);
});

test('transaction sort indicators use monochrome SVGs for all three states', async ({ page }) => {
  await launch(page);
  await openRawCSV(page, csv(), filename, { editable: false });
  await tab(page, 'Transactions');
  await page.setViewportSize({ width: 1100, height: 810 });
  const date = page.locator('#transactionsTable th[data-sort="Date"]');
  const icons = page.locator('#transactionsTable .sort-indicator');
  await expect(icons).toHaveCount(3);

  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await expect(page.locator('html')).toHaveAttribute('data-bs-theme', colorScheme);
    await expect(date).toHaveAttribute('aria-sort', 'descending');
    for (const icon of await icons.all()) {
      await expect(icon).toBeVisible();
      await expect(icon).toHaveAttribute('stroke', 'currentColor');
      await expect(icon).toHaveAttribute('aria-hidden', 'true');
      expect(await icon.evaluate(el => getComputedStyle(el).stroke === getComputedStyle(el).color)).toBe(true);
    }
    const descending = await date.locator('svg path').getAttribute('d');
    const unsorted = await page.locator('#transactionsTable th[data-sort="Amount"] svg path').getAttribute('d');
    await date.getByRole('button', { name: 'Sort by date' }).tap();
    await expect(date).toHaveAttribute('aria-sort', 'ascending');
    const ascending = await date.locator('svg path').getAttribute('d');
    expect(new Set([ascending, descending, unsorted]).size).toBe(3);
    await expect(date.getByRole('button')).toHaveText('Date');
    await date.getByRole('button', { name: 'Sort by date' }).tap();
  }
});
