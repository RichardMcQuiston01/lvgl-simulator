import { expect, test } from '@playwright/test';

test.describe('W6 AnimImg — visual regression', () => {
  test('renders the animimg fixture consistently', async ({ page }) => {
    await page.goto('/w6-animimg.html');
    await page.waitForFunction(() => window.__ready === true);

    const canvas = page.locator('canvas');
    await expect(canvas).toHaveScreenshot('w6-animimg.png', { animations: 'disabled' });
  });
});
