import { test, expect, launch, openRows, row, addModal, saveModal, tab, unlockFile } from './fixtures.mjs';

test.describe('blocked CSV download', () => {
  test.use({ acceptDownloads: false });
  test('keeps unsaved edits and close confirmation after a rejected download', async ({ page }) => {
    await launch(page); await openRows(page, [row()]);
    await addModal(page); await page.locator('#inlineInput').fill('2026-11-21, -5, Pending'); await saveModal(page);
    const pending = page.waitForEvent('download'); await page.locator('#btnSaveChanges').click();
    expect(await (await pending).failure()).toBeTruthy();
    const confirmation = page.getByRole('dialog', { name: 'Confirm CSV download' });
    await expect(confirmation).toBeVisible();
    await expect(page.locator('#unsavedWarning')).toBeVisible();
    await confirmation.getByRole('button', { name: 'Keep unsaved', exact: true }).click();
    await page.locator('#btnCloseFile').click();
    await page.locator('.app-dialog').getByText('Cancel').click();
    await expect(page.locator('#appView')).toBeVisible();
    await expect(page.locator('#transactionsTbody')).toContainText('Pending');
  });
});

test('native save shows a custom notice and keeps edits made while writing', async ({ page }) => {
  await launch(page);
  await page.evaluate(() => {
    window.showSaveFilePicker = () => {};
    window.showOpenFilePicker = async () => [{
      name: 'native.csv',
      getFile: async () => new File(['DateTime,Amount,Description,Category,Subcategory,Tags,Notes\n2026-11-02T12:00:00+01:00,-1,Native,Bar,Coffee,,'], 'native.csv'),
      createWritable: async () => ({
        write: async () => new Promise(resolve => { window.finishWrite = resolve; }),
        close: async () => {},
      }),
    }];
  });
  await page.getByRole('button', { name: 'Browse Files', exact: true }).click();
  await expect(page.locator('#currentFileName')).toHaveText('native.csv');
  await unlockFile(page);
  await tab(page, 'Transactions');
  await addModal(page); await page.locator('#inlineInput').fill('2026-11-21, -5, Saved edit'); await saveModal(page);
  await page.locator('#btnSaveChanges').click();
  await page.waitForFunction(() => typeof window.finishWrite === 'function');
  await addModal(page); await page.locator('#inlineInput').fill('2026-11-21, -2, Later edit'); await saveModal(page);
  await page.evaluate(() => window.finishWrite());
  const notice = page.getByRole('dialog', { name: 'Changes saved' });
  await expect(notice).toBeVisible();
  await notice.getByRole('button', { name: 'OK' }).click();
  await expect(page.locator('#unsavedWarning')).toBeVisible();
  await page.locator('#btnUndoChanges').click();
  await page.locator('.app-dialog').getByText('Confirm', { exact: true }).click();
  await expect(page.locator('#transactionsTbody')).toContainText('Saved edit');
  await expect(page.locator('#transactionsTbody')).not.toContainText('Later edit');
});
