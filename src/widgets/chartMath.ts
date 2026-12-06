/**
 * Pure geometry and data helpers for {@link Chart}, kept free of canvas and
 * widget state so they can be tested with exact numbers.
 */

/** A value a chart point can hold; `null` leaves a gap, like LVGL's `LV_CHART_POINT_NONE`. */
export type ChartValue = number | null;

/** How {@link appendValue} adds a point once the series is full, mirroring `lv_chart_update_mode_t`. */
export type ChartUpdateMode = 'shift' | 'circular';

/** A rectangle in the chart's own coordinates. */
export interface ChartRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Where one bar sits horizontally. */
export interface BarSlot {
  readonly x: number;
  readonly width: number;
}

/**
 * Maps `value` in `[min, max]` onto a vertical pixel position within a plot
 * starting at `top` and `height` tall: `min` is the bottom, `max` the top.
 * An empty range maps everything to the bottom. Values outside the range
 * land outside the plot, and the widget clips them.
 */
export function valueToY(
  value: number,
  min: number,
  max: number,
  top: number,
  height: number,
): number {
  const span = max - min;
  if (span === 0) {
    return top + height;
  }
  return top + height - ((value - min) / span) * height;
}

/**
 * Maps `value` in `[min, max]` onto a horizontal pixel position within a plot
 * starting at `left` and `width` wide. An empty range maps to `left`.
 */
export function valueToX(
  value: number,
  min: number,
  max: number,
  left: number,
  width: number,
): number {
  const span = max - min;
  if (span === 0) {
    return left;
  }
  return left + ((value - min) / span) * width;
}

/**
 * The x position of point `index` of `count` on a line chart: the first
 * point on the left edge and the last on the right, as in LVGL. A single
 * point sits in the middle.
 */
export function lineX(index: number, count: number, left: number, width: number): number {
  if (count <= 1) {
    return left + width / 2;
  }
  return left + (width * index) / (count - 1);
}

/**
 * The positions of `count` division lines along a span of `length` starting
 * at `start`. Two or more lines include both edges and are evenly spaced; one
 * line sits in the middle; zero or fewer gives none. Mirrors LVGL's
 * `lv_chart_set_div_line_count`.
 */
export function divisionPositions(count: number, start: number, length: number): number[] {
  const lines = Math.floor(count);
  if (lines <= 0) {
    return [];
  }
  if (lines === 1) {
    return [start + length / 2];
  }
  const positions: number[] = [];
  for (let line = 0; line < lines; line += 1) {
    positions.push(start + (length * line) / (lines - 1));
  }
  return positions;
}

/**
 * Lays out bars: the plot is split into `pointCount` equal groups, each
 * leaving `groupGap` pixels empty, and a group holds one bar per series
 * separated by `seriesGap`. Returns the slot of `seriesIndex` in group
 * `pointIndex`; a bar never gets less than zero width.
 */
export function barSlot(
  pointIndex: number,
  seriesIndex: number,
  pointCount: number,
  seriesCount: number,
  left: number,
  width: number,
  groupGap: number,
  seriesGap: number,
): BarSlot {
  const groups = Math.max(1, pointCount);
  const bars = Math.max(1, seriesCount);
  const groupWidth = width / groups;
  const inner = Math.max(0, groupWidth - groupGap);
  const barWidth = Math.max(0, (inner - seriesGap * (bars - 1)) / bars);
  const groupLeft = left + groupWidth * pointIndex + (groupWidth - inner) / 2;
  return { x: groupLeft + seriesIndex * (barWidth + seriesGap), width: barWidth };
}

/**
 * The index of the point group under horizontal position `x` on a bar chart
 * (the same equal split {@link barSlot} uses), or `undefined` outside the plot.
 */
export function groupAt(
  x: number,
  pointCount: number,
  left: number,
  width: number,
): number | undefined {
  if (pointCount <= 0 || width <= 0 || x < left || x > left + width) {
    return undefined;
  }
  return Math.min(pointCount - 1, Math.floor(((x - left) / width) * pointCount));
}

/**
 * The index of the line-chart point nearest horizontal position `x`, or
 * `undefined` for a chart with no points or a position farther than
 * `maxDistance` from every point.
 */
export function nearestLinePoint(
  x: number,
  pointCount: number,
  left: number,
  width: number,
  maxDistance: number,
): number | undefined {
  if (pointCount <= 0) {
    return undefined;
  }
  let best: number | undefined;
  let bestDistance = Infinity;
  for (let index = 0; index < pointCount; index += 1) {
    const distance = Math.abs(lineX(index, pointCount, left, width) - x);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  }
  return bestDistance <= maxDistance ? best : undefined;
}

/**
 * Adds `value` to a fixed-length series in place and returns the new write
 * head. `'shift'` drops the oldest point and appends the new one at the end,
 * so the head stays 0; `'circular'` overwrites the oldest point where the
 * head is and moves the head on, so the data never moves. Mirrors
 * `lv_chart_set_next_value`.
 */
export function appendValue(
  values: ChartValue[],
  head: number,
  value: ChartValue,
  mode: ChartUpdateMode,
): number {
  if (values.length === 0) {
    return 0;
  }
  if (mode === 'shift') {
    values.shift();
    values.push(value);
    return 0;
  }
  values[head % values.length] = value;
  return (head + 1) % values.length;
}

/** The value at plot position `index` of a series whose circular write head is `head`, oldest first. */
export function orderedIndex(index: number, head: number, count: number): number {
  if (count <= 0) {
    return 0;
  }
  return (((index + head) % count) + count) % count;
}

/** Resizes `values` to `count` points, trimming from the end or padding with gaps. */
export function resizeValues(values: readonly ChartValue[], count: number): ChartValue[] {
  const length = Math.max(0, Math.floor(count));
  const resized = values.slice(0, length);
  while (resized.length < length) {
    resized.push(null);
  }
  return resized;
}

/**
 * Splits a series into runs of consecutive real values, so a line can be
 * drawn as separate strokes either side of a gap. Each point keeps its index.
 */
export function splitRuns(
  values: readonly ChartValue[],
): readonly (readonly { readonly index: number; readonly value: number }[])[] {
  const runs: { index: number; value: number }[][] = [];
  let current: { index: number; value: number }[] = [];
  values.forEach((value, index) => {
    if (value === null || Number.isNaN(value)) {
      if (current.length > 0) {
        runs.push(current);
        current = [];
      }
      return;
    }
    current.push({ index, value });
  });
  if (current.length > 0) {
    runs.push(current);
  }
  return runs;
}
