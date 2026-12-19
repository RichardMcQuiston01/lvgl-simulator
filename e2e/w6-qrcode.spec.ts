import { expect, test } from '@playwright/test';

test.describe('W6 QrCode — visual regression', () => {
  test('renders the qrcode fixture consistently', async ({ page }) => {
    await page.goto('/w6-qrcode.html');
    await page.waitForFunction(() => window.__ready === true);

    const canvas = page.locator('canvas');
    await expect(canvas).toHaveScreenshot('w6-qrcode.png', { animations: 'disabled' });
  });
});
