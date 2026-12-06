import { LvObject, type LvObjectOptions } from '../core/LvObject.js';
import { paintBackgroundAndBorder } from '../rendering/box.js';
import { mergeStyle } from '../style/Style.js';
import { defaultTheme } from '../theme/defaultTheme.js';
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
  type ChartRect,
  type ChartUpdateMode,
  type ChartValue,
} from './chartMath.js';

/** What a {@link Chart} draws, mirroring `lv_chart_type_t` (without `LV_CHART_TYPE_NONE`). */
export type ChartType = 'line' | 'bar' | 'scatter';

/** The colors new series take in turn, like LVGL's palette picks for its examples. */
export const CHART_SERIES_COLORS: readonly string[] = [
  '#f44336',
  '#2196f3',
  '#4caf50',
  '#ff9800',
  '#9c27b0',
  '#00bcd4',
];

/** One data series of a {@link Chart}, mirroring `lv_chart_series_t`. Change data through the chart's methods. */
export interface ChartSeries {
  /** Stroke color (line, scatter) or fill color (bar). */
  color: string;
  /** Whether the series is left out of the drawing; its data is kept. Mirrors `lv_chart_hide_series`. */
  hidden: boolean;
  /** The y values, `null` for a gap. */
  readonly values: ChartValue[];
  /** The x values of a scatter series, parallel to `values`. Unused by line and bar charts. */
  readonly xValues: ChartValue[];
  /** Where the next value goes in `'circular'` update mode, and so the oldest point. */
  head: number;
}

/** Options for {@link Chart.addSeries}. */
export interface ChartSeriesOptions {
  /** Defaults to the next of {@link CHART_SERIES_COLORS}. */
  readonly color?: string;
  /** Starting y values; padded or trimmed to the chart's point count. */
  readonly values?: readonly ChartValue[];
}

export interface ChartOptions extends LvObjectOptions {
  /** Line, bar or scatter (default `'line'`). */
  readonly chartType?: ChartType;
  /** Points per series (default 10). Mirrors `lv_chart_set_point_count`. */
  readonly pointCount?: number;
  /** Bottom of the y range (default 0). */
  readonly yMin?: number;
  /** Top of the y range (default 100). */
  readonly yMax?: number;
  /** Left of the x range of a scatter chart (default 0). */
  readonly xMin?: number;
  /** Right of the x range of a scatter chart (default 100). */
  readonly xMax?: number;
  /** Horizontal division lines, edges included (default 3). Mirrors `lv_chart_set_div_line_count`. */
  readonly horizontalDivisions?: number;
  /** Vertical division lines, edges included (default 5). */
  readonly verticalDivisions?: number;
  /** `'shift'` (default) or `'circular'`. Mirrors `lv_chart_set_update_mode`. */
  readonly updateMode?: ChartUpdateMode;
  /** Line thickness in pixels (default 2). */
  readonly lineWidth?: number;
  /** Radius of the dots on a line or scatter chart; 0 draws none (default 4). */
  readonly pointRadius?: number;
  /** Empty space between groups of bars in pixels (default 8). */
  readonly groupGap?: number;
  /** Empty space between the bars of one group in pixels (default 2). */
  readonly seriesGap?: number;
  /** Color of the division lines (default the theme's border color). */
  readonly divisionColor?: string;
  /** Thickness of the division lines (default 1). */
  readonly divisionWidth?: number;
}

/** Padding inside a chart's border before the plot area starts, in pixels. */
const PLOT_PADDING = 8;

/**
 * Plots data series as lines, bars or scatter points, mirroring LVGL's
 * `lv_chart`. Series hold a fixed number of values; add data with
 * {@link setNextValue} (a scrolling or circular feed) or set it directly with
 * {@link setValues} and {@link setValueAt}. A `null` value leaves a gap. The
 * y axis runs over `[yMin, yMax]` and values outside it are clipped.
 */
