import { test, expect, launch, openRows, row, tab } from './fixtures.mjs';

test('analytics KPI pairs share rows beside a centered balance and stack on narrow screens', async ({ page }) => {
  await launch(page);
  await openRows(page, [
    { ...row('Salary', 2500, 'Income', 'Salary'), Tags: '#salary' },
    { ...row('Current expense', -200), Tags: '#coffee' },
    row('Previous expense', -100, 'Travel', 'A long accommodation name', '2026-10-01'),
  ]);
  for (const section of ['Overview', 'Analytics']) {
    await tab(page, section);
    const panel = page.getByRole('region', { name: 'Period highlights' });
    for (const [heading, size] of [
      ['Top spending category', '21px'], ['Top income category', '21px'],
      ['Top spending tag', '19px'], ['Top income tag', '19px'],
    ]) {
      const title = panel.getByRole('heading', { name: heading, exact: true });
      await expect(title).toHaveCSS('font-weight', '700');
      await expect(title).toHaveCSS('font-size', size);
    }
    for (const name of ['Bar → Coffee', 'Income → Salary', '#coffee', '#salary']) {
      await expect(panel.getByText(name, { exact: true })).toHaveCSS('font-weight', '400');
    }
  }
  const box = selector => page.locator(selector).boundingBox();
  const center = rect => rect.y + rect.height / 2;
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    for (const width of [320, 390, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      const headingSizes = await page.locator('.analytics-net > .eyebrow, .analytics-comparison > .eyebrow')
        .evaluateAll(titles => titles.map(title => parseFloat(getComputedStyle(title).fontSize)));
      expect(headingSizes[0]).toBe(headingSizes[1]);
      expect(headingSizes[0]).toBeGreaterThanOrEqual(19);
      const balance = await box('#metricDelta');
      const flows = await box('.analytics-in-out');
      const comparison = await box('.analytics-comparison');
      if (width >= 992) {
        const netHeading = await box('.analytics-net > .eyebrow');
        const comparisonHeading = await box('.analytics-comparison > .eyebrow');
        expect(Math.abs(netHeading.y - comparisonHeading.y)).toBeLessThan(1);
        expect(Math.abs(center(balance) - center(flows))).toBeLessThan(1);
        for (const [flow, month] of [['Income', 'CurrentMonth'], ['Expenses', 'PrevMonth']]) {
          const flowAmount = page.locator(`#metric${flow}`);
          const monthAmount = page.locator(`#metric${month}`);
          const flowLabel = await flowAmount.locator('xpath=preceding-sibling::span').boundingBox();
          const monthLabel = await monthAmount.locator('xpath=../../span').boundingBox();
          expect(Math.abs(flowLabel.y - monthLabel.y)).toBeLessThan(1);
          expect(Math.abs((await flowAmount.boundingBox()).y - (await monthAmount.boundingBox()).y)).toBeLessThan(1);
        }
      } else {
        expect(flows.y).toBeGreaterThanOrEqual(balance.y + balance.height);
        expect(comparison.y).toBeGreaterThanOrEqual(flows.y + flows.height);
      }
      const current = await box('#metricCurrentMonth .money-amount');
      const prior = await box('#metricPrevMonth .money-amount');
      expect(Math.abs(current.x + current.width - prior.x - prior.width)).toBeLessThan(1);
      const summary = await box('.analytics-summary');
      const highlights = await box('#analytics-tab-pane .period-highlights');
      const highlightsHeading = await box('#highlightsHeading');
      expect(summary.x).toBe(highlights.x);
      expect(summary.width).toBe(highlights.width);
      expect((await box('.analytics-net > .eyebrow')).x).toBe(highlightsHeading.x);
      const spending = await box('#analytics-tab-pane .highlight-spending');
      const income = await box('#analytics-tab-pane .highlight-income');
      if (width >= 768) {
        expect(Math.abs(spending.width - income.width)).toBeLessThan(1);
        const spendingTag = await box('#analytics-tab-pane .highlight-spending h4');
        const incomeTag = await box('#analytics-tab-pane .highlight-income h4');
        expect(spendingTag.y).toBe(incomeTag.y);
      } else {
        expect(income.y).toBeGreaterThan(spending.y + spending.height);
      }
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    }
  }
});
