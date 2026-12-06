import {
  Calendar,
  Dropdown,
  Table,
  calendarGeometry,
  createSimulator,
  gridCellRect,
} from '@lvgl-simulator';

interface Point {
  x: number;
  y: number;
}

interface W5State {
  table: Table;
  calendar: Calendar;
  dropdownCalendar: Calendar;
  tableChanges: number;
  calendarChanges: number;
  /** The centre of table cell `(row, col)` in canvas coordinates, accounting for scrolling. */
  cellCentre(row: number, col: number): Point;
  /** The centre of day cell `(row, column)` of `target` in canvas coordinates. */
  dayCentre(target: Calendar, row: number, column: number): Point;
  /** The centre of the dropdown child at `index` of `target`. */
  dropdownCentre(target: Calendar, index: number): Point;
  /** The centre of option row `optionIndex` in the open list of dropdown `dropdownIndex` of `target`. */
  optionCentre(target: Calendar, dropdownIndex: number, optionIndex: number): Point;
  /** Paints a frame, so layout is up to date before a test reads positions. */
  render(): void;
}

declare global {
  interface Window {
    __w5?: W5State;
  }
}

const container = document.querySelector<HTMLDivElement>('#app');
if (!container) {
  throw new Error('Missing #app container element in e2e/fixtures/w5-input.html.');
}

const simulator = createSimulator(container, { width: 400, height: 680 });

const table = new Table({
  x: 10,
  y: 10,
  width: 300,
  height: 120,
  columnWidths: [120, 90, 90],
  headerRows: 1,
});
table.setCell(0, 0, 'Item');
table.setCell(0, 1, 'Qty');
table.setCell(0, 2, 'Price');
for (let row = 1; row <= 14; row += 1) {
  table.setCell(row, 0, `Item ${row}`);
  table.setCell(row, 1, String(row * 2));
  table.setCell(row, 2, `$${row}.00`);
}

const calendar = new Calendar({
  x: 10,
  y: 150,
  width: 210,
  height: 260,
  today: { year: 2026, month: 11, day: 22 },
});
const dropdownCalendar = new Calendar({
  x: 10,
  y: 430,
  width: 300,
  height: 240,
  header: 'dropdown',
  year: 2026,
  month: 11,
});
[table, calendar, dropdownCalendar].forEach((object) => simulator.screen.addChild(object));
simulator.focusGroup.add(calendar);

const state: W5State = {
  table,
  calendar,
  dropdownCalendar,
  tableChanges: 0,
  calendarChanges: 0,
  cellCentre(row: number, col: number): Point {
    simulator.renderOnce();
    const rect = table.cellRect(row, col);
    if (!rect) {
      throw new Error(`No cell at row ${row}, column ${col}.`);
    }
    const origin = table.getAbsolutePosition();
    return {
      x: origin.x + rect.x - table.scrollX + rect.width / 2,
      y: origin.y + rect.y - table.scrollY + rect.height / 2,
    };
  },
  dayCentre(target: Calendar, row: number, column: number): Point {
    const origin = target.getAbsolutePosition();
    const geometry = calendarGeometry(
      target.width,
      target.height,
      target.headerHeight,
      target.weekdayHeight,
    );
    const cell = gridCellRect(geometry.grid, row, column);
    return { x: origin.x + cell.x + cell.width / 2, y: origin.y + cell.y + cell.height / 2 };
  },
  dropdownCentre(target: Calendar, index: number): Point {
    simulator.renderOnce();
    const dropdown = target.children[index] as Dropdown;
    const origin = dropdown.getAbsolutePosition();
    return { x: origin.x + dropdown.width / 2, y: origin.y + dropdown.height / 2 };
  },
  optionCentre(target: Calendar, dropdownIndex: number, optionIndex: number): Point {
    simulator.renderOnce();
    const dropdown = target.children[dropdownIndex] as Dropdown;
    const row = dropdown.optionRow(optionIndex);
    if (!row) {
      throw new Error(`No option ${optionIndex}.`);
    }
    const origin = row.getAbsolutePosition();
    return { x: origin.x + row.width / 2, y: origin.y + row.height / 2 };
  },
  render(): void {
    simulator.renderOnce();
  },
};
table.addEventListener('valueChanged', () => {
  state.tableChanges += 1;
});
calendar.addEventListener('valueChanged', () => {
  state.calendarChanges += 1;
});
window.__w5 = state;

simulator.renderOnce();
simulator.renderOnce();
