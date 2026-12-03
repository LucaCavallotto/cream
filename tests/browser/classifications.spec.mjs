import { test, expect, launch, openRows, row, tab, saveModal } from './fixtures.mjs';

test('custom catalog, unclassified editing and duplicate prevention work together', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Crafts', -20, 'Hobbies', 'Painting'), row('Unclassified', -2, 'Uncategorized', '')]);
  await tab(page, 'Dataset Health');
  await page.locator('.health-explainer summary').click();
  await expect(page.locator('#customClassifications')).toContainText('Hobbies → Painting');
  await expect(page.locator('#cleanupDirty')).toHaveText('1');
  await page.getByRole('button', { name: 'Review / Edit transaction 2', exact: true }).click();
  expect(await page.locator('#inputSubcategory optgroup').count()).toBeGreaterThan(10);
  await page.locator('#inputSubcategory').selectOption(JSON.stringify(['Income', 'Sales']));
  await expect(page.locator('#inputCategory')).toHaveValue('Income');
  await page.getByRole('button', { name: 'Add category', exact: true }).click();
  await page.locator('#newClassification').fill(' hobbies ');
  await page.locator('.classification-create').getByRole('button', { name: 'Add', exact: true }).click();
  await expect(page.locator('.classification-create [role=alert]')).toContainText('already exists');
  await page.locator('#newClassification').fill('Projects');
  await page.locator('.classification-create').getByRole('button', { name: 'Add', exact: true }).click();
  await page.getByRole('button', { name: 'Add subcategory', exact: true }).click();
  await page.locator('#newClassification').fill('Hardware');
  await page.locator('.classification-create').getByRole('button', { name: 'Add', exact: true }).click();
  await saveModal(page);
  await expect(page.locator('#cleanupDirty')).toHaveText('0');
  await expect(page.locator('#customClassifications')).toContainText('Projects → Hardware');
});

test('possible duplicate names remain unchanged and their review suggestion follows into the editor', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('Spelling review', -1, 'bar', 'Coffee')]);
  await tab(page, 'Dataset Health');
  await expect(page.locator('#cleanupRecords')).toContainText('Possible duplicate of “Bar”');
  await page.getByRole('button', { name: 'Review / Edit transaction 1', exact: true }).click();
  await expect(page.locator('#transactionHealthIssues')).toContainText('Possible duplicate of “Bar”');
  await expect(page.locator('#inputCategory')).toHaveValue('bar');
  await page.getByRole('button', { name: 'Cancel', exact: true }).click();
  await expect(page.locator('#btnSaveChanges')).toBeDisabled();
});

test('custom classifications can be inspected and corrected together without counting as issues', async ({ page }) => {
  await launch(page);
  await openRows(page, [row('First', -1, 'Local', 'Lunch'), row('Second', -2, 'Local', 'Lunch'), row('Coffee')]);
  await page.getByRole('tab', { name: 'Dataset Health', exact: true }).click();
  await expect(page.locator('#cleanupIssueCount')).toHaveText('0');
  await expect(page.locator('.health-summary-review')).toHaveText('0 issues in 0 transactions');
  await expect(page.locator('#cleanupCustom')).toHaveText('2');
  for (const width of [320, 768, 1280]) {
    await page.setViewportSize({ width, height: 900 });
    const sizes = await page.locator('.health-summary > div').evaluateAll(cells => cells.map(cell => {
      const bounds = cell.getBoundingClientRect();
      const label = cell.querySelector('h6').getBoundingClientRect();
      const count = cell.querySelector('.h3').getBoundingClientRect();
      return {
        x: bounds.x,
        y: bounds.y,
        width: bounds.width,
        height: bounds.height,
        labelTop: label.top - bounds.top,
        countGap: bounds.bottom - count.bottom - parseFloat(getComputedStyle(cell).borderBottomWidth),
        labelLeft: label.left,
        countLeft: count.left,
      };
    }));
    expect(sizes).toHaveLength(4);
    for (const size of sizes) {
      expect(size.width).toBeCloseTo(sizes[0].width, 0);
      expect(size.height).toBeCloseTo(sizes[0].height, 0);
      expect(size.labelTop).toBeCloseTo(sizes[0].labelTop, 0);
      expect(size.countGap).toBeCloseTo(sizes[0].countGap, 0);
      expect(size.countLeft).toBeCloseTo(size.labelLeft, 0);
    }
    if (width < 768) {
      const [first, second, third, fourth] = sizes;
      expect(second.y).toBe(first.y);
      expect(fourth.y).toBe(third.y);
      expect(third.x).toBe(first.x);
      expect(fourth.x).toBe(second.x);
      expect(third.y).toBeCloseTo(first.y + first.height, 0);
    } else {
      for (const size of sizes) expect(size.y).toBe(sizes[0].y);
    }
    const fontSize = await page.locator('#cleanupTotal').evaluate(el => getComputedStyle(el).fontSize);
    await expect(page.locator('#cleanupCustom button')).toHaveCSS('font-size', fontSize);
  }
  await page.getByRole('button', { name: 'Show transactions with custom classifications' }).click();
  await page.getByRole('button', { name: 'Select transactions', exact: true }).click();
  await page.getByRole('button', { name: 'Select all matching' }).click();
  await page.getByLabel('Replacement classification').selectOption(JSON.stringify(['Food & Dining', 'Restaurant']));
  await page.getByRole('button', { name: 'Apply correction' }).click();
  await page.locator('.app-dialog').getByText('Confirm', { exact: true }).click();
  await expect(page.locator('#cleanupCustom')).toHaveText('0');
  await expect(page.locator('#cleanupTotal')).toHaveText('3');
  await expect(page.locator('#cleanupIssueCount')).toHaveText('0');
});
