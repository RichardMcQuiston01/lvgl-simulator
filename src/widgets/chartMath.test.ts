import { describe, expect, it } from 'vitest';
import {
  appendValue,
  barSlot,
  divisionPositions,
  groupAt,
  lineX,
  nearestLinePoint,
  orderedIndex,
  resizeValues,
  splitRuns,
  valueToX,
  valueToY,
  type ChartValue,
} from './chartMath.js';

describe('valueToY', () => {
  it('puts the minimum at the bottom and the maximum at the top', () => {
    expect(valueToY(0, 0, 100, 10, 80)).toBe(90);
    expect(valueToY(100, 0, 100, 10, 80)).toBe(10);
    expect(valueToY(25, 0, 100, 10, 80)).toBe(70);
  });

  it('handles a negative range and values outside it', () => {
    expect(valueToY(0, -50, 50, 0, 100)).toBe(50);
    expect(valueToY(150, 0, 100, 0, 100)).toBe(-50);
  });

  it('maps an empty range to the bottom', () => {
    expect(valueToY(5, 5, 5, 10, 80)).toBe(90);
  });
});

describe('valueToX', () => {
  it('maps across the width', () => {
    expect(valueToX(0, 0, 10, 20, 100)).toBe(20);
    expect(valueToX(5, 0, 10, 20, 100)).toBe(70);
    expect(valueToX(10, 0, 10, 20, 100)).toBe(120);
  });

  it('maps an empty range to the left edge', () => {
    expect(valueToX(3, 3, 3, 20, 100)).toBe(20);
  });
});

describe('lineX', () => {
  it('spreads points edge to edge', () => {
    expect(lineX(0, 5, 10, 80)).toBe(10);
    expect(lineX(2, 5, 10, 80)).toBe(50);
    expect(lineX(4, 5, 10, 80)).toBe(90);
  });

  it('centres a single point', () => {
    expect(lineX(0, 1, 10, 80)).toBe(50);
  });
});

describe('divisionPositions', () => {
  it('gives nothing for zero or fewer lines', () => {
    expect(divisionPositions(0, 0, 100)).toEqual([]);
    expect(divisionPositions(-2, 0, 100)).toEqual([]);
  });

  it('centres a single line', () => {
    expect(divisionPositions(1, 10, 100)).toEqual([60]);
  });

  it('includes both edges for two or more lines', () => {
    expect(divisionPositions(2, 10, 100)).toEqual([10, 110]);
    expect(divisionPositions(5, 0, 100)).toEqual([0, 25, 50, 75, 100]);
  });
});

describe('barSlot', () => {
  it('splits the plot into equal groups with one bar per series', () => {
    // 100 wide, 2 groups of 50, no gaps, 2 series: bars 25 wide.
    expect(barSlot(0, 0, 2, 2, 0, 100, 0, 0)).toEqual({ x: 0, width: 25 });
    expect(barSlot(0, 1, 2, 2, 0, 100, 0, 0)).toEqual({ x: 25, width: 25 });
    expect(barSlot(1, 0, 2, 2, 0, 100, 0, 0)).toEqual({ x: 50, width: 25 });
  });

  it('centres each group inside its gap and spaces the series', () => {
    // Group width 50, gap 10 leaves 40 inside starting 5 in; two bars with a 4px gap are 18 wide.
    expect(barSlot(0, 0, 2, 2, 0, 100, 10, 4)).toEqual({ x: 5, width: 18 });
    expect(barSlot(0, 1, 2, 2, 0, 100, 10, 4)).toEqual({ x: 27, width: 18 });
  });

  it('never makes a bar narrower than nothing', () => {
    expect(barSlot(0, 0, 10, 1, 0, 50, 100, 0).width).toBe(0);
  });

  it('treats no points or series as one', () => {
    expect(barSlot(0, 0, 0, 0, 0, 40, 0, 0)).toEqual({ x: 0, width: 40 });
  });
});

describe('groupAt', () => {
  it('finds the group under a position', () => {
    expect(groupAt(0, 4, 0, 100)).toBe(0);
    expect(groupAt(24, 4, 0, 100)).toBe(0);
    expect(groupAt(25, 4, 0, 100)).toBe(1);
    expect(groupAt(100, 4, 0, 100)).toBe(3);
  });

  it('is undefined outside the plot or without points', () => {
    expect(groupAt(-1, 4, 0, 100)).toBeUndefined();
    expect(groupAt(101, 4, 0, 100)).toBeUndefined();
    expect(groupAt(5, 0, 0, 100)).toBeUndefined();
  });
});

describe('nearestLinePoint', () => {
  it('finds the closest point within range', () => {
    expect(nearestLinePoint(22, 5, 0, 100, 10)).toBe(1);
    expect(nearestLinePoint(0, 5, 0, 100, 10)).toBe(0);
  });

  it('is undefined when every point is too far or there are none', () => {
    expect(nearestLinePoint(12, 5, 0, 100, 5)).toBeUndefined();
    expect(nearestLinePoint(5, 0, 0, 100, 50)).toBeUndefined();
  });
});

describe('appendValue', () => {
  it('shifts the oldest value out', () => {
    const values: ChartValue[] = [1, 2, 3];
    expect(appendValue(values, 0, 4, 'shift')).toBe(0);
    expect(values).toEqual([2, 3, 4]);
  });

  it('overwrites in place and advances the head in circular mode', () => {
    const values: ChartValue[] = [1, 2, 3];
    let head = appendValue(values, 0, 9, 'circular');
    expect(values).toEqual([9, 2, 3]);
    expect(head).toBe(1);
    head = appendValue(values, 2, 8, 'circular');
    expect(values).toEqual([9, 2, 8]);
    expect(head).toBe(0);
  });

  it('ignores an empty series', () => {
    const values: ChartValue[] = [];
    expect(appendValue(values, 0, 1, 'shift')).toBe(0);
    expect(values).toEqual([]);
  });
});

describe('orderedIndex', () => {
  it('reads a circular series oldest first', () => {
    expect([0, 1, 2].map((index) => orderedIndex(index, 1, 3))).toEqual([1, 2, 0]);
  });

  it('wraps negative and large indices and survives an empty series', () => {
    expect(orderedIndex(-1, 0, 3)).toBe(2);
    expect(orderedIndex(4, 1, 3)).toBe(2);
    expect(orderedIndex(0, 0, 0)).toBe(0);
  });
});

describe('resizeValues', () => {
  it('trims and pads with gaps', () => {
    expect(resizeValues([1, 2, 3], 2)).toEqual([1, 2]);
    expect(resizeValues([1], 3)).toEqual([1, null, null]);
    expect(resizeValues([1], -1)).toEqual([]);
  });
});

describe('splitRuns', () => {
  it('breaks the line at gaps and keeps indices', () => {
    expect(splitRuns([1, 2, null, 4, Number.NaN, 6, 7])).toEqual([
      [
        { index: 0, value: 1 },
        { index: 1, value: 2 },
      ],
      [{ index: 3, value: 4 }],
      [
        { index: 5, value: 6 },
        { index: 6, value: 7 },
      ],
    ]);
  });

  it('gives no runs for an empty or all-gap series', () => {
    expect(splitRuns([])).toEqual([]);
    expect(splitRuns([null, null])).toEqual([]);
  });
});
