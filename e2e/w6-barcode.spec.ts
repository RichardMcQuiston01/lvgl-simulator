import { expect, test } from '@playwright/test';

test.describe('W6 Barcode — visual regression', () => {
  test('renders the barcode fixture consistently', async ({ page }) => {
    await page.goto('/w6-barcode.html');
    await page.waitForFunction(() => window.__ready === true);

    const canvas = page.locator('canvas');
    await expect(canvas).toHaveScreenshot('w6-barcode.png', { animations: 'disabled' });
  });
});
