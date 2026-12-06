import { describe, expect, it, vi } from 'vitest';
import { createFakeCanvasContext } from '../testing/fakeCanvasContext.js';
import { CHART_SERIES_COLORS, Chart, type ChartOptions } from './Chart.js';

/** A 200 by 100 chart at the origin: border 1 plus padding 8 makes the plot (9, 9, 182, 82). */
function makeChart(options: Partial<ChartOptions> = {}): Chart {
  return new Chart({ x: 0, y: 0, width: 200, height: 100, ...options });
}

describe('Chart setup', () => {
  it('has line-chart defaults and an inset plot area', () => {
    const chart = makeChart();
    expect(chart).toMatchObject({
      chartType: 'line',
      pointCount: 10,
      yMin: 0,
      yMax: 100,
      horizontalDivisions: 3,
      verticalDivisions: 5,
      updateMode: 'shift',
    });
    expect(chart.plotRect).toEqual({ x: 9, y: 9, width: 182, height: 82 });
    expect(chart.series).toHaveLength(0);
  });

  it('never gives the plot negative size', () => {
    expect(makeChart({ width: 10, height: 10 }).plotRect).toMatchObject({ width: 0, height: 0 });
  });

  it('adds series with rotating colors, padded with gaps', () => {
    const chart = makeChart({ pointCount: 3 });
    const first = chart.addSeries();
    const second = chart.addSeries({ color: '#123456', values: [5] });
    expect(first.color).toBe(CHART_SERIES_COLORS[0]);
    expect(first.values).toEqual([null, null, null]);
    expect(second.color).toBe('#123456');
    expect(second.values).toEqual([5, null, null]);
    expect(chart.series).toEqual([first, second]);
  });

  it('removes only its own series', () => {
    const chart = makeChart();
    const series = chart.addSeries();
    expect(chart.removeSeries(series)).toBe(true);
    expect(chart.removeSeries(series)).toBe(false);
    expect(chart.series).toHaveLength(0);
  });
});

describe('Chart data', () => {
  it('sets values, padding or trimming to the point count', () => {
    const chart = makeChart({ pointCount: 3 });
    const series = chart.addSeries();
    chart.setValues(series, [1, 2, 3, 4]);
    expect(series.values).toEqual([1, 2, 3]);
    chart.setValues(series, [9]);
    expect(series.values).toEqual([9, null, null]);
  });

  it('sets one value and ignores a bad index', () => {
    const chart = makeChart({ pointCount: 3 });
    const series = chart.addSeries();
    chart.setValueAt(series, 1, 50);
    chart.setValueAt(series, 3, 60);
    chart.setValueAt(series, -1, 70);
    expect(series.values).toEqual([null, 50, null]);
  });

  it('shifts new values in by default', () => {
    const chart = makeChart({ pointCount: 3 });
    const series = chart.addSeries({ values: [1, 2, 3] });
    chart.setNextValue(series, 4);
    expect(series.values).toEqual([2, 3, 4]);
  });

  it('overwrites the oldest value in circular mode', () => {
    const chart = makeChart({ pointCount: 3, updateMode: 'circular' });
    const series = chart.addSeries({ values: [1, 2, 3] });
    chart.setNextValue(series, 4);
    expect(series.values).toEqual([4, 2, 3]);
    expect(series.head).toBe(1);
  });

  it('keeps scatter x and y in step', () => {
    const chart = makeChart({ chartType: 'scatter', pointCount: 2 });
    const series = chart.addSeries();
    chart.setNextPoint(series, 10, 20);
    chart.setNextPoint(series, 30, 40);
    chart.setNextPoint(series, 50, 60);
    expect(series.xValues).toEqual([30, 50]);
    expect(series.values).toEqual([40, 60]);
  });

  it('resizes every series when the point count changes', () => {
    const chart = makeChart({ pointCount: 2 });
    const series = chart.addSeries({ values: [1, 2] });
    chart.setPointCount(4);
    expect(series.values).toEqual([1, 2, null, null]);
    chart.setPointCount(1);
    expect(series.values).toEqual([1]);
    expect(chart.pointCount).toBe(1);
  });

  it('sets the ranges', () => {
    const chart = makeChart();
    chart.setYRange(-10, 10);
    chart.setXRange(5, 15);
    expect(chart).toMatchObject({ yMin: -10, yMax: 10, xMin: 5, xMax: 15 });
  });
});

