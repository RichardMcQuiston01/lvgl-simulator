/**
 * Geometry for the `Table` widget, kept free of drawing so it is exactly
 * testable. Rows and columns are zero-based; a cell is named by `(row, col)`.
 */

/** A cell's position in the table. */
export interface TableCellRef {
  readonly row: number;
  readonly col: number;
}

/** Answers whether the cell at `(row, col)` is merged with the one to its right. */
export type MergesRight = (row: number, col: number) => boolean;

/** The x offset where each column starts, with the total width as a final entry (so it has one more entry than there are columns). */
export function offsetsOf(sizes: readonly number[]): number[] {
  const offsets: number[] = [0];
  for (const size of sizes) {
    offsets.push((offsets[offsets.length - 1] ?? 0) + size);
  }
  return offsets;
}

/** The total of `sizes`. */
export function totalOf(sizes: readonly number[]): number {
  return sizes.reduce((sum, size) => sum + size, 0);
}

/**
 * The cell that owns the one at `(row, col)`: itself, unless a cell to its
 * left is merged across it, in which case that cell. A merged run is owned by
 * its leftmost cell.
 */
export function ownerOf(row: number, col: number, mergesRight: MergesRight): TableCellRef {
  let owner = col;
  while (owner > 0 && mergesRight(row, owner - 1)) {
    owner -= 1;
  }
  return { row, col: owner };
}

/** How many columns the cell at `(row, col)` covers, itself included: one, plus one for each cell merged to its right in a run. */
export function spanOf(
  row: number,
  col: number,
  columnCount: number,
  mergesRight: MergesRight,
): number {
  let span = 1;
  while (col + span < columnCount && mergesRight(row, col + span - 1)) {
    span += 1;
  }
  return span;
}

/** The width of the cell at `(row, col)`, summing the columns it spans. */
export function cellWidth(
  row: number,
  col: number,
  columnWidths: readonly number[],
  mergesRight: MergesRight,
): number {
  const span = spanOf(row, col, columnWidths.length, mergesRight);
  return totalOf(columnWidths.slice(col, col + span));
}

/**
 * The height of each row: the tallest of its cells, each needing `lineCount *
 * lineHeight` plus the vertical padding, and at least `minHeight`. A cell
 * merged into one on its left adds nothing of its own.
 * `lineCount(row, col, width)` says how many lines the cell's text needs in
 * `width` pixels (already net of the horizontal padding).
 */
export function computeRowHeights(
  rowCount: number,
  columnWidths: readonly number[],
  lineCount: (row: number, col: number, width: number) => number,
  mergesRight: MergesRight,
  lineHeight: number,
  verticalPadding: number,
  minHeight: number,
): number[] {
  const heights: number[] = [];
  for (let row = 0; row < rowCount; row += 1) {
    let tallest = minHeight;
    for (let col = 0; col < columnWidths.length; col += 1) {
      if (ownerOf(row, col, mergesRight).col !== col) {
        continue;
      }
      const width = cellWidth(row, col, columnWidths, mergesRight);
      tallest = Math.max(tallest, lineCount(row, col, width) * lineHeight + verticalPadding);
    }
    heights.push(tallest);
  }
  return heights;
}

/** The cell that owns the point `(x, y)` in table coordinates, or `undefined` when it is outside the table. */
export function cellAtPoint(
  x: number,
  y: number,
  columnWidths: readonly number[],
  rowHeights: readonly number[],
  mergesRight: MergesRight,
): TableCellRef | undefined {
  if (x < 0 || y < 0) {
    return undefined;
  }
  const columnOffsets = offsetsOf(columnWidths);
  const rowOffsets = offsetsOf(rowHeights);
  const col = columnOffsets.findIndex(
    (offset, index) =>
      index < columnWidths.length && x >= offset && x < (columnOffsets[index + 1] ?? 0),
  );
  const row = rowOffsets.findIndex(
    (offset, index) => index < rowHeights.length && y >= offset && y < (rowOffsets[index + 1] ?? 0),
  );
  if (col === -1 || row === -1) {
    return undefined;
  }
  return ownerOf(row, col, mergesRight);
}
