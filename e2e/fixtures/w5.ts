import { Calendar, Table, createSimulator } from '@lvgl-simulator';

declare global {
  interface Window {
    __ready?: boolean;
  }
}

const container = document.querySelector<HTMLDivElement>('#app');
if (!container) {
  throw new Error('Missing #app container element in e2e/fixtures/w5.html.');
}

const simulator = createSimulator(container, { width: 360, height: 740 });

// Table: a header row, a merged cell, a wrapped cell, a cropped cell and a selected cell.
const table = new Table({
  x: 12,
  y: 12,
  width: 336,
  height: 170,
  columnWidths: [150, 80, 106],
  headerRows: 1,
  cells: [
    ['Item', 'Qty', 'Price'],
    ['Apple', '3', '$1.20'],
    ['Banana bread with walnuts and honey', '12', '$24.00'],
    ['A merged cell across all the columns', '', ''],
    ['Cropped: this text is far too long for its cell', '1', '$0.50'],
  ],
});
table.setCellFlags(3, 0, { mergeRight: true });
table.setCellFlags(3, 1, { mergeRight: true });
table.setCellFlags(4, 0, { crop: true });
table.selectCell(1, 1);
simulator.screen.addChild(table);

// Calendar with an arrow header: today ringed, a selected day, highlighted days, Monday first.
const arrows = new Calendar({
  x: 12,
  y: 196,
  width: 336,
  height: 260,
  today: { year: 2026, month: 11, day: 22 },
  selected: { year: 2026, month: 11, day: 11 },
  highlighted: [
    { year: 2026, month: 11, day: 5 },
    { year: 2026, month: 11, day: 18 },
    { year: 2026, month: 11, day: 27 },
  ],
  firstDayOfWeek: 1,
});
simulator.screen.addChild(arrows);

// Calendar with month and year dropdowns, showing a leap-year February.
const dropdowns = new Calendar({
  x: 12,
  y: 472,
  width: 336,
  height: 260,
  header: 'dropdown',
  year: 2024,
  month: 2,
  selected: { year: 2024, month: 2, day: 29 },
});
simulator.screen.addChild(dropdowns);

// The first frame measures text with an estimate; the second uses the real font.
simulator.renderOnce();
simulator.renderOnce();
window.__ready = true;
