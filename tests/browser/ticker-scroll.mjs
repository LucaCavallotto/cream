import { expect, launch, openRows, row, tab } from './fixtures.mjs';

export async function checkTickerScroll(page) {
  await launch(page);
  const viewport = page.viewportSize();
  await page.setViewportSize({ ...viewport, height: 360 });
  const ticker = page.locator('.money-ticker');
  await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
  expect((await ticker.boundingBox()).y).toBe(0);
  await page.setViewportSize(viewport);
  await openRows(page, Array.from({ length: 30 }, (_, index) => row(`Scroll sample ${index}`, -index - 1)));
  for (const colorScheme of ['light', 'dark']) {
    await page.emulateMedia({ colorScheme, reducedMotion: 'reduce' });
    await page.evaluate(() => window.scrollTo(0, 0));
    const chrome = page.locator('.app-chrome');
    const header = page.locator('.cream-header');
    const top = await header.boundingBox();
    await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(0);
    expect((await ticker.boundingBox()).y).toBeCloseTo(top.y + top.height, 0);
    await expect(ticker).toBeInViewport();
    await expect.poll(async () => {
      const bounds = await chrome.boundingBox();
      const navigation = await page.locator('.workspace-sidebar').boundingBox();
      if (viewport.width >= 768) return Math.abs(navigation.y - bounds.height);
      return Math.abs(navigation.y + navigation.height - page.viewportSize().height);
    }).toBeLessThan(1);
    expect((await chrome.boundingBox()).y).toBe(0);
    await expect(page.locator('#btnCloseFile')).toBeInViewport();
    await tab(page, 'Overview');
    await expect(ticker).toBeInViewport();
    await tab(page, 'Transactions');
    await expect(ticker).toBeInViewport();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  }
}