describe('Chart painting', () => {
  it('draws division lines across the plot', () => {
    const chart = makeChart({ horizontalDivisions: 2, verticalDivisions: 2 });
    const context = createFakeCanvasContext();
    chart.render(context);
    expect(context.moveTo).toHaveBeenCalledWith(9, 9);
    expect(context.lineTo).toHaveBeenCalledWith(191, 9);
    expect(context.moveTo).toHaveBeenCalledWith(9, 91);
    expect(context.moveTo).toHaveBeenCalledWith(191, 9);
    expect(context.lineTo).toHaveBeenCalledWith(191, 91);
  });

  it('strokes a line series between its points and dots each one', () => {
    const chart = makeChart({ pointCount: 3, horizontalDivisions: 0, verticalDivisions: 0 });
    const series = chart.addSeries({ color: '#ff0000', values: [0, 100, 50] });
    const context = createFakeCanvasContext();
    chart.render(context);
    expect(context.moveTo).toHaveBeenCalledWith(9, 91);
    expect(context.lineTo).toHaveBeenNthCalledWith(1, 100, 9);
    expect(context.lineTo).toHaveBeenNthCalledWith(2, 191, 50);
    expect(context.arc).toHaveBeenCalledTimes(3);
    expect(context.arc).toHaveBeenCalledWith(9, 91, 4, 0, Math.PI * 2);
    expect(series.color).toBe('#ff0000');
  });

  it('breaks the line at gaps and skips lone points', () => {
    const chart = makeChart({
      pointCount: 5,
      pointRadius: 0,
      horizontalDivisions: 0,
      verticalDivisions: 0,
    });
    chart.addSeries({ values: [10, 20, null, 40, null] });
    const context = createFakeCanvasContext();
    chart.render(context);
    // One run of two points joins index 0 and 1; the lone point at index 3 (x 145.5) draws no stroke.
    const lineXs = (context.lineTo as ReturnType<typeof vi.fn>).mock.calls.map((call) => call[0]);
    expect(lineXs).toContain(54.5);
    expect(lineXs).not.toContain(145.5);
    expect(context.arc).not.toHaveBeenCalled();
  });

  it('draws a circular series oldest first', () => {
    const chart = makeChart({
      pointCount: 3,
      pointRadius: 0,
      updateMode: 'circular',
      horizontalDivisions: 0,
      verticalDivisions: 0,
    });
    const series = chart.addSeries({ values: [1, 2, 3] });
    chart.setNextValue(series, 100); // [100, 2, 3] with the oldest now at index 1.
    const context = createFakeCanvasContext();
    chart.render(context);
    // Oldest first is 2, 3, 100: the last point is the newest and sits at the very top.
    expect(context.lineTo).toHaveBeenLastCalledWith(191, 9);
  });

  it('fills bars from the baseline and groups series side by side', () => {
    const chart = makeChart({
      chartType: 'bar',
      pointCount: 2,
      groupGap: 0,
      seriesGap: 0,
      horizontalDivisions: 0,
      verticalDivisions: 0,
    });
    chart.addSeries({ values: [100, 50] });
    chart.addSeries({ values: [0, 100] });
    const context = createFakeCanvasContext();
    chart.render(context);
    // Plot 182 wide, two groups of 91, two bars of 45.5 each. Series one, group one is full height.
    expect(context.fillRect).toHaveBeenCalledWith(9, 9, 45.5, 82);
    // Series one, group two is half height, sitting on the baseline.
    expect(context.fillRect).toHaveBeenCalledWith(100, 50, 45.5, 41);
    // Series two, group one is zero height.
    expect(context.fillRect).toHaveBeenCalledWith(54.5, 91, 45.5, 0);
  });

  it('rises negative bars from zero when the range spans it', () => {
    const chart = makeChart({
      chartType: 'bar',
      pointCount: 1,
      yMin: -100,
      yMax: 100,
      groupGap: 0,
      horizontalDivisions: 0,
      verticalDivisions: 0,
    });
    chart.addSeries({ values: [-50] });
    const context = createFakeCanvasContext();
    chart.render(context);
    // Zero is mid-plot at y 50; -50 is a quarter of the plot below it.
    expect(context.fillRect).toHaveBeenCalledWith(9, 50, 182, 20.5);
  });

  it('draws scatter points at their x and y', () => {
    const chart = makeChart({
      chartType: 'scatter',
      pointCount: 2,
      pointRadius: 3,
      horizontalDivisions: 0,
      verticalDivisions: 0,
    });
    const series = chart.addSeries();
    chart.setNextPoint(series, 0, 0);
    chart.setNextPoint(series, 100, 100);
    const context = createFakeCanvasContext();
    chart.render(context);
    expect(context.arc).toHaveBeenCalledWith(9, 91, 3, 0, Math.PI * 2);
    expect(context.arc).toHaveBeenCalledWith(191, 9, 3, 0, Math.PI * 2);
  });

  it('leaves hidden series out and keeps their data', () => {
    const chart = makeChart({ horizontalDivisions: 0, verticalDivisions: 0 });
    const series = chart.addSeries({ values: [1, 2, 3] });
    series.hidden = true;
    const context = createFakeCanvasContext();
    chart.render(context);
    expect(context.arc).not.toHaveBeenCalled();
    expect(series.values.slice(0, 3)).toEqual([1, 2, 3]);
  });

  it('clips to the chart', () => {
    const chart = makeChart();
    const context = createFakeCanvasContext();
    chart.render(context);
    expect(context.clip).toHaveBeenCalled();
  });
});

describe('Chart pointer', () => {
  it('finds the bar group under a position', () => {
    const chart = makeChart({ chartType: 'bar', pointCount: 4 });
    expect(chart.pointAt(10, 50)).toBe(0);
    expect(chart.pointAt(190, 50)).toBe(3);
    expect(chart.pointAt(2, 50)).toBeUndefined();
  });

  it('finds the line point nearest a position', () => {
    const chart = makeChart({ pointCount: 5 });
    expect(chart.pointAt(100, 50)).toBe(2);
    expect(chart.pointAt(130, 50)).toBeUndefined();
  });

  it('finds the nearest scatter point in two dimensions', () => {
    const chart = makeChart({ chartType: 'scatter', pointCount: 2 });
    const series = chart.addSeries();
    chart.setNextPoint(series, 0, 0);
    chart.setNextPoint(series, 100, 100);
    expect(chart.pointAt(191, 10)).toBe(1);
    expect(chart.pointAt(100, 50)).toBeUndefined();
  });

  it('rejects an unknown position', () => {
    expect(makeChart().pointAt(Number.NaN, 0)).toBeUndefined();
  });

  it('records the pressed point from the pointer', () => {
    const chart = makeChart({ pointCount: 5 });
    const listener = vi.fn();
    chart.addEventListener('pressed', listener);
    chart.lastPointer = { x: 100, y: 50 };
    chart.dispatchEvent('pressed');
    expect(chart.pressedPoint).toBe(2);
    expect(listener).toHaveBeenCalled();
  });
});
