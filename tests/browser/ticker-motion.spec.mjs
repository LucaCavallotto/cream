import { test, expect, launch, openRows, row } from './fixtures.mjs';
import { expectTickerSpeed, expectTickerPaused, expectTickerResumesAt } from './ticker-motion.mjs';

for (const loaded of [false, true]) test(`ticker keeps its position and speed after repeated click keyboard and hover pauses (${loaded ? 'dataset' : 'landing'})`, async ({ page }) => {
  await launch(page);
  await page.emulateMedia({ colorScheme: loaded ? 'dark' : 'light' });
  if (loaded) await openRows(page, [row()]);
  else {
    const items = page.locator('#tickerSummary');
    for (const label of ['QUICK INPUT', 'DATASET HEALTH', 'DEMO']) {
      await expect(items).toContainText(label);
    }
  }
  await page.mouse.move(0, 300);
  await expectTickerSpeed(page);
  const ticker = page.locator('.ticker-viewport');
  const strip = page.locator('.money-ticker');
  await expect.poll(() => ticker.boundingBox()).toEqual(await strip.boundingBox());
  const corner = { x: 1, y: 1 };
  for (let cycle = 0; cycle < 3; cycle++) {
    await strip.click({ position: corner });
    await page.mouse.move(0, 300);
    const paused = await expectTickerPaused(page);
    await strip.click({ position: corner });
    await page.mouse.move(0, 300);
    await expectTickerResumesAt(page, paused);
  }
  await ticker.focus();
  await page.keyboard.press('Enter');
  let paused = await expectTickerPaused(page);
  await page.keyboard.press('Space');
  await expectTickerResumesAt(page, paused);
  await strip.hover({ position: corner });
  paused = await expectTickerPaused(page);
  await page.mouse.move(0, 300);
  await expectTickerResumesAt(page, paused);
});