export class Chart extends LvObject {
  chartType: ChartType;
  yMin: number;
  yMax: number;
  xMin: number;
  xMax: number;
  horizontalDivisions: number;
  verticalDivisions: number;
  updateMode: ChartUpdateMode;
  lineWidth: number;
  pointRadius: number;
  groupGap: number;
  seriesGap: number;
  divisionColor: string;
  divisionWidth: number;
  /** The point index the pointer last pressed, or `undefined` if it has pressed none. */
  pressedPoint: number | undefined;

  private readonly seriesList: ChartSeries[] = [];
  private pointTotal: number;
  private colorCursor = 0;

  /** Creates an empty chart; add series with {@link addSeries}. */
  constructor(options: ChartOptions) {
    super({
      ...options,
      style: {
        base: mergeStyle(
          {
            bgColor: defaultTheme.backgroundColor,
            borderColor: defaultTheme.borderColor,
            borderWidth: 1,
            radius: 4,
          },
          options.style?.base,
        ),
        states: options.style?.states,
      },
    });
    this.chartType = options.chartType ?? 'line';
    this.pointTotal = Math.max(1, Math.floor(options.pointCount ?? 10));
    this.yMin = options.yMin ?? 0;
    this.yMax = options.yMax ?? 100;
    this.xMin = options.xMin ?? 0;
    this.xMax = options.xMax ?? 100;
    this.horizontalDivisions = options.horizontalDivisions ?? 3;
    this.verticalDivisions = options.verticalDivisions ?? 5;
    this.updateMode = options.updateMode ?? 'shift';
    this.lineWidth = options.lineWidth ?? 2;
    this.pointRadius = options.pointRadius ?? 4;
    this.groupGap = options.groupGap ?? 8;
    this.seriesGap = options.seriesGap ?? 2;
    this.divisionColor = options.divisionColor ?? defaultTheme.borderColor;
    this.divisionWidth = options.divisionWidth ?? 1;
    this.addEventListener('pressed', () => {
      this.pressedPoint = this.pointAt(this.lastPointer?.x ?? NaN, this.lastPointer?.y ?? NaN);
    });
  }

  /** How many points each series holds. */
  get pointCount(): number {
    return this.pointTotal;
  }

  /** The series, in the order they were added. */
  get series(): readonly ChartSeries[] {
    return this.seriesList;
  }

  /** The area the data is plotted in: the chart inside its border and padding. */
  get plotRect(): ChartRect {
    const border = this.resolvedStyle.borderWidth ?? 0;
    const inset = border + PLOT_PADDING;
    return {
      x: inset,
      y: inset,
      width: Math.max(0, this.width - inset * 2),
      height: Math.max(0, this.height - inset * 2),
    };
  }

  /** Adds a series of gaps (or `options.values`) and returns it. Mirrors `lv_chart_add_series`. */
  addSeries(options: ChartSeriesOptions = {}): ChartSeries {
    const color =
      options.color ?? CHART_SERIES_COLORS[this.colorCursor % CHART_SERIES_COLORS.length];
    this.colorCursor += 1;
    const series: ChartSeries = {
      color: color ?? '#2196f3',
      hidden: false,
      values: resizeValues(options.values ?? [], this.pointTotal),
      xValues: resizeValues([], this.pointTotal),
      head: 0,
    };
    this.seriesList.push(series);
    return series;
  }

  /** Removes a series; returns whether it belonged to this chart. Mirrors `lv_chart_remove_series`. */
  removeSeries(series: ChartSeries): boolean {
    const index = this.seriesList.indexOf(series);
    if (index < 0) {
      return false;
    }
    this.seriesList.splice(index, 1);
    return true;
  }

  /** Changes the number of points in every series, trimming old ones or padding with gaps. */
  setPointCount(count: number): void {
    this.pointTotal = Math.max(1, Math.floor(count));
    for (const series of this.seriesList) {
      this.replaceContents(
        series,
        resizeValues(series.values, this.pointTotal),
        resizeValues(series.xValues, this.pointTotal),
      );
      series.head = 0;
    }
  }

  /** Sets the y range. Mirrors `lv_chart_set_axis_range`. */
  setYRange(min: number, max: number): void {
    this.yMin = min;
    this.yMax = max;
  }

  /** Sets the x range used by scatter charts. */
  setXRange(min: number, max: number): void {
    this.xMin = min;
    this.xMax = max;
  }

