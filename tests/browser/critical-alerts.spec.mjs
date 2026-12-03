import { test, expect, launch, openRows, row, addModal, saveModal } from './fixtures.mjs';
import { readFile } from 'node:fs/promises';

async function refreshPrompt(page) {
  const pending = page.waitForEvent('dialog');
  await page.evaluate(() => { setTimeout(() => location.reload(), 0); });
  const dialog = await pending;
  expect(dialog.type()).toBe('beforeunload');
  return dialog;
}

test('cancelling the app close and browser refresh protects pending file edits', async ({ page }) => {
  await launch(page); await openRows(page, [row('Original')]);
  await addModal(page); await page.locator('#inlineInput').fill('2026-11-21, -5, Pending'); await saveModal(page);
  await page.locator('#btnCloseFile').click();
  await expect(page.locator('.app-dialog')).toContainText('unsaved changes');
  await page.locator('.app-dialog').getByText('Cancel').click();
  await expect(page.locator('#transactionsTbody')).toContainText('Pending');
  await (await refreshPrompt(page)).dismiss();
  await expect(page.locator('#transactionsTbody')).toContainText('Pending');
  await expect(page.locator('#unsavedWarning')).toBeVisible();
  await page.getByRole('tab', { name: 'Transactions', exact: true }).click();
  const accepting = page.waitForEvent('dialog');
  const reload = page.reload();
  await (await accepting).accept();
  await reload;
  await expect(page.locator('#landingView')).toBeVisible();
  await expect(page.locator('#currentFileName')).toHaveCount(0);
});

test('closing offers to save and waits until the updated download is confirmed', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Original')]);
  await addModal(page);
  await page.locator('#inlineInput').fill('2026-11-21, -5, Saved before close');
  await saveModal(page);
  const close = page.getByRole('button', { name: 'Close File', exact: true });
  const choice = page.getByRole('dialog', { name: 'Close file', exact: true });
  const download = page.getByRole('dialog', { name: 'Confirm CSV download' });
  await close.click();
  await expect(choice.getByRole('button', { name: 'Discard changes' })).toBeVisible();
  let pending = page.waitForEvent('download');
  await choice.getByRole('button', { name: 'Save changes', exact: true }).click();
  await (await pending).path();
  await download.getByRole('button', { name: 'Keep unsaved' }).click();
  await expect(page.locator('#unsavedWarning')).toBeVisible();
  await close.click();
  pending = page.waitForEvent('download');
  await choice.getByRole('button', { name: 'Save changes', exact: true }).click();
  expect(await readFile(await (await pending).path(), 'utf8')).toContain('Saved before close');
  await download.getByRole('button', { name: 'Confirm saved' }).click();
  await expect(page.locator('#landingView')).toBeVisible();
});

test('in-app refresh confirms a clean session and can discard edits without a second prompt', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Original')]);
  const browserDialogs = [];
  page.on('dialog', async dialog => {
    browserDialogs.push(dialog.type());
    await dialog.dismiss();
  });
  await page.locator('#btnRefreshPage').click();
  const refresh = page.getByRole('dialog', { name: 'Refresh page', exact: true });
  await expect(refresh).toContainText('Refresh this page?');
  await refresh.getByRole('button', { name: 'Cancel' }).click();
  await addModal(page);
  await page.locator('#inlineInput').fill('2026-11-21, -5, Discard on refresh');
  await saveModal(page);
  await page.locator('#btnRefreshPage').click();
  await expect(refresh.getByRole('button', { name: 'Save changes', exact: true })).toBeVisible();
  await refresh.getByRole('button', { name: 'Discard changes' }).click();
  await expect(page.locator('#landingView')).toBeVisible();
  expect(browserDialogs).toEqual([]);
});

test('the landing allows browser reload and refresh shortcuts without a confirmation', async ({ page }) => {
  await launch(page);
  const shortcutIsFree = key => page.evaluate(value => window.dispatchEvent(new KeyboardEvent('keydown', {
    key: value, ctrlKey: value === 'r', cancelable: true,
  })), key);
  expect(await shortcutIsFree('F5')).toBe(true);
  expect(await shortcutIsFree('r')).toBe(true);
  await expect(page.getByRole('dialog')).toHaveCount(0);
  await page.getByRole('button', { name: /Take a look around/ }).click();
  await expect(page.locator('#currentFileName')).toHaveText('demo.csv');
  await page.getByRole('button', { name: 'Close File', exact: true }).click();
  await page.getByRole('button', { name: 'Confirm', exact: true }).click();
  await expect(page.locator('#landingView')).toBeVisible();
  expect(await shortcutIsFree('F5')).toBe(true);
  const dialogs = [];
  page.on('dialog', async dialog => {
    dialogs.push(dialog.type());
    await dialog.dismiss();
  });
  await page.reload();
  await expect(page.locator('#landingView')).toBeVisible();
  expect(dialogs).toEqual([]);
});

test('the refresh shortcut keeps an invalid transaction draft open', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Original')]);
  await addModal(page);
  const input = page.locator('#inlineInput');
  const refresh = page.getByRole('dialog', { name: 'Refresh page', exact: true });
  const save = refresh.getByRole('button', { name: 'Save changes', exact: true });
  await input.fill('invalid');
  await page.keyboard.press('F5');
  await save.click();
  await expect(input).toHaveValue('invalid');
  await expect(refresh).toBeHidden();
});

test('the refresh shortcut saves a valid transaction draft before reloading', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Original')]);
  await addModal(page);
  await page.locator('#inlineInput').fill('2026-11-21, -5, Draft saved before refresh');
  await page.keyboard.press('F5');
  const refresh = page.getByRole('dialog', { name: 'Refresh page', exact: true });
  const pending = page.waitForEvent('download');
  await refresh.getByRole('button', { name: 'Save changes', exact: true }).click();
  expect(await readFile(await (await pending).path(), 'utf8')).toContain('Draft saved before refresh');
  await page.getByRole('dialog', { name: 'Confirm CSV download' }).getByRole('button', { name: 'Confirm saved' }).click();
  await expect(page.locator('#landingView')).toBeVisible();
});

test('browser refresh preserves the editor draft when cancelled', async ({ page }) => {
  await launch(page); await openRows(page, [row('Original')]);
  await addModal(page);
  await page.locator('#inputDescription').fill('Draft not yet added');
  await (await refreshPrompt(page)).dismiss();
  await expect(page.locator('#inputDescription')).toHaveValue('Draft not yet added');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.locator('#unsavedWarning')).toBeHidden();
});

test('browser refresh asks for confirmation with a clean file', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Original')]);
  await expect(page.locator('#unsavedWarning')).toBeHidden();
  await (await refreshPrompt(page)).dismiss();
  await expect(page.locator('#currentFileName')).toHaveText('test.csv');
});

test('confirming the in-app refresh reloads a clean file without a native dialog', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Original')]);
  const nativeDialogs = [];
  page.on('dialog', async dialog => {
    nativeDialogs.push(dialog.type());
    await dialog.dismiss();
  });
  await page.getByRole('button', { name: 'Refresh page', exact: true }).click();
  const refresh = page.getByRole('dialog', { name: 'Refresh page', exact: true });
  await refresh.getByRole('button', { name: 'Refresh', exact: true }).click();
  await expect(page.locator('#landingView')).toBeVisible();
  expect(nativeDialogs).toEqual([]);
});
