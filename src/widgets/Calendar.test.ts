import { describe, expect, it, vi } from 'vitest';
import { createFakeCanvasContext } from '../testing/fakeCanvasContext.js';
import { defaultTheme } from '../theme/defaultTheme.js';
import { Calendar, type CalendarOptions } from './Calendar.js';
import type { CalendarDate } from './calendarMath.js';
import type { Dropdown } from './Dropdown.js';

const TODAY: CalendarDate = { year: 2026, month: 11, day: 22 };

function calendar(options: Partial<CalendarOptions> = {}): Calendar {
  return new Calendar({ width: 210, height: 280, today: TODAY, ...options });
}

/** Presses, releases and clicks `(x, y)`, the way the interaction controller does. */
function tap(target: Calendar, x: number, y: number): void {
  target.dispatchEvent('pressed');
  target.handlePointerPosition(x, y);
  target.dispatchEvent('released');
  target.dispatchEvent('clicked');
}

/** The centre of the day cell at `(row, column)`: the grid starts at y 68 and cells are 30 x 35. */
function dayAt(row: number, column: number): { x: number; y: number } {
  return { x: column * 30 + 15, y: 68 + row * 35 + 17 };
}

describe('Calendar month', () => {
  it('shows the month of today, or of the selected date, by default', () => {
    expect(calendar()).toMatchObject({ year: 2026, month: 11 });
    expect(
      calendar({ today: undefined, selected: { year: 2025, month: 3, day: 9 } }),
    ).toMatchObject({
      year: 2025,
      month: 3,
    });
    expect(calendar({ today: undefined })).toMatchObject({ year: 2000, month: 1 });
  });

  it('shows the month it is asked to', () => {
    expect(calendar({ year: 2024, month: 2 })).toMatchObject({ year: 2024, month: 2 });
  });

  it('carries months outside 1 to 12 into the neighbouring years', () => {
    const view = calendar();
    view.setShownMonth(2026, 13);
    expect(view).toMatchObject({ year: 2027, month: 1 });
    view.setShownMonth(2026, 0);
    expect(view).toMatchObject({ year: 2025, month: 12 });
  });

  it('lays the month out as six weeks, starting on the chosen weekday', () => {
    const sunday = calendar();
    expect(sunday.days[0]?.[0]?.date).toEqual({ year: 2026, month: 11, day: 1 });
    const monday = calendar({ firstDayOfWeek: 1 });
    expect(monday.days[0]?.[0]?.date).toEqual({ year: 2026, month: 10, day: 26 });
  });
});

