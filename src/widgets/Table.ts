import { LvObject, type LvObjectOptions } from '../core/LvObject.js';
import { paintBackgroundAndBorder } from '../rendering/box.js';
import { paintRoundedRect } from '../rendering/shapes.js';
import {
  mergeStyle,
  resolveStyle,
  type LvState,
  type Style,
  type StyleSet,
} from '../style/Style.js';
import { fontString, textMeasurer } from '../text/measureText.js';
import { wrapLines, type MeasureText } from '../text/layout.js';
import { defaultTheme } from '../theme/defaultTheme.js';
import {
  cellAtPoint,
  cellWidth,
  computeRowHeights,
  offsetsOf,
  ownerOf,
  spanOf,
  totalOf,
  type TableCellRef,
} from './tableMath.js';

const DEFAULT_COLUMN_WIDTH = 100;
const CELL_PADDING_X = 8;
const CELL_PADDING_Y = 6;
/** Line height as a multiple of the font size. */
const LINE_HEIGHT_RATIO = 1.3;
/** Width of a character, as a multiple of the font size, until a canvas is available to measure with. */
const FALLBACK_CHAR_RATIO = 0.6;
const GRID_LINE = 1;

/** Per-cell flags, mirroring the `LV_TABLE_CELL_CTRL_*` bits this simulator supports. */
export interface TableCellFlags {
  /** Merges this cell with the one on its right, so its text spans both columns. Mirrors `LV_TABLE_CELL_CTRL_MERGE_RIGHT`. */
  readonly mergeRight?: boolean;
  /** Keeps the text on one line, cutting it off at the cell's edge instead of wrapping. Mirrors `LV_TABLE_CELL_CTRL_TEXT_CROP`. */
  readonly crop?: boolean;
}

/** A cell's rectangle in the table's content coordinates. */
export interface TableCellRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface CellData {
  text: string;
  flags: TableCellFlags;
}

export interface TableOptions extends LvObjectOptions {
  /** Cell text by row then column; sets the size of the table. */
  readonly cells?: readonly (readonly string[])[];
  /** How many rows and columns to start with when `cells` is not given. */
  readonly rows?: number;
  readonly columns?: number;
  /** Width of each column; columns beyond the list take `defaultColumnWidth`. */
  readonly columnWidths?: readonly number[];
  /** Width of a column that has no width of its own (default 100). Mirrors LVGL's default column width. */
  readonly defaultColumnWidth?: number;
  /** The smallest a row can be (default: one line of text plus padding). Rows grow with wrapped text. */
  readonly minRowHeight?: number;
  /** How many rows at the top use `headerStyle` (default 0). */
  readonly headerRows?: number;
  /** Style for the cells — LVGL's `LV_PART_ITEMS`. Its `states.pressed` styles the cell being pressed and `states.checked` the selected one. */
  readonly cellStyle?: StyleSet;
  /** Style for the header rows' cells. */
  readonly headerStyle?: StyleSet;
}

/**
 * The scrolled content of a {@link Table}: a child object the table's own
 * scrolling moves, which paints the cells and reports which was pressed.
 */
class TableBody extends LvObject {
  /** Creates the body for `table`; the table sizes it each frame. */
  constructor(private readonly table: Table) {
    super({ width: 0, height: 0, scrollable: false });
  }

  /** Paints the cells that are in view. */
  protected override paintSelf(context: CanvasRenderingContext2D): void {
    const { x, y } = this.getAbsolutePosition();
    this.table.paintCells(context, x, y);
  }
}

/**
 * A grid of text cells, mirroring LVGL's `lv_table`. Cells hold text that
 * wraps to the column's width (so rows grow to fit it) or, with the `crop`
 * flag, stays on one line. A cell can merge into the one on its right. The
 * table scrolls when its content is larger than it is. Click a cell to select
 * it (`valueChanged` fires, and `selectedCell` says which); the arrow keys
 * move the selection when the table has focus.
 */
export class Table extends LvObject {
  headerRows: number;
  minRowHeight: number;
  /** Style for the cells — LVGL's `LV_PART_ITEMS`. */
  cellStyle: StyleSet;
  /** Style for the header rows' cells. */
  headerStyle: StyleSet;
  /** The cell last selected by a click or key, or `undefined`. Mirrors `lv_table_get_selected_cell`. */
  selectedCell: TableCellRef | undefined;

  private cellRows: CellData[][] = [];
  private widths: number[] = [];
  private readonly defaultWidth: number;
  private measuredHeights: number[] = [];
  private pressedCell: TableCellRef | undefined;
  private readonly body: TableBody;
  private measureContext: CanvasRenderingContext2D | undefined;

