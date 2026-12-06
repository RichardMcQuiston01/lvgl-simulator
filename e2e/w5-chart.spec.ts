import { expect, test } from '@playwright/test';

test.describe('W5 chart and canvas — visual regression', () => {
  test('renders the chart and canvas fixture consistently', async ({ page }) => {
    await page.goto('/w5-chart.html');
    await page.waitForFunction(() => window.__ready === true);

    const canvas = page.locator('canvas');
    await expect(canvas).toHaveScreenshot('w5-chart.png', { animations: 'disabled' });
  });

  test('records the bar group a click lands on', async ({ page }) => {
    await page.goto('/w5-chart.html');
    await page.waitForFunction(() => window.__ready === true);
    const box = await page.locator('canvas').boundingBox();
    if (!box) {
      throw new Error('The canvas has no bounding box.');
    }
    // The bar chart is at (12, 188); its plot starts 9px in and is 318px wide for 5 groups.
    // Group 3 spans 9 + 3 * 63.6 to 9 + 4 * 63.6, so x = 12 + 9 + 3.5 * 63.6 sits in it.
    await page.mouse.click(box.x + 12 + 9 + 3.5 * 63.6, box.y + 188 + 80);
    const pressed = await page.evaluate(() => window.__w5Chart?.bars.pressedPoint);
    expect(pressed).toBe(3);
  });
});