  /** Replaces all of a series' y values, padded or trimmed to the point count. Mirrors `lv_chart_set_series_values`. */
  setValues(series: ChartSeries, values: readonly ChartValue[]): void {
    this.replaceContents(series, resizeValues(values, this.pointTotal), series.xValues);
    series.head = 0;
  }

  /** Sets one y value; a no-op for an index outside the series. Mirrors `lv_chart_set_series_value_by_id`. */
  setValueAt(series: ChartSeries, index: number, value: ChartValue): void {
    if (index >= 0 && index < series.values.length) {
      series.values[index] = value;
    }
  }

  /**
   * Appends a y value, dropping the oldest in `'shift'` mode or overwriting it
   * in `'circular'` mode. Mirrors `lv_chart_set_next_value`.
   */
  setNextValue(series: ChartSeries, value: ChartValue): void {
    series.head = appendValue(series.values, series.head, value, this.updateMode);
  }

  /** Appends an `(x, y)` point to a scatter series. Mirrors `lv_chart_set_next_value2`. */
  setNextPoint(series: ChartSeries, x: number, y: ChartValue): void {
    const head = series.head;
    appendValue(series.xValues, head, x, this.updateMode);
    series.head = appendValue(series.values, head, y, this.updateMode);
  }

  /**
   * The point index at local position `(x, y)`: the bar group under `x`, the
   * line point nearest `x`, or the scatter point nearest `(x, y)`. `undefined`
   * when there is none.
   */
  pointAt(x: number, y: number): number | undefined {
    if (Number.isNaN(x) || Number.isNaN(y)) {
      return undefined;
    }
    const plot = this.plotRect;
    if (this.chartType === 'bar') {
      return groupAt(x - plot.x, this.pointTotal, 0, plot.width);
    }
    if (this.chartType === 'line') {
      return nearestLinePoint(
        x - plot.x,
        this.pointTotal,
        0,
        plot.width,
        Math.max(10, this.pointRadius * 2),
      );
    }
    let best: number | undefined;
    let bestDistance = Math.max(10, this.pointRadius * 2);
    for (const series of this.seriesList) {
      if (series.hidden) {
        continue;
      }
      series.values.forEach((value, index) => {
        const pointX = series.xValues[index];
        if (value === null || pointX === null || pointX === undefined) {
          return;
        }
        const dx = plot.x + valueToX(pointX, this.xMin, this.xMax, 0, plot.width) - x;
        const dy = plot.y + valueToY(value, this.yMin, this.yMax, 0, plot.height) - y;
        const distance = Math.hypot(dx, dy);
        if (distance <= bestDistance) {
          best = index;
          bestDistance = distance;
        }
      });
    }
    return best;
  }

  /** Swaps a series' arrays' contents in place, keeping the same array objects. */
  private replaceContents(series: ChartSeries, values: ChartValue[], xValues: ChartValue[]): void {
    series.values.splice(0, series.values.length, ...values);
    series.xValues.splice(0, series.xValues.length, ...xValues);
  }

  /** Paints the background, division lines, then each visible series. */
  protected override paintSelf(context: CanvasRenderingContext2D): void {
    const { x, y } = this.getAbsolutePosition();
    paintBackgroundAndBorder(context, x, y, this.width, this.height, this.resolvedStyle);
    const plot = this.plotRect;
    if (plot.width <= 0 || plot.height <= 0) {
      return;
    }
    const left = x + plot.x;
    const top = y + plot.y;
    context.save();
    context.beginPath();
    context.rect(x, y, this.width, this.height);
    context.clip();
    this.paintDivisions(context, left, top, plot);
    for (const series of this.seriesList) {
      if (!series.hidden) {
        this.paintSeries(context, series, left, top, plot);
      }
    }
    context.restore();
  }

