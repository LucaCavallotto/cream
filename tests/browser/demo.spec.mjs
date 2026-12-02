import { test, expect, launch, openRawCSV, tab, saveModal } from './fixtures.mjs';

test('editable demo transactions update the workspace and are discarded on close or reload', async ({ page }) => {
  await launch(page);
  const openDemo = () => page.getByRole('button', { name: /Take a look around/ }).click();
  const addTemporary = async () => {
    await page.getByRole('button', { name: 'Try adding a transaction' }).click();
    await page.locator('#inlineInput').fill('2025-10-12T12:00:00+02:00, -12, Demo only purchase, Bar, Coffee');
    await saveModal(page);
  };

  let downloads = 0;
  page.on('download', () => { downloads += 1; });
  const storage = await page.evaluate(() => JSON.stringify(localStorage));
  await openDemo();
  await expect(page.locator('#demoNotice')).toContainText('changes are temporary');
  await expect(page.locator('.file-status')).toHaveText('Demo session');
  await expect(page.locator('#textViewOnly')).toBeHidden();
  await expect(page.locator('#btnToggleViewOnly')).toBeHidden();
  await expect(page.locator('#btnSaveChanges')).toBeHidden();
  await addTemporary();
  await expect(page.locator('#overviewNet')).toHaveText('+€11,931.93');
  await expect(page.locator('#tickerSummary')).toContainText('134 transactions');
  await expect(page.locator('#cleanupTotal')).toHaveText('137');
  await expect(page.locator('#unsavedWarning')).toBeHidden();
  await expect(page.locator('#btnSaveChanges')).toBeHidden();

  await tab(page, 'Analytics');
  await page.locator('#analyticsTimePeriod').selectOption('overall');
  await expect(page.locator('#metricDelta')).toHaveText('+€11,931.93');
  const chart = page.locator('#cashFlowLineChart');
  await expect(chart).toHaveAttribute('aria-label', /Oct 2025/);

  await tab(page, 'Transactions');
  const transaction = page.locator('#transactionsTbody tr[data-id]').filter({ hasText: 'Demo only purchase' });
  await transaction.locator('.btn-edit').click();
  await page.locator('#inputAmount').fill('25');
  await saveModal(page);
  await expect(page.locator('#overviewNet')).toHaveText('+€11,968.93');
  await tab(page, 'Analytics');
  await expect(page.locator('#metricDelta')).toHaveText('+€11,968.93');

  await tab(page, 'Transactions');
  await transaction.locator('.btn-edit').click();
  await page.locator('#btnDeleteTransactionModal').click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(transaction).toHaveCount(0);
  await expect(page.locator('#overviewNet')).toHaveText('+€11,943.93');
  await expect(page.locator('#tickerSummary')).toContainText('133 transactions');
  await expect(page.locator('#cleanupTotal')).toHaveText('136');
  await tab(page, 'Analytics');
  await expect(chart).not.toHaveAttribute('aria-label', /Oct 2025/);

  await addTemporary();
  await page.getByRole('button', { name: 'Close File', exact: true }).click();
  await expect(page.getByRole('dialog')).toContainText('discard temporary changes');
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.locator('#landingView')).toBeVisible();
  await openDemo();
  await expect(page.locator('#overviewNet')).toHaveText('+€11,943.93');

  await addTemporary();
  const beforeUnload = await page.evaluate(() => {
    const event = new Event('beforeunload', { cancelable: true });
    window.dispatchEvent(event);
    return event.defaultPrevented;
  });
  expect(beforeUnload).toBe(true);
  await page.getByRole('button', { name: 'Refresh page', exact: true }).click();
  await page.getByRole('dialog', { name: 'Refresh page' }).getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page.locator('#landingView')).toBeVisible();
  await openDemo();
  await expect(page.locator('#overviewNet')).toHaveText('+€11,943.93');
  expect(await page.evaluate(() => JSON.stringify(localStorage))).toBe(storage);
  expect(downloads).toBe(0);
});

test('a personal file named demo.csv can still be edited and saved', async ({ page }) => {
  await launch(page);
  await openRawCSV(page, 'DateTime,Amount,Description,Category,Subcategory,Tags,Notes\n2026-11-02,-1,Personal,Bar,Coffee,,', 'demo.csv');
  await expect(page.locator('#demoNotice')).toHaveCount(0);
  await tab(page, 'Transactions');
  await page.locator('#transactionsTbody .btn-edit').click();
  await page.locator('#inputDescription').fill('Kept test');
  await saveModal(page);
  await expect(page.locator('#btnSaveChanges')).toBeEnabled();
});
