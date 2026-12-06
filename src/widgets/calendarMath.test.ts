import { describe, expect, it } from 'vitest';
import {
  addDays,
  calendarGeometry,
  dayOfWeek,
  daysInMonth,
  gridCellAt,
  gridCellRect,
  isLeapYear,
  monthGrid,
  sameDate,
  shiftMonth,
  weekdayLabels,
} from './calendarMath.js';

describe('leap years and month lengths', () => {
  it('follows the Gregorian rules', () => {
    expect(isLeapYear(2024)).toBe(true);
    expect(isLeapYear(2023)).toBe(false);
    expect(isLeapYear(1900)).toBe(false);
    expect(isLeapYear(2000)).toBe(true);
  });

  it('knows how long each month is', () => {
    expect(daysInMonth(2026, 1)).toBe(31);
    expect(daysInMonth(2026, 4)).toBe(30);
    expect(daysInMonth(2026, 2)).toBe(28);
    expect(daysInMonth(2024, 2)).toBe(29);
    expect(daysInMonth(2026, 12)).toBe(31);
  });
});

describe('dayOfWeek', () => {
  it('gives Sunday as 0', () => {
    expect(dayOfWeek(2026, 11, 22)).toBe(0);
    expect(dayOfWeek(2026, 11, 23)).toBe(1);
    expect(dayOfWeek(2000, 1, 1)).toBe(6);
    expect(dayOfWeek(2024, 2, 29)).toBe(4);
  });
});

describe('addDays', () => {
  it('moves across month and year boundaries both ways', () => {
    expect(addDays({ year: 2026, month: 1, day: 31 }, 1)).toEqual({ year: 2026, month: 2, day: 1 });
    expect(addDays({ year: 2026, month: 12, day: 31 }, 1)).toEqual({
      year: 2027,
      month: 1,
      day: 1,
    });
    expect(addDays({ year: 2026, month: 3, day: 1 }, -1)).toEqual({
      year: 2026,
      month: 2,
      day: 28,
    });
    expect(addDays({ year: 2024, month: 3, day: 1 }, -1)).toEqual({
      year: 2024,
      month: 2,
      day: 29,
    });
    expect(addDays({ year: 2026, month: 5, day: 10 }, 0)).toEqual({
      year: 2026,
      month: 5,
      day: 10,
    });
  });
});

describe('shiftMonth', () => {
  it('steps months across year boundaries both ways', () => {
    expect(shiftMonth(2026, 12, 1)).toEqual({ year: 2027, month: 1 });
    expect(shiftMonth(2026, 1, -1)).toEqual({ year: 2025, month: 12 });
    expect(shiftMonth(2026, 6, 0)).toEqual({ year: 2026, month: 6 });
    expect(shiftMonth(2026, 6, 18)).toEqual({ year: 2027, month: 12 });
    expect(shiftMonth(2026, 6, -18)).toEqual({ year: 2024, month: 12 });
  });
});

describe('sameDate', () => {
  it('compares year, month and day, and treats a missing date as different', () => {
    const date = { year: 2026, month: 11, day: 22 };
    expect(sameDate(date, { ...date })).toBe(true);
    expect(sameDate(date, { ...date, day: 23 })).toBe(false);
    expect(sameDate(date, undefined)).toBe(false);
    expect(sameDate(undefined, undefined)).toBe(false);
  });
});

describe('monthGrid', () => {
  it('has six weeks of seven days', () => {
    const grid = monthGrid(2026, 11, 0);
    expect(grid).toHaveLength(6);
    expect(grid.every((week) => week.length === 7)).toBe(true);
  });

  it('puts the 1st under the right weekday, with the previous month before it', () => {
    // November 2026 starts on a Sunday.
    const sunday = monthGrid(2026, 11, 0);
    expect(sunday[0]?.[0]).toEqual({ date: { year: 2026, month: 11, day: 1 }, inMonth: true });
    // Starting weeks on Monday puts six days of October first.
    const monday = monthGrid(2026, 11, 1);
    expect(monday[0]?.[0]).toEqual({ date: { year: 2026, month: 10, day: 26 }, inMonth: false });
    expect(monday[0]?.[6]).toEqual({ date: { year: 2026, month: 11, day: 1 }, inMonth: true });
  });

  it('runs on into the next month, marking those days as outside', () => {
    const grid = monthGrid(2026, 11, 0).flat();
    expect(grid.filter((day) => day.inMonth)).toHaveLength(30);
    expect(grid[grid.length - 1]?.date).toEqual({ year: 2026, month: 12, day: 12 });
    expect(grid[grid.length - 1]?.inMonth).toBe(false);
  });

  it('crosses a year boundary', () => {
    const december = monthGrid(2026, 12, 0).flat();
    expect(december[december.length - 1]?.date.year).toBe(2027);
    const january = monthGrid(2026, 1, 0).flat();
    expect(january[0]?.date.year).toBe(2025);
  });

  it('handles February in a leap year', () => {
    expect(
      monthGrid(2024, 2, 0)
        .flat()
        .filter((day) => day.inMonth),
    ).toHaveLength(29);
  });
});

describe('weekdayLabels', () => {
  it('starts on the chosen day', () => {
    expect(weekdayLabels(0)).toEqual(['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']);
    expect(weekdayLabels(1)).toEqual(['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su']);
    expect(weekdayLabels(6)[0]).toBe('Sa');
  });
});

describe('calendarGeometry', () => {
  it('stacks the header, the weekday row and the grid, with an arrow at each end of the header', () => {
    const geometry = calendarGeometry(210, 280, 40, 30);
    expect(geometry.header).toEqual({ x: 0, y: 0, width: 210, height: 40 });
    expect(geometry.previousArrow).toEqual({ x: 0, y: 0, width: 40, height: 40 });
    expect(geometry.nextArrow).toEqual({ x: 170, y: 0, width: 40, height: 40 });
    expect(geometry.weekdays).toEqual({ x: 0, y: 40, width: 210, height: 30 });
    expect(geometry.grid).toEqual({ x: 0, y: 70, width: 210, height: 210 });
  });

  it('never exceeds the box', () => {
    const geometry = calendarGeometry(100, 30, 40, 30);
    expect(geometry.header.height).toBe(30);
    expect(geometry.weekdays.height).toBe(0);
    expect(geometry.grid.height).toBe(0);
  });
});

describe('grid cells', () => {
  const grid = { x: 0, y: 70, width: 210, height: 210 };

  it('splits the grid into seven columns and six rows', () => {
    expect(gridCellRect(grid, 0, 0)).toEqual({ x: 0, y: 70, width: 30, height: 35 });
    expect(gridCellRect(grid, 5, 6)).toEqual({ x: 180, y: 245, width: 30, height: 35 });
  });

  it('finds the cell under a point, and nothing outside the grid', () => {
    expect(gridCellAt(grid, 5, 75)).toEqual({ row: 0, column: 0 });
    expect(gridCellAt(grid, 209, 279)).toEqual({ row: 5, column: 6 });
    expect(gridCellAt(grid, 100, 120)).toEqual({ row: 1, column: 3 });
    expect(gridCellAt(grid, 5, 69)).toBeUndefined();
    expect(gridCellAt(grid, 210, 100)).toBeUndefined();
    expect(gridCellAt(grid, -1, 100)).toBeUndefined();
  });
});
