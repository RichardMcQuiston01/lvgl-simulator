import { describe, expect, it, vi } from 'vitest';
import { createFakeCanvasContext } from '../testing/fakeCanvasContext.js';
import { defaultTheme } from '../theme/defaultTheme.js';
import { Table, type TableOptions } from './Table.js';
import { hitTest } from '../interaction/hitTest.js';

function table(options: Partial<TableOptions> = {}): Table {
  return new Table({
    width: 200,
    height: 120,
    cells: [
      ['Name', 'Qty'],
      ['Apple', '3'],
      ['Banana', '12'],
    ],
    columnWidths: [120, 60],
    ...options,
  });
}

/** Presses, releases and clicks the table's body at `(x, y)` in content coordinates, as the pointer controller does. */
function tap(target: Table, x: number, y: number): void {
  const body = target.children[0];
  if (!body) {
    throw new Error('missing body');
  }
  body.lastPointer = { x, y };
  body.dispatchEvent('pressed');
  body.dispatchEvent('released');
  body.dispatchEvent('clicked');
}

describe('Table cells', () => {
  it('has the size and text it was given', () => {
    const view = table();
    expect(view.rowCount).toBe(3);
    expect(view.columnCount).toBe(2);
    expect(view.cell(1, 0)).toBe('Apple');
    expect(view.cell(9, 9)).toBeUndefined();
  });

  it('can be made from a row and column count, with empty cells', () => {
    const view = new Table({ width: 100, height: 50, rows: 2, columns: 3 });
    expect(view.rowCount).toBe(2);
    expect(view.columnCount).toBe(3);
    expect(view.cell(1, 2)).toBe('');
  });

  it('grows to include a cell that is set beyond its edge, keeping the rest', () => {
    const view = table();
    view.setCell(4, 3, 'far');
    expect(view.rowCount).toBe(5);
    expect(view.columnCount).toBe(4);
    expect(view.cell(4, 3)).toBe('far');
    expect(view.cell(1, 0)).toBe('Apple');
  });

  it('resizes, dropping cells that no longer fit', () => {
    const view = table();
    view.resize(1, 1);
    expect(view.rowCount).toBe(1);
    expect(view.cell(0, 1)).toBeUndefined();
    expect(view.columnWidth(1)).toBeUndefined();
  });

  it('gives columns a default width and lets you change one', () => {
    const view = new Table({ width: 100, height: 50, rows: 1, columns: 2 });
    expect(view.columnWidth(0)).toBe(100);
    view.setColumnWidth(1, 40);
    expect(view.columnWidth(1)).toBe(40);
    expect(view.contentWidth).toBe(140);
    view.setColumnWidth(9, 10);
    view.setColumnWidth(0, -5);
    expect(view.columnWidth(0)).toBe(0);
  });

  it('reads and sets cell flags', () => {
    const view = table();
    view.setCellFlags(0, 0, { crop: true });
    view.setCellFlags(0, 0, { mergeRight: true });
    expect(view.cellFlags(0, 0)).toEqual({ crop: true, mergeRight: true });
    expect(view.cellFlags(9, 9)).toEqual({});
  });
});

describe('Table layout', () => {
  it('makes rows at least the minimum height and sizes the content to the grid', () => {
    const view = table();
    view.render(createFakeCanvasContext());
    expect(view.rowHeights.every((height) => height >= view.minRowHeight)).toBe(true);
    expect(view.contentHeight).toBeCloseTo(
      view.rowHeights.reduce((sum, height) => sum + height, 0),
      5,
    );
    expect(view.children[0]).toMatchObject({ width: 180, height: view.contentHeight });
  });

  it('grows a row to fit wrapped text', () => {
    const view = table({ columnWidths: [60, 60] });
    view.setCell(1, 0, 'word '.repeat(20));
    view.render(createFakeCanvasContext());
    expect(view.rowHeights[1]).toBeGreaterThan(view.rowHeights[0] ?? 0);
  });

  it('keeps a cropped cell to one line', () => {
    const view = table({ columnWidths: [60, 60] });
    view.setCell(1, 0, 'word '.repeat(20));
    view.setCellFlags(1, 0, { crop: true });
    view.render(createFakeCanvasContext());
    expect(view.rowHeights[1]).toBe(view.rowHeights[0]);
  });

  it('lets a merged cell use the width of the columns it spans', () => {
    const view = table();
    view.setCellFlags(0, 0, { mergeRight: true });
    expect(view.cellRect(0, 0)).toMatchObject({ x: 0, width: 180 });
    expect(view.cellRect(0, 1)).toMatchObject({ x: 0, width: 180 });
    expect(view.cellRect(1, 1)).toMatchObject({ x: 120, width: 60 });
  });

  it('has no rectangle for a cell that does not exist', () => {
    expect(table().cellRect(9, 0)).toBeUndefined();
  });

  it('scrolls when the content is larger than the table', () => {
    const view = table({ height: 60 });
    view.render(createFakeCanvasContext());
    expect(view.isScrollable).toBe(true);
    expect(table({ height: 400 }).isScrollable).toBe(false);
  });
});

