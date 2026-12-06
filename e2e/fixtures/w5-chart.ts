import { Canvas, Chart, createSimulator } from '@lvgl-simulator';

declare global {
  interface Window {
    __ready?: boolean;
    __w5Chart?: { bars: Chart; line: Chart };
  }
}

const container = document.querySelector<HTMLDivElement>('#app');
if (!container) {
  throw new Error('Missing #app container element in e2e/fixtures/w5-chart.html.');
}

const simulator = createSimulator(container, { width: 360, height: 760 });

// Line chart: two series, one with a gap.
const line = new Chart({ x: 12, y: 12, width: 336, height: 160, pointCount: 8 });
line.addSeries({ color: '#f44336', values: [10, 35, 20, 60, 45, 80, 55, 90] });
line.addSeries({ color: '#2196f3', values: [70, 50, null, 30, 40, 20, 35, 15] });

// Bar chart: two series, negative range.
const bars = new Chart({
  x: 12,
  y: 188,
  width: 336,
  height: 160,
  chartType: 'bar',
  pointCount: 5,
  yMin: -50,
  yMax: 100,
  horizontalDivisions: 4,
  verticalDivisions: 0,
});
bars.addSeries({ color: '#4caf50', values: [40, 80, -20, 60, 100] });
bars.addSeries({ color: '#ff9800', values: [-30, 20, 50, -10, 70] });

// Scatter chart.
const scatter = new Chart({
  x: 12,
  y: 364,
  width: 336,
  height: 160,
  chartType: 'scatter',
  pointCount: 12,
  pointRadius: 5,
});
const dots = scatter.addSeries({ color: '#9c27b0' });
for (let step = 0; step < 12; step += 1) {
  scatter.setNextPoint(dots, step * 9, 50 + 40 * Math.sin(step / 2));
}

// Canvas: shapes, a line, an arc and text drawn from code.
const canvas = new Canvas({
  x: 12,
  y: 540,
  width: 336,
  height: 200,
  backgroundColor: '#fafafa',
});
canvas.fillRect(16, 16, 80, 50, { color: '#2196f3', radius: 8 });
canvas.strokeRect(112, 16, 80, 50, { color: '#f44336', width: 3 });
canvas.fillCircle(240, 41, 25, { color: '#4caf50' });
canvas.drawLine(16, 100, 320, 100, { color: '#000000', width: 4, rounded: true });
canvas.drawArc(70, 150, 30, 0, 270, { color: '#9c27b0', width: 6, rounded: true });
canvas.drawText('Drawn from code', 140, 150, { color: '#333333', fontSize: 18 });
canvas.setPixel(300, 180, '#ff0000');

[line, bars, scatter, canvas].forEach((object) => simulator.screen.addChild(object));
window.__w5Chart = { bars, line };

// The first frame measures text with an estimate; the second uses the real font.
simulator.renderOnce();
simulator.renderOnce();
window.__ready = true;