  /** Creates a table from `options.cells`, or `rows` by `columns` empty cells. */
  constructor(options: TableOptions) {
    super({
      ...options,
      editable: options.editable ?? true,
      style: {
        base: mergeStyle(
          {
            bgColor: defaultTheme.backgroundColor,
            borderColor: defaultTheme.borderColor,
            borderWidth: 1,
          },
          options.style?.base,
        ),
        states: options.style?.states,
      },
    });
    this.defaultWidth = options.defaultColumnWidth ?? DEFAULT_COLUMN_WIDTH;
    this.headerRows = options.headerRows ?? 0;
    this.minRowHeight =
      options.minRowHeight ?? defaultTheme.fontSize * LINE_HEIGHT_RATIO + CELL_PADDING_Y * 2;
    this.cellStyle = {
      base: mergeStyle(
        {
          bgColor: defaultTheme.backgroundColor,
          borderColor: defaultTheme.borderColor,
          textColor: defaultTheme.textColor,
          textFontSize: defaultTheme.fontSize,
          textFontFamily: defaultTheme.fontFamily,
          textAlign: 'left',
        },
        options.cellStyle?.base,
      ),
      states: {
        pressed: { bgColor: '#e3f2fd' },
        checked: { bgColor: defaultTheme.primaryColor, textColor: defaultTheme.textColorOnPrimary },
        ...options.cellStyle?.states,
      },
    };
    this.headerStyle = {
      base: mergeStyle({ bgColor: '#eceff1' }, options.headerStyle?.base),
      states: options.headerStyle?.states,
    };

    const rows = options.cells?.length ?? options.rows ?? 0;
    const columns = Math.max(
      options.columns ?? 0,
      ...(options.cells ?? []).map((row) => row.length),
    );
    this.resize(rows, columns);
    options.cells?.forEach((row, rowIndex) =>
      row.forEach((text, colIndex) => {
        const cell = this.cellRows[rowIndex]?.[colIndex];
        if (cell) {
          cell.text = text;
        }
      }),
    );
    options.columnWidths?.forEach((width, col) => this.setColumnWidth(col, width));

    this.body = new TableBody(this);
    this.addChild(this.body);
    this.body.addEventListener('pressed', () => {
      this.pressedCell = this.cellAtPointer();
    });
    this.body.addEventListener('clicked', () => {
      const cell = this.cellAtPointer();
      const pressed = this.pressedCell;
      this.pressedCell = undefined;
      if (cell && pressed && cell.row === pressed.row && cell.col === pressed.col) {
        this.selectCell(cell.row, cell.col);
      }
    });
    this.body.addEventListener('pressLost', () => {
      this.pressedCell = undefined;
    });
    this.addEventListener('key', (event) => this.handleKey(event.key));
    this.layoutBody();
  }

  /** How many rows there are. */
  get rowCount(): number {
    return this.cellRows.length;
  }

  /** How many columns there are. */
  get columnCount(): number {
    return this.widths.length;
  }

  /** The width of all the columns together. */
  get contentWidth(): number {
    return totalOf(this.widths);
  }

  /** The height of all the rows together, as last laid out. */
  get contentHeight(): number {
    return totalOf(this.measuredHeights);
  }

  /** The height of each row, as last laid out. */
  get rowHeights(): readonly number[] {
    return this.measuredHeights;
  }

  /** The text of the cell at `(row, col)`, or `undefined` when there is no such cell. Mirrors `lv_table_get_cell_value`. */
  cell(row: number, col: number): string | undefined {
    return this.cellRows[row]?.[col]?.text;
  }

  /** Sets a cell's text, growing the table to include it. Mirrors `lv_table_set_cell_value`. */
  setCell(row: number, col: number, text: string): void {
    this.resize(Math.max(this.rowCount, row + 1), Math.max(this.columnCount, col + 1));
    const cell = this.cellRows[row]?.[col];
    if (cell) {
      cell.text = text;
    }
  }

  /** Changes the number of rows and columns, keeping the cells that remain. Mirrors `lv_table_set_row_count` / `set_column_count`. */
  resize(rows: number, columns: number): void {
    const rowTotal = Math.max(0, Math.floor(rows));
    const columnTotal = Math.max(0, Math.floor(columns));
    this.cellRows = Array.from({ length: rowTotal }, (_, row) =>
      Array.from(
        { length: columnTotal },
        (_, col) => this.cellRows[row]?.[col] ?? { text: '', flags: {} },
      ),
    );
    this.widths = Array.from(
      { length: columnTotal },
      (_, col) => this.widths[col] ?? this.defaultWidth,
    );
    if (this.selectedCell && !this.cellRows[this.selectedCell.row]?.[this.selectedCell.col]) {
      this.selectedCell = undefined;
    }
  }

