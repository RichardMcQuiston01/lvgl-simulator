import { expect, test, type Page } from '@playwright/test';

type W5 = NonNullable<Window['__w5']>;

/** Runs `pick` against the fixture state in the page, failing clearly if it did not load. */
async function read<T>(page: Page, pick: (state: W5) => T): Promise<T> {
  return page.evaluate((source) => {
    const state = window.__w5;
    if (!state) {
      throw new Error('The fixture did not set up window.__w5.');
    }
    state.render();
    return (new Function('state', `return (${source})(state)`) as (state: unknown) => T)(state);
  }, pick.toString());
}

/** Clicks a point given in canvas-local coordinates. */
async function clickAt(page: Page, point: { x: number; y: number }): Promise<void> {
  const box = await page.locator('canvas').boundingBox();
  if (!box) {
    throw new Error('The canvas has no bounding box.');
  }
  await page.mouse.click(box.x + point.x, box.y + point.y);
}

/** Drags from `from` by `(0, dy)`, pausing before letting go so the drag is not a flick. */
async function dragVertically(
  page: Page,
  from: { x: number; y: number },
  dy: number,
): Promise<void> {
  const box = await page.locator('canvas').boundingBox();
  if (!box) {
    throw new Error('The canvas has no bounding box.');
  }
  await page.mouse.move(box.x + from.x, box.y + from.y);
  await page.mouse.down();
  await page.mouse.move(box.x + from.x, box.y + from.y + dy / 2, { steps: 5 });
  await page.mouse.move(box.x + from.x, box.y + from.y + dy, { steps: 5 });
  await page.waitForTimeout(250);
  await page.mouse.up();
}

test.describe('W5 data widgets in a real browser', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/w5-input.html');
    await page.waitForFunction(() => window.__w5 !== undefined);
  });

  test('clicking a table cell selects it', async ({ page }) => {
    await clickAt(page, await read(page, (state) => state.cellCentre(2, 1)));
    expect(await read(page, (state) => state.table.selectedCell)).toEqual({ row: 2, col: 1 });
    expect(await read(page, (state) => state.tableChanges)).toBe(1);
  });

  test('dragging a table scrolls it instead of selecting a cell', async ({ page }) => {
    await dragVertically(page, await read(page, (state) => state.cellCentre(2, 1)), -70);
    await expect.poll(() => read(page, (state) => state.table.scrollY)).toBeGreaterThan(40);
    expect(await read(page, (state) => state.table.selectedCell)).toBeUndefined();
    expect(await read(page, (state) => state.tableChanges)).toBe(0);
  });

  test('a scrolled table selects the cell that is really under the pointer', async ({ page }) => {
    await dragVertically(page, await read(page, (state) => state.cellCentre(2, 1)), -70);
    await expect.poll(() => read(page, (state) => state.table.scrollY)).toBeGreaterThan(40);
    // Wait for the throw to settle before clicking, so the cell is not moving.
    await page.waitForTimeout(500);
    // Scrolled by about 70px, row 4 is near the middle of the 120px viewport; a row further down would be out of it.
    await clickAt(page, await read(page, (state) => state.cellCentre(4, 0)));
    expect(await read(page, (state) => state.table.selectedCell)).toEqual({ row: 4, col: 0 });
  });

  test('the mouse wheel scrolls a table', async ({ page }) => {
    const over = await read(page, (state) => state.cellCentre(1, 0));
    const box = await page.locator('canvas').boundingBox();
    if (!box) {
      throw new Error('The canvas has no bounding box.');
    }
    await page.mouse.move(box.x + over.x, box.y + over.y);
    await page.mouse.wheel(0, 120);
    await expect.poll(() => read(page, (state) => state.table.scrollY)).toBeGreaterThan(0);
  });

  test('clicking a calendar day selects it', async ({ page }) => {
    // November 2026 starts on a Sunday, so the third row, fourth column is the 18th.
    await clickAt(page, await read(page, (state) => state.dayCentre(state.calendar, 2, 3)));
    expect(await read(page, (state) => state.calendar.selectedDate)).toEqual({
      year: 2026,
      month: 11,
      day: 18,
    });
    expect(await read(page, (state) => state.calendarChanges)).toBe(1);
  });

  test('the arrows change the month', async ({ page }) => {
    // The arrows sit at the ends of the 40px header.
    await clickAt(page, { x: 10 + 20, y: 150 + 20 });
    expect(await read(page, (state) => state.calendar.month)).toBe(10);
    await clickAt(page, { x: 10 + 190, y: 150 + 20 });
    await clickAt(page, { x: 10 + 190, y: 150 + 20 });
    // Back to October, then forward twice: December.
    expect(await read(page, (state) => [state.calendar.year, state.calendar.month])).toEqual([
      2026, 12,
    ]);
  });

  test('clicking a day of the next month moves to that month', async ({ page }) => {
    // The last cell of the grid is a December day.
    await clickAt(page, await read(page, (state) => state.dayCentre(state.calendar, 5, 6)));
    expect(await read(page, (state) => state.calendar.month)).toBe(12);
    expect(await read(page, (state) => state.calendar.selectedDate?.month)).toBe(12);
  });

  test('a focused calendar moves its selection with the keyboard', async ({ page }) => {
    await page.locator('canvas').focus();
    await page.keyboard.press('ArrowRight');
    expect(await read(page, (state) => state.calendar.selectedDate)).toEqual({
      year: 2026,
      month: 11,
      day: 1,
    });
    await page.keyboard.press('ArrowDown');
    await page.keyboard.press('PageDown');
    expect(await read(page, (state) => state.calendar.selectedDate)).toEqual({
      year: 2026,
      month: 12,
      day: 8,
    });
  });

  test('the month dropdown in a dropdown header changes the month shown', async ({ page }) => {
    await clickAt(
      page,
      await read(page, (state) => state.dropdownCentre(state.dropdownCalendar, 0)),
    );
    // The list opens scrolled so the selected month (November) is at its bottom edge, so pick one above it.
    await clickAt(
      page,
      await read(page, (state) => state.optionCentre(state.dropdownCalendar, 0, 8)),
    );
    expect(await read(page, (state) => state.dropdownCalendar.month)).toBe(9);
    expect(await read(page, (state) => state.dropdownCalendar.year)).toBe(2026);
  });
});
