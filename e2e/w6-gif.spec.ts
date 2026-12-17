import { expect, test } from '@playwright/test';

test.describe('W6 Gif — visual regression', () => {
  test('decodes the GIF and renders the chosen frames consistently', async ({ page }) => {
    await page.goto('/w6-gif.html');
    await page.waitForFunction(() => window.__ready === true);
    expect(await page.evaluate(() => window.__gifError)).toBeUndefined();

    const canvas = page.locator('canvas');
    await expect(canvas).toHaveScreenshot('w6-gif.png', { animations: 'disabled' });
  });
});
