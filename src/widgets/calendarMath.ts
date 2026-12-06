/**
 * Date and grid math for the `Calendar` widget, kept free of drawing so it is
 * exactly testable. Everything uses the proleptic Gregorian calendar and
 * never reads the current date or locale, so it is deterministic.
 */

/** A calendar date. `month` is 1 to 12, as people write it (not JavaScript's 0 to 11). */
export interface CalendarDate {
  readonly year: number;
  readonly month: number;
  readonly day: number;
}

/** English month names, indexed by `month - 1`. */
export const MONTH_NAMES: readonly string[] = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** Two-letter weekday labels starting from Sunday. */
const WEEKDAY_LABELS: readonly string[] = ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa'];

/** Which day a week starts on: 0 for Sunday, 1 for Monday, and so on. */
export type FirstDayOfWeek = 0 | 1 | 2 | 3 | 4 | 5 | 6;

/** Whether `year` is a leap year. */
export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

/** How many days `month` of `year` has. */
export function daysInMonth(year: number, month: number): number {
  const lengths = [31, isLeapYear(year) ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return lengths[month - 1] ?? 30;
}

/** The weekday of a date: 0 for Sunday through 6 for Saturday. */
export function dayOfWeek(year: number, month: number, day: number): number {
  // Computed through UTC so no timezone or daylight saving can shift it.
  return new Date(Date.UTC(year, month - 1, day)).getUTCDay();
}

/** The date `days` after `date` (before it when negative). */
export function addDays(date: CalendarDate, days: number): CalendarDate {
  const shifted = new Date(Date.UTC(date.year, date.month - 1, date.day + days));
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
  };
}

/** The year and month `months` after `(year, month)` (before when negative). */
export function shiftMonth(
  year: number,
  month: number,
  months: number,
): { readonly year: number; readonly month: number } {
  const index = year * 12 + (month - 1) + months;
  return { year: Math.floor(index / 12), month: (((index % 12) + 12) % 12) + 1 };
}

/** Whether two dates are the same day. */
export function sameDate(
  first: CalendarDate | undefined,
  second: CalendarDate | undefined,
): boolean {
  return (
    first !== undefined &&
    second !== undefined &&
    first.year === second.year &&
    first.month === second.month &&
    first.day === second.day
  );
}

/** One day on the month grid, and whether it belongs to the month shown (as opposed to the one before or after). */
export interface GridDay {
  readonly date: CalendarDate;
  readonly inMonth: boolean;
}

/** Rows and columns of the month grid: six weeks of seven days always cover a month. */
export const GRID_ROWS = 6;
export const GRID_COLUMNS = 7;

/**
 * The six weeks of seven days that show `month` of `year`, starting on
 * `firstDayOfWeek`; the days before the 1st and after the last belong to the
 * neighbouring months.
 */
export function monthGrid(
  year: number,
  month: number,
  firstDayOfWeek: FirstDayOfWeek,
): readonly (readonly GridDay[])[] {
  const first: CalendarDate = { year, month, day: 1 };
  const lead = (dayOfWeek(year, month, 1) - firstDayOfWeek + 7) % 7;
  const rows: GridDay[][] = [];
  for (let row = 0; row < GRID_ROWS; row += 1) {
    const week: GridDay[] = [];
    for (let column = 0; column < GRID_COLUMNS; column += 1) {
      const date = addDays(first, row * GRID_COLUMNS + column - lead);
      week.push({ date, inMonth: date.year === year && date.month === month });
    }
    rows.push(week);
  }
  return rows;
}

/** The seven weekday labels in the order a week starting on `firstDayOfWeek` shows them. */
export function weekdayLabels(firstDayOfWeek: FirstDayOfWeek): readonly string[] {
  return Array.from(
    { length: 7 },
    (_, index) => WEEKDAY_LABELS[(index + firstDayOfWeek) % 7] ?? '',
  );
}

/** A rectangle in the calendar's own coordinates. */
export interface CalendarRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Where each part of a calendar goes in a `width` by `height` box. */
export interface CalendarGeometry {
  readonly header: CalendarRect;
  readonly previousArrow: CalendarRect;
  readonly nextArrow: CalendarRect;
  readonly weekdays: CalendarRect;
  readonly grid: CalendarRect;
}

/** Lays out a calendar: a header with an arrow at each end, a row of weekday labels, then the six-week grid filling the rest. */
export function calendarGeometry(
  width: number,
  height: number,
  headerHeight: number,
  weekdayHeight: number,
): CalendarGeometry {
  const header = Math.min(headerHeight, height);
  const weekdays = Math.min(weekdayHeight, Math.max(0, height - header));
  return {
    header: { x: 0, y: 0, width, height: header },
    previousArrow: { x: 0, y: 0, width: header, height: header },
    nextArrow: { x: Math.max(0, width - header), y: 0, width: header, height: header },
    weekdays: { x: 0, y: header, width, height: weekdays },
    grid: { x: 0, y: header + weekdays, width, height: Math.max(0, height - header - weekdays) },
  };
}

/** The rectangle of the grid cell at `(row, column)` within `grid`. */
export function gridCellRect(grid: CalendarRect, row: number, column: number): CalendarRect {
  const cellWidth = grid.width / GRID_COLUMNS;
  const cellHeight = grid.height / GRID_ROWS;
  return {
    x: grid.x + column * cellWidth,
    y: grid.y + row * cellHeight,
    width: cellWidth,
    height: cellHeight,
  };
}

/** The `(row, column)` of the grid cell under `(x, y)`, or `undefined` outside the grid. */
export function gridCellAt(
  grid: CalendarRect,
  x: number,
  y: number,
): { readonly row: number; readonly column: number } | undefined {
  if (x < grid.x || y < grid.y || x >= grid.x + grid.width || y >= grid.y + grid.height) {
    return undefined;
  }
  return {
    row: Math.min(GRID_ROWS - 1, Math.floor(((y - grid.y) / grid.height) * GRID_ROWS)),
    column: Math.min(GRID_COLUMNS - 1, Math.floor(((x - grid.x) / grid.width) * GRID_COLUMNS)),
  };
}
