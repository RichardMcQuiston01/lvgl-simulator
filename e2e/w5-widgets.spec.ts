import { expect, test } from '@playwright/test';

test.describe('W5 widget set — visual regression', () => {
  test('renders the W5 fixture screen consistently', async ({ page }) => {
    await page.goto('/w5.html');
    await page.waitForFunction(() => window.__ready === true);

    const canvas = page.locator('canvas');
    await expect(canvas).toHaveScreenshot('w5-widgets.png', { animations: 'disabled' });
  });
});