describe('Calendar selection', () => {
  it('selects the clicked day and fires valueChanged', () => {
    const view = calendar();
    const listener = vi.fn();
    view.addEventListener('valueChanged', listener);
    // November 2026 starts on a Sunday, so row 2 column 3 is the 11th.
    const { x, y } = dayAt(1, 3);
    tap(view, x, y);
    expect(view.selectedDate).toEqual({ year: 2026, month: 11, day: 11 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('moves to the neighbouring month when one of its days is clicked', () => {
    const view = calendar();
    // The last cell of the grid is December 12th.
    const { x, y } = dayAt(5, 6);
    tap(view, x, y);
    expect(view.selectedDate).toEqual({ year: 2026, month: 12, day: 12 });
    expect(view).toMatchObject({ year: 2026, month: 12 });
  });

  it('selects directly with selectDate, showing its month and keeping the day within it', () => {
    const view = calendar();
    view.selectDate({ year: 2027, month: 2, day: 31 });
    expect(view.selectedDate).toEqual({ year: 2027, month: 2, day: 28 });
    expect(view).toMatchObject({ year: 2027, month: 2 });
  });

  it('ignores a release that is not on a day or an arrow', () => {
    const view = calendar();
    const listener = vi.fn();
    view.addEventListener('valueChanged', listener);
    tap(view, 100, 50);
    tap(view, 100, 400);
    expect(listener).not.toHaveBeenCalled();
  });

  it('does not select when the pointer slid off before releasing', () => {
    const view = calendar();
    const listener = vi.fn();
    view.addEventListener('valueChanged', listener);
    view.dispatchEvent('pressed');
    view.handlePointerPosition(dayAt(2, 2).x, dayAt(2, 2).y);
    view.handlePointerPosition(100, 50);
    view.dispatchEvent('released');
    view.dispatchEvent('clicked');
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('Calendar arrows', () => {
  it('steps back and forward a month, with no valueChanged', () => {
    const view = calendar();
    const listener = vi.fn();
    view.addEventListener('valueChanged', listener);
    tap(view, 20, 20);
    expect(view).toMatchObject({ year: 2026, month: 10 });
    tap(view, 190, 20);
    tap(view, 190, 20);
    expect(view).toMatchObject({ year: 2026, month: 12 });
    tap(view, 190, 20);
    expect(view).toMatchObject({ year: 2027, month: 1 });
    expect(listener).not.toHaveBeenCalled();
  });
});

describe('Calendar keys', () => {
  it('starts a selection at the first of the month, then moves a day or a week at a time', () => {
    const view = calendar();
    view.dispatchEvent('key', { key: 'ArrowRight' });
    expect(view.selectedDate).toEqual({ year: 2026, month: 11, day: 1 });
    view.dispatchEvent('key', { key: 'ArrowRight' });
    view.dispatchEvent('key', { key: 'ArrowDown' });
    expect(view.selectedDate).toEqual({ year: 2026, month: 11, day: 9 });
    view.dispatchEvent('key', { key: 'ArrowLeft' });
    view.dispatchEvent('key', { key: 'ArrowUp' });
    expect(view.selectedDate).toEqual({ year: 2026, month: 11, day: 1 });
  });

  it('follows the selection into the previous month', () => {
    const view = calendar({ selected: { year: 2026, month: 11, day: 1 } });
    view.dispatchEvent('key', { key: 'ArrowLeft' });
    expect(view.selectedDate).toEqual({ year: 2026, month: 10, day: 31 });
    expect(view).toMatchObject({ year: 2026, month: 10 });
  });

  it('changes month with PageUp and PageDown, keeping the day within the month', () => {
    const view = calendar({ selected: { year: 2026, month: 1, day: 31 } });
    view.dispatchEvent('key', { key: 'PageDown' });
    expect(view.selectedDate).toEqual({ year: 2026, month: 2, day: 28 });
    view.dispatchEvent('key', { key: 'PageUp' });
    view.dispatchEvent('key', { key: 'PageUp' });
    expect(view.selectedDate).toEqual({ year: 2025, month: 12, day: 28 });
  });

  it('ignores other keys', () => {
    const view = calendar();
    view.dispatchEvent('key', { key: 'x' });
    expect(view.selectedDate).toBeUndefined();
  });
});

describe('Calendar highlights', () => {
  it('knows which dates are highlighted', () => {
    const view = calendar({ highlighted: [{ year: 2026, month: 11, day: 5 }] });
    expect(view.isHighlighted({ year: 2026, month: 11, day: 5 })).toBe(true);
    expect(view.isHighlighted({ year: 2026, month: 11, day: 6 })).toBe(false);
    view.highlighted = [{ year: 2026, month: 11, day: 6 }];
    expect(view.isHighlighted({ year: 2026, month: 11, day: 6 })).toBe(true);
  });
});

describe('Calendar dropdown header', () => {
  function dropdowns(view: Calendar): { month: Dropdown; year: Dropdown } {
    const [month, year] = view.children as [Dropdown, Dropdown];
    return { month, year };
  }

  it('has a month and a year dropdown showing the month on show, and no arrows', () => {
    const view = calendar({ header: 'dropdown' });
    const { month, year } = dropdowns(view);
    expect(month.selectedText).toBe('November');
    expect(year.selectedText).toBe('2026');
    expect(year.options).toHaveLength(51);
    tap(view, 20, 20);
    expect(view.month).toBe(11);
  });

  it('shows the month the user picks', () => {
    const view = calendar({ header: 'dropdown' });
    const { month, year } = dropdowns(view);
    month.setSelected(2);
    year.setSelected(year.options.indexOf('2024'));
    expect(view).toMatchObject({ year: 2024, month: 3 });
  });

  it('keeps the dropdowns in step when the month changes another way', () => {
    const view = calendar({ header: 'dropdown' });
    view.selectDate({ year: 2027, month: 4, day: 2 });
    const { month, year } = dropdowns(view);
    expect(month.selectedText).toBe('April');
    expect(year.selectedText).toBe('2027');
    expect(view).toMatchObject({ year: 2027, month: 4 });
  });

  it('honours the year range, widening it to include the month shown', () => {
    const view = calendar({ header: 'dropdown', yearRange: [2020, 2030] });
    expect(dropdowns(view).year.options).toHaveLength(11);
    const wide = calendar({ header: 'dropdown', yearRange: [2030, 2040], year: 2026 });
    expect(wide.children.length).toBe(2);
    expect((wide.children[1] as Dropdown).options[0]).toBe('2026');
  });

  it('places the dropdowns inside the header', () => {
    const view = calendar({ header: 'dropdown' });
    view.render(createFakeCanvasContext());
    const { month, year } = dropdowns(view);
    expect(month.y).toBe(4);
    expect(month.x + month.width).toBeLessThan(year.x);
    expect(year.x + year.width).toBeLessThanOrEqual(210);
  });
});

describe('Calendar painting', () => {
  it('paints the title, the arrows, the weekday labels and every day', () => {
    const context = createFakeCanvasContext();
    calendar().render(context);
    const painted = vi.mocked(context.fillText).mock.calls.map((call) => call[0]);
    expect(painted).toContain('November 2026');
    expect(painted).toContain('‹');
    expect(painted).toContain('›');
    expect(painted.slice(3, 10)).toEqual(['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']);
    expect(painted.slice(10)).toHaveLength(42);
    expect(painted.slice(10)[0]).toBe('1');
  });

  it('paints the selected day in the primary color with on-primary text, and the days of other months dimmed', () => {
    const view = calendar({ selected: { year: 2026, month: 11, day: 3 } });
    const colors: string[] = [];
    const context = createFakeCanvasContext();
    vi.mocked(context.fillText).mockImplementation(() => {
      colors.push(String(context.fillStyle));
    });
    view.render(context);
    const days = colors.slice(10);
    expect(days[2]).toBe(defaultTheme.textColorOnPrimary);
    expect(days[0]).toBe(defaultTheme.textColor);
    expect(days[41]).toBe('#bdbdbd');
  });

  it('draws a ring on today', () => {
    const context = createFakeCanvasContext();
    calendar().render(context);
    expect(vi.mocked(context.stroke).mock.calls.length).toBeGreaterThan(0);
    const without = createFakeCanvasContext();
    calendar({ today: undefined, header: 'arrow' }).render(without);
    expect(vi.mocked(without.stroke).mock.calls.length).toBeLessThan(
      vi.mocked(context.stroke).mock.calls.length,
    );
  });
});