  /** The width of column `col`, or `undefined` when there is no such column. */
  columnWidth(col: number): number | undefined {
    return this.widths[col];
  }

  /** Sets a column's width. Mirrors `lv_table_set_column_width`. */
  setColumnWidth(col: number, width: number): void {
    if (col >= 0 && col < this.widths.length) {
      this.widths[col] = Math.max(0, width);
    }
  }

  /** The flags of the cell at `(row, col)`. */
  cellFlags(row: number, col: number): TableCellFlags {
    return this.cellRows[row]?.[col]?.flags ?? {};
  }

  /** Sets flags on a cell, leaving the ones not mentioned as they were. Mirrors `lv_table_add_cell_ctrl` / `clear_cell_ctrl`. */
  setCellFlags(row: number, col: number, flags: TableCellFlags): void {
    const cell = this.cellRows[row]?.[col];
    if (cell) {
      cell.flags = { ...cell.flags, ...flags };
    }
  }

  /** The rectangle of the cell that owns `(row, col)`, in content coordinates (so it does not move as the table scrolls). A merged cell's rectangle covers all it spans. */
  cellRect(row: number, col: number): TableCellRect | undefined {
    if (!this.cellRows[row]?.[col]) {
      return undefined;
    }
    const owner = ownerOf(row, col, this.mergesRight);
    const columnOffsets = offsetsOf(this.widths);
    const rowOffsets = offsetsOf(this.measuredHeights);
    return {
      x: columnOffsets[owner.col] ?? 0,
      y: rowOffsets[row] ?? 0,
      width: cellWidth(row, owner.col, this.widths, this.mergesRight),
      height: this.measuredHeights[row] ?? this.minRowHeight,
    };
  }

  /** Selects the cell that owns `(row, col)`, scrolling it into view, and fires `valueChanged`. Returns whether there was such a cell. */
  selectCell(row: number, col: number): boolean {
    if (!this.cellRows[row]?.[col]) {
      return false;
    }
    this.selectedCell = ownerOf(row, col, this.mergesRight);
    this.scrollToCell(row, col);
    this.dispatchEvent('valueChanged');
    return true;
  }

  /** Scrolls the minimum distance that brings the cell at `(row, col)` fully into view. */
  scrollToCell(row: number, col: number): void {
    const rect = this.cellRect(row, col);
    if (!rect) {
      return;
    }
    this.layoutBody();
    const x = this.scrollX;
    const y = this.scrollY;
    const nextX =
      rect.x < x
        ? rect.x
        : rect.x + rect.width > x + this.width
          ? rect.x + rect.width - this.width
          : x;
    const nextY =
      rect.y < y
        ? rect.y
        : rect.y + rect.height > y + this.height
          ? rect.y + rect.height - this.height
          : y;
    this.scrollTo(nextX, nextY);
  }

  /** Whether the cell at `(row, col)` is merged with the one to its right. */
  private readonly mergesRight = (row: number, col: number): boolean =>
    this.cellRows[row]?.[col]?.flags.mergeRight === true;

  /** The cell under where the pointer last pressed or released on the body. */
  private cellAtPointer(): TableCellRef | undefined {
    const point = this.body.lastPointer;
    if (!point) {
      return undefined;
    }
    return cellAtPoint(point.x, point.y, this.widths, this.measuredHeights, this.mergesRight);
  }