describe('Table selection', () => {
  it('selects the clicked cell and fires valueChanged', () => {
    const view = table();
    const listener = vi.fn();
    view.addEventListener('valueChanged', listener);
    view.render(createFakeCanvasContext());
    // Second column, second row.
    tap(view, 130, (view.rowHeights[0] ?? 0) + 5);
    expect(view.selectedCell).toEqual({ row: 1, col: 1 });
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('selects the owner of a merged cell when any part of it is clicked', () => {
    const view = table();
    view.setCellFlags(0, 0, { mergeRight: true });
    view.render(createFakeCanvasContext());
    tap(view, 150, 5);
    expect(view.selectedCell).toEqual({ row: 0, col: 0 });
  });

  it('does not select when the press ends on a different cell', () => {
    const view = table();
    view.render(createFakeCanvasContext());
    const body = view.children[0];
    body!.lastPointer = { x: 10, y: 5 };
    body!.dispatchEvent('pressed');
    body!.lastPointer = { x: 130, y: 5 };
    body!.dispatchEvent('clicked');
    expect(view.selectedCell).toBeUndefined();
  });

  it('does not select when the press turned into a scroll', () => {
    const view = table();
    view.render(createFakeCanvasContext());
    const body = view.children[0];
    body!.lastPointer = { x: 10, y: 5 };
    body!.dispatchEvent('pressed');
    body!.dispatchEvent('pressLost');
    body!.dispatchEvent('clicked');
    expect(view.selectedCell).toBeUndefined();
  });

  it('selects directly with selectCell, refusing a cell that does not exist', () => {
    const view = table();
    expect(view.selectCell(2, 1)).toBe(true);
    expect(view.selectedCell).toEqual({ row: 2, col: 1 });
    expect(view.selectCell(9, 9)).toBe(false);
  });

  it('forgets a selection that a resize removes', () => {
    const view = table();
    view.selectCell(2, 1);
    view.resize(1, 1);
    expect(view.selectedCell).toBeUndefined();
  });

  it('moves the selection with the arrow keys', () => {
    const view = table();
    view.dispatchEvent('key', { key: 'ArrowDown' });
    expect(view.selectedCell).toEqual({ row: 0, col: 0 });
    view.dispatchEvent('key', { key: 'ArrowDown' });
    view.dispatchEvent('key', { key: 'ArrowRight' });
    expect(view.selectedCell).toEqual({ row: 1, col: 1 });
    view.dispatchEvent('key', { key: 'ArrowRight' });
    expect(view.selectedCell).toEqual({ row: 1, col: 1 });
    view.dispatchEvent('key', { key: 'ArrowUp' });
    view.dispatchEvent('key', { key: 'ArrowUp' });
    expect(view.selectedCell).toEqual({ row: 0, col: 1 });
    view.dispatchEvent('key', { key: 'x' });
  });

  it('steps over a merged cell with the arrow keys', () => {
    const view = new Table({
      width: 300,
      height: 100,
      rows: 1,
      columns: 4,
      defaultColumnWidth: 50,
    });
    view.setCellFlags(0, 1, { mergeRight: true });
    view.selectCell(0, 0);
    view.dispatchEvent('key', { key: 'ArrowRight' });
    expect(view.selectedCell).toEqual({ row: 0, col: 1 });
    view.dispatchEvent('key', { key: 'ArrowRight' });
    expect(view.selectedCell).toEqual({ row: 0, col: 3 });
    view.dispatchEvent('key', { key: 'ArrowLeft' });
    expect(view.selectedCell).toEqual({ row: 0, col: 1 });
  });

  it('scrolls a selected cell into view', () => {
    const view = table({ height: 60 });
    view.render(createFakeCanvasContext());
    view.selectCell(2, 0);
    expect(view.scrollY).toBeGreaterThan(0);
  });

  it('ignores keys on an empty table', () => {
    const view = new Table({ width: 100, height: 50 });
    view.dispatchEvent('key', { key: 'ArrowDown' });
    expect(view.selectedCell).toBeUndefined();
  });

  it('is what a click on a cell hits', () => {
    const view = table();
    view.render(createFakeCanvasContext());
    expect(hitTest(view, 10, 10)).toBe(view.children[0]);
  });
});

describe('Table painting', () => {
  it('paints each cell text', () => {
    const context = createFakeCanvasContext();
    table().render(context);
    const painted = vi.mocked(context.fillText).mock.calls.map((call) => call[0]);
    expect(painted).toEqual(['Name', 'Qty', 'Apple', '3', 'Banana', '12']);
  });

  it('paints a merged cell once', () => {
    const view = table();
    view.setCellFlags(0, 0, { mergeRight: true });
    const context = createFakeCanvasContext();
    view.render(context);
    const painted = vi.mocked(context.fillText).mock.calls.map((call) => call[0]);
    expect(painted).toEqual(['Name', 'Apple', '3', 'Banana', '12']);
  });

  it('paints the selected cell in the primary color', () => {
    const view = table();
    view.selectCell(1, 0);
    const colors: Record<string, string> = {};
    const context = createFakeCanvasContext();
    vi.mocked(context.fillText).mockImplementation((text) => {
      colors[text] = String(context.fillStyle);
    });
    view.render(context);
    expect(colors.Apple).toBe(defaultTheme.textColorOnPrimary);
    expect(colors.Banana).toBe(defaultTheme.textColor);
  });

  it('styles header rows with the header style', () => {
    const view = table({ headerRows: 1, headerStyle: { base: { textColor: '#ff0000' } } });
    const colors: Record<string, string> = {};
    const context = createFakeCanvasContext();
    vi.mocked(context.fillText).mockImplementation((text) => {
      colors[text] = String(context.fillStyle);
    });
    view.render(context);
    expect(colors.Name).toBe('#ff0000');
    expect(colors.Apple).toBe(defaultTheme.textColor);
  });

  it('skips rows scrolled out of view', () => {
    const view = new Table({ width: 100, height: 40, rows: 50, columns: 1 });
    for (let row = 0; row < 50; row += 1) {
      view.setCell(row, 0, `row ${row}`);
    }
    view.render(createFakeCanvasContext());
    const context = createFakeCanvasContext();
    view.render(context);
    expect(vi.mocked(context.fillText).mock.calls.length).toBeLessThan(10);
  });
});