  /** Draws the horizontal and vertical division lines. */
  private paintDivisions(
    context: CanvasRenderingContext2D,
    left: number,
    top: number,
    plot: ChartRect,
  ): void {
    context.strokeStyle = this.divisionColor;
    context.lineWidth = this.divisionWidth;
    context.beginPath();
    for (const offset of divisionPositions(this.horizontalDivisions, top, plot.height)) {
      context.moveTo(left, offset);
      context.lineTo(left + plot.width, offset);
    }
    for (const offset of divisionPositions(this.verticalDivisions, left, plot.width)) {
      context.moveTo(offset, top);
      context.lineTo(offset, top + plot.height);
    }
    context.stroke();
  }

  /** Draws one series in the chart's type. */
  private paintSeries(
    context: CanvasRenderingContext2D,
    series: ChartSeries,
    left: number,
    top: number,
    plot: ChartRect,
  ): void {
    const count = series.values.length;
    const ordered = Array.from(
      { length: count },
      (_, index) => series.values[orderedIndex(index, series.head, count)] ?? null,
    );
    if (this.chartType === 'bar') {
      this.paintBars(context, series, ordered, left, top, plot);
    } else if (this.chartType === 'line') {
      this.paintLine(context, series, ordered, left, top, plot);
    } else {
      this.paintScatter(context, series, left, top, plot);
    }
  }

  /** Draws a line series as strokes either side of any gaps, with a dot on each point. */
  private paintLine(
    context: CanvasRenderingContext2D,
    series: ChartSeries,
    ordered: readonly ChartValue[],
    left: number,
    top: number,
    plot: ChartRect,
  ): void {
    const count = ordered.length;
    const toX = (index: number): number => lineX(index, count, left, plot.width);
    const toY = (value: number): number => valueToY(value, this.yMin, this.yMax, top, plot.height);
    context.strokeStyle = series.color;
    context.lineWidth = this.lineWidth;
    context.lineJoin = 'round';
    for (const run of splitRuns(ordered)) {
      if (run.length < 2) {
        continue;
      }
      context.beginPath();
      run.forEach((point, step) => {
        if (step === 0) {
          context.moveTo(toX(point.index), toY(point.value));
        } else {
          context.lineTo(toX(point.index), toY(point.value));
        }
      });
      context.stroke();
    }
    if (this.pointRadius > 0) {
      context.fillStyle = series.color;
      for (const run of splitRuns(ordered)) {
        for (const point of run) {
          context.beginPath();
          context.arc(toX(point.index), toY(point.value), this.pointRadius, 0, Math.PI * 2);
          context.fill();
        }
      }
    }
  }

  /** Draws a bar series, each bar rising from the baseline (zero, clamped into the y range). */
  private paintBars(
    context: CanvasRenderingContext2D,
    series: ChartSeries,
    ordered: readonly ChartValue[],
    left: number,
    top: number,
    plot: ChartRect,
  ): void {
    const seriesIndex = this.seriesList.indexOf(series);
    const baseline = valueToY(
      Math.min(this.yMax, Math.max(this.yMin, 0)),
      this.yMin,
      this.yMax,
      top,
      plot.height,
    );
    context.fillStyle = series.color;
    ordered.forEach((value, index) => {
      if (value === null || Number.isNaN(value)) {
        return;
      }
      const slot = barSlot(
        index,
        seriesIndex,
        ordered.length,
        this.seriesList.length,
        left,
        plot.width,
        this.groupGap,
        this.seriesGap,
      );
      const barY = valueToY(value, this.yMin, this.yMax, top, plot.height);
      context.fillRect(slot.x, Math.min(barY, baseline), slot.width, Math.abs(baseline - barY));
    });
  }

  /** Draws a scatter series as dots at each `(x, y)`. */
  private paintScatter(
    context: CanvasRenderingContext2D,
    series: ChartSeries,
    left: number,
    top: number,
    plot: ChartRect,
  ): void {
    context.fillStyle = series.color;
    const radius = Math.max(1, this.pointRadius);
    series.values.forEach((value, index) => {
      const pointX = series.xValues[index];
      if (value === null || pointX === null || pointX === undefined) {
        return;
      }
      context.beginPath();
      context.arc(
        valueToX(pointX, this.xMin, this.xMax, left, plot.width),
        valueToY(value, this.yMin, this.yMax, top, plot.height),
        radius,
        0,
        Math.PI * 2,
      );
      context.fill();
    });
  }
}