  /** Moves the selection with the arrow keys. */
  private handleKey(key: string): void {
    const moves: Readonly<Record<string, readonly [number, number]>> = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    };
    const move = moves[key];
    if (!move || this.rowCount === 0 || this.columnCount === 0) {
      return;
    }
    if (!this.selectedCell) {
      this.selectCell(0, 0);
      return;
    }
    const from = this.selectedCell;
    const span = spanOf(from.row, from.col, this.columnCount, this.mergesRight);
    // Moving right leaves the whole merged cell; moving left lands in whatever cell covers the next column.
    const col = move[1] > 0 ? from.col + span : from.col + move[1];
    const row = from.row + move[0];
    if (row >= 0 && row < this.rowCount && col >= 0 && col < this.columnCount) {
      this.selectCell(row, col);
    }
  }

  /** A width measurer: the real canvas once painted, a per-character estimate before that. */
  private measureFor(style: Style): MeasureText {
    const size = style.textFontSize ?? defaultTheme.fontSize;
    const context = this.measureContext;
    if (context) {
      const font = fontString(size, style.textFontFamily ?? defaultTheme.fontFamily);
      return (text) => textMeasurer.measure(context, text, font);
    }
    return (text) => text.length * size * FALLBACK_CHAR_RATIO;
  }

  /** The style a cell is drawn with in `states`, from the header style for header rows. */
  private styleOf(row: number, states: ReadonlySet<LvState>): Style {
    const base = resolveStyle(this.cellStyle, states);
    return row < this.headerRows ? { ...base, ...resolveStyle(this.headerStyle, new Set()) } : base;
  }

  /** The text of the cell, wrapped to `width` unless it is cropped. */
  private linesOf(row: number, col: number, width: number): readonly string[] {
    const cell = this.cellRows[row]?.[col];
    if (!cell || cell.text === '') {
      return [];
    }
    if (cell.flags.crop) {
      return cell.text.split('\n').slice(0, 1);
    }
    const style = this.styleOf(row, new Set());
    return wrapLines(cell.text, width - CELL_PADDING_X * 2, this.measureFor(style)).map((line) =>
      cell.text.slice(line.start, line.end).replace(/\s+$/, ''),
    );
  }

  /** Measures every row and sizes the scrolled body to the whole grid. */
  private layoutBody(): void {
    const style = this.styleOf(0, new Set());
    const lineHeight = (style.textFontSize ?? defaultTheme.fontSize) * LINE_HEIGHT_RATIO;
    this.measuredHeights = computeRowHeights(
      this.rowCount,
      this.widths,
      (row, col, width) => Math.max(1, this.linesOf(row, col, width).length),
      this.mergesRight,
      lineHeight,
      CELL_PADDING_Y * 2,
      this.minRowHeight,
    );
    this.body.x = 0;
    this.body.y = 0;
    this.body.width = this.contentWidth;
    this.body.height = this.contentHeight;
  }

  /** Sizes the body to the grid each frame, so edits and wrapped text are picked up. */
  protected override updateLayout(): void {
    this.layoutBody();
  }

  /** Draws the cells in view at `(originX, originY)`, the body's position on screen. Called by the table's body. */
  paintCells(context: CanvasRenderingContext2D, originX: number, originY: number): void {
    this.measureContext = context;
    const columnOffsets = offsetsOf(this.widths);
    const rowOffsets = offsetsOf(this.measuredHeights);
    const viewTop = this.scrollY;
    const viewBottom = this.scrollY + this.height;

    for (let row = 0; row < this.rowCount; row += 1) {
      const top = rowOffsets[row] ?? 0;
      const height = this.measuredHeights[row] ?? 0;
      if (top + height < viewTop || top > viewBottom) {
        continue;
      }
      for (let col = 0; col < this.columnCount; col += 1) {
        if (ownerOf(row, col, this.mergesRight).col !== col) {
          continue;
        }
        const left = columnOffsets[col] ?? 0;
        const width = cellWidth(row, col, this.widths, this.mergesRight);
        this.paintCell(context, row, col, originX + left, originY + top, width, height);
      }
    }
  }

  /** Draws one cell: its background, grid lines and text. */
  private paintCell(
    context: CanvasRenderingContext2D,
    row: number,
    col: number,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    const states = new Set<LvState>();
    const selected = this.selectedCell;
    if (selected && selected.row === row && selected.col === col) {
      states.add('checked');
    }
    const pressed = this.pressedCell;
    if (pressed && pressed.row === row && pressed.col === col) {
      states.add('pressed');
    }
    const style = this.styleOf(row, states);
    paintBackgroundAndBorder(context, x, y, width, height, {
      bgColor: style.bgColor,
      bgOpa: style.bgOpa,
    });
    const line = style.borderColor ?? defaultTheme.borderColor;
    paintRoundedRect(context, x, y + height - GRID_LINE, width, GRID_LINE, 0, line);
    paintRoundedRect(context, x + width - GRID_LINE, y, GRID_LINE, height, 0, line);

    const lines = this.linesOf(row, col, width);
    if (lines.length === 0) {
      return;
    }
    context.save();
    context.beginPath();
    context.rect(x, y, width, height);
    context.clip();
    context.fillStyle = style.textColor ?? defaultTheme.textColor;
    context.font = fontString(
      style.textFontSize ?? defaultTheme.fontSize,
      style.textFontFamily ?? defaultTheme.fontFamily,
    );
    context.textBaseline = 'top';
    const align =
      style.textAlign === 'center' || style.textAlign === 'right' ? style.textAlign : 'left';
    context.textAlign = align;
    const textX =
      align === 'center'
        ? x + width / 2
        : align === 'right'
          ? x + width - CELL_PADDING_X
          : x + CELL_PADDING_X;
    const lineHeight = (style.textFontSize ?? defaultTheme.fontSize) * LINE_HEIGHT_RATIO;
    lines.forEach((text, index) => {
      context.fillText(text, textX, y + CELL_PADDING_Y + index * lineHeight);
    });
    context.restore();
  }
}
