import { describe, expect, it } from 'vitest';
import {
  cellAtPoint,
  cellWidth,
  computeRowHeights,
  offsetsOf,
  ownerOf,
  spanOf,
  totalOf,
  type MergesRight,
} from './tableMath.js';

/** A merge map: `"row,col"` keys whose cell merges into the one to its right. */
function merges(...cells: string[]): MergesRight {
  const set = new Set(cells);
  return (row, col) => set.has(`${row},${col}`);
}

const none = merges();

describe('offsetsOf and totalOf', () => {
  it('accumulates sizes, ending with the total', () => {
    expect(offsetsOf([100, 50, 30])).toEqual([0, 100, 150, 180]);
    expect(totalOf([100, 50, 30])).toBe(180);
  });

  it('is just zero with no sizes', () => {
    expect(offsetsOf([])).toEqual([0]);
    expect(totalOf([])).toBe(0);
  });
});

describe('merged cells', () => {
  it('finds the cell that owns a covered one', () => {
    const merged = merges('0,0', '0,1');
    expect(ownerOf(0, 0, merged)).toEqual({ row: 0, col: 0 });
    expect(ownerOf(0, 1, merged)).toEqual({ row: 0, col: 0 });
    expect(ownerOf(0, 2, merged)).toEqual({ row: 0, col: 0 });
    expect(ownerOf(0, 3, merged)).toEqual({ row: 0, col: 3 });
    expect(ownerOf(1, 1, merged)).toEqual({ row: 1, col: 1 });
  });

  it('counts the columns a cell covers', () => {
    const merged = merges('0,0', '0,1');
    expect(spanOf(0, 0, 4, merged)).toBe(3);
    expect(spanOf(0, 1, 4, merged)).toBe(2);
    expect(spanOf(0, 3, 4, merged)).toBe(1);
    expect(spanOf(1, 0, 4, merged)).toBe(1);
  });

  it('stops a merge at the last column', () => {
    expect(spanOf(0, 2, 3, merges('0,2'))).toBe(1);
  });

  it('sums the widths of the columns a cell covers', () => {
    expect(cellWidth(0, 0, [100, 50, 30], merges('0,0'))).toBe(150);
    expect(cellWidth(0, 1, [100, 50, 30], merges('0,0'))).toBe(50);
  });
});

describe('computeRowHeights', () => {
  const widths = [100, 60];

  it('is the tallest cell of each row, never below the minimum', () => {
    const lines = (row: number, col: number): number => (row === 1 && col === 1 ? 3 : 1);
    expect(computeRowHeights(3, widths, lines, none, 14, 10, 20)).toEqual([24, 52, 24]);
    expect(computeRowHeights(1, widths, lines, none, 14, 10, 40)).toEqual([40]);
  });

  it('gives each cell the width it is shown at, merged cells included', () => {
    const seen: [number, number, number][] = [];
    computeRowHeights(
      1,
      [100, 60, 40],
      (row, col, width) => {
        seen.push([row, col, width]);
        return 1;
      },
      merges('0,0'),
      14,
      0,
      0,
    );
    // The cell at column 1 is covered by column 0, so only columns 0 and 2 are measured.
    expect(seen).toEqual([
      [0, 0, 160],
      [0, 2, 40],
    ]);
  });

  it('has no rows for an empty table', () => {
    expect(computeRowHeights(0, widths, () => 1, none, 14, 10, 20)).toEqual([]);
  });
});

describe('cellAtPoint', () => {
  const widths = [100, 50];
  const heights = [30, 40];

  it('maps a point to its cell', () => {
    expect(cellAtPoint(10, 10, widths, heights, none)).toEqual({ row: 0, col: 0 });
    expect(cellAtPoint(120, 10, widths, heights, none)).toEqual({ row: 0, col: 1 });
    expect(cellAtPoint(10, 50, widths, heights, none)).toEqual({ row: 1, col: 0 });
    expect(cellAtPoint(149, 69, widths, heights, none)).toEqual({ row: 1, col: 1 });
  });

  it('treats edges as belonging to the cell after them', () => {
    expect(cellAtPoint(100, 0, widths, heights, none)).toEqual({ row: 0, col: 1 });
    expect(cellAtPoint(0, 30, widths, heights, none)).toEqual({ row: 1, col: 0 });
  });

  it('returns nothing outside the table', () => {
    expect(cellAtPoint(-1, 10, widths, heights, none)).toBeUndefined();
    expect(cellAtPoint(10, -1, widths, heights, none)).toBeUndefined();
    expect(cellAtPoint(150, 10, widths, heights, none)).toBeUndefined();
    expect(cellAtPoint(10, 70, widths, heights, none)).toBeUndefined();
  });

  it('maps a point in a merged cell to the cell that owns it', () => {
    expect(cellAtPoint(120, 10, widths, heights, merges('0,0'))).toEqual({ row: 0, col: 0 });
    expect(cellAtPoint(120, 50, widths, heights, merges('0,0'))).toEqual({ row: 1, col: 1 });
  });
});
