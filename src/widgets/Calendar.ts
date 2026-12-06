import { LvObject, type LvObjectOptions } from '../core/LvObject.js';
import type { PointerDraggable } from '../interaction/PointerDraggable.js';
import { paintBackgroundAndBorder } from '../rendering/box.js';
import { paintRoundedRect, paintRoundedRectStroke } from '../rendering/shapes.js';
import { mergeStyle, resolveStyle, type LvState, type StyleSet } from '../style/Style.js';
import { defaultTheme } from '../theme/defaultTheme.js';
import {
  MONTH_NAMES,
  addDays,
  calendarGeometry,
  daysInMonth,
  gridCellAt,
  gridCellRect,
  monthGrid,
  sameDate,
  shiftMonth,
  weekdayLabels,
  type CalendarDate,
  type FirstDayOfWeek,
} from './calendarMath.js';
import { Dropdown } from './Dropdown.js';

const DEFAULT_HEADER_HEIGHT = 40;
const DEFAULT_WEEKDAY_HEIGHT = 28;
const DEFAULT_YEAR_SPAN = 25;
const DROPDOWN_HEIGHT = 32;
const HEADER_PADDING = 8;
const DAY_INSET = 2;

/** How the calendar's header changes month: with arrows at each end, or with month and year dropdowns. */
export type CalendarHeader = 'arrow' | 'dropdown';

export interface CalendarOptions extends LvObjectOptions {
  /** The year of the month to show first (default: the selected or today's date, else 2000). */
  readonly year?: number;
  /** The month, 1 to 12, to show first. */
  readonly month?: number;
  /** Today's date, drawn with a ring. The calendar never reads the clock, so pass it in. Mirrors `lv_calendar_set_today_date`. */
  readonly today?: CalendarDate;
  /** The selected date, drawn filled. */
  readonly selected?: CalendarDate;
  /** Dates to mark, such as days with events. Mirrors `lv_calendar_set_highlighted_dates`. */
  readonly highlighted?: readonly CalendarDate[];
  /** The day weeks start on: 0 for Sunday (default), 1 for Monday, and so on. */
  readonly firstDayOfWeek?: FirstDayOfWeek;
  /** `'arrow'` (default) puts arrows at each end of the header; `'dropdown'` puts a month and a year dropdown in it. */
  readonly header?: CalendarHeader;
  /** The first and last year the year dropdown offers (default 25 either side of the first month shown). */
  readonly yearRange?: readonly [number, number];
  /** Height of the header (default 40). */
  readonly headerHeight?: number;
  /** Height of the weekday-label row (default 28). */
  readonly weekdayHeight?: number;
  /** Style for the header bar. */
  readonly headerStyle?: StyleSet;
  /** Style for the day cells — LVGL's `LV_PART_ITEMS`. `states.pressed` styles a pressed day, `states.checked` the selected one and `states.disabled` the days of neighbouring months. */
  readonly dayStyle?: StyleSet;
}

/** What a pointer press landed on. */
type Target =
  | { readonly kind: 'previous' }
  | { readonly kind: 'next' }
  | { readonly kind: 'day'; readonly date: CalendarDate };

/**
 * A month view, mirroring LVGL's `lv_calendar`. It shows one month as a grid
 * of days with the weekdays above; the days of the neighbouring months that
 * fill the first and last weeks are dimmed, and clicking one moves to its
 * month. Click a day to select it (`valueChanged` fires, and `selectedDate`
 * says which). The header changes month with arrows or with dropdowns, and
 * with focus the arrow keys move the selection (a day or a week) and
 * PageUp/PageDown change month. It never reads the clock: pass `today` to mark
 * it.
 */
export class Calendar extends LvObject implements PointerDraggable {
  firstDayOfWeek: FirstDayOfWeek;
  readonly headerMode: CalendarHeader;
  headerHeight: number;
  weekdayHeight: number;
  /** Today's date, or `undefined`. */
  today: CalendarDate | undefined;
  /** Dates marked as highlighted. */
  highlighted: readonly CalendarDate[];
  /** Style for the header bar. */
  headerStyle: StyleSet;
  /** Style for the day cells — LVGL's `LV_PART_ITEMS`. */
  dayStyle: StyleSet;

  private shownYear: number;
  private shownMonth: number;
  private chosen: CalendarDate | undefined;
  private pressedTarget: Target | undefined;
  private releasedTarget: Target | undefined;
  private readonly monthDropdown: Dropdown | undefined;
  private readonly yearDropdown: Dropdown | undefined;
  private yearStart = 0;
  private syncing = false;

  /** Creates a calendar showing `options.year`/`options.month`, or the month of the selected or today's date. */
  constructor(options: CalendarOptions) {
    super({
      ...options,
      editable: options.editable ?? true,
      scrollable: options.scrollable ?? false,
      style: {
        base: mergeStyle(
          {
            bgColor: defaultTheme.backgroundColor,
            borderColor: defaultTheme.borderColor,
            borderWidth: 1,
            radius: defaultTheme.radius,
            textColor: defaultTheme.textColor,
            textFontSize: defaultTheme.fontSize,
            textFontFamily: defaultTheme.fontFamily,
            clipCorner: true,
          },
          options.style?.base,
        ),
        states: options.style?.states,
      },
    });
    this.firstDayOfWeek = options.firstDayOfWeek ?? 0;
    this.headerMode = options.header ?? 'arrow';
    this.headerHeight = options.headerHeight ?? DEFAULT_HEADER_HEIGHT;
    this.weekdayHeight = options.weekdayHeight ?? DEFAULT_WEEKDAY_HEIGHT;
    this.today = options.today;
    this.highlighted = options.highlighted ?? [];
    this.chosen = options.selected;
    const initial = options.selected ?? options.today;
    this.shownYear = options.year ?? initial?.year ?? 2000;
    this.shownMonth = clampMonth(options.month ?? initial?.month ?? 1);
    this.headerStyle = {
      base: mergeStyle({ bgColor: '#eceff1' }, options.headerStyle?.base),
      states: options.headerStyle?.states,
    };
    this.dayStyle = {
      base: mergeStyle(
        {
          textColor: defaultTheme.textColor,
          textFontSize: defaultTheme.fontSize,
          textFontFamily: defaultTheme.fontFamily,
        },
        options.dayStyle?.base,
      ),
      states: {
        pressed: { bgColor: '#e3f2fd' },
        checked: { bgColor: defaultTheme.primaryColor, textColor: defaultTheme.textColorOnPrimary },
        disabled: { textColor: '#bdbdbd' },
        ...options.dayStyle?.states,
      },
    };

    if (this.headerMode === 'dropdown') {
      const [first, last] = options.yearRange ?? [
        this.shownYear - DEFAULT_YEAR_SPAN,
        this.shownYear + DEFAULT_YEAR_SPAN,
      ];
      this.yearStart = Math.min(first, last, this.shownYear);
      const yearEnd = Math.max(first, last, this.shownYear);
      const years = Array.from({ length: yearEnd - this.yearStart + 1 }, (_, index) =>
        String(this.yearStart + index),
      );
      this.monthDropdown = new Dropdown({
        width: 0,
        height: DROPDOWN_HEIGHT,
        options: MONTH_NAMES,
        selected: this.shownMonth - 1,
        itemHeight: 30,
      });
      this.yearDropdown = new Dropdown({
        width: 0,
        height: DROPDOWN_HEIGHT,
        options: years,
        selected: this.shownYear - this.yearStart,
        itemHeight: 30,
      });
      for (const dropdown of [this.monthDropdown, this.yearDropdown]) {
        dropdown.addEventListener('valueChanged', () => this.dropdownsChanged());
        this.addChild(dropdown);
      }
    }

    this.addEventListener('pressed', () => {
      this.releasedTarget = undefined;
    });
    this.addEventListener('released', () => {
      this.releasedTarget = this.pressedTarget;
      this.pressedTarget = undefined;
    });
    this.addEventListener('clicked', () => {
      const target = this.releasedTarget;
      this.releasedTarget = undefined;
      if (target) {
        this.activate(target);
      }
    });
    this.addEventListener('key', (event) => this.handleKey(event.key));
    this.layoutHeader();
  }

  /** The year of the month on show. */
  get year(): number {
    return this.shownYear;
  }

  /** The month on show, 1 to 12. */
  get month(): number {
    return this.shownMonth;
  }

  /** The selected date, or `undefined`. Mirrors `lv_calendar_get_pressed_date`. */
  get selectedDate(): CalendarDate | undefined {
    return this.chosen;
  }

  /** The six weeks of days on show. */
  get days(): ReturnType<typeof monthGrid> {
    return monthGrid(this.shownYear, this.shownMonth, this.firstDayOfWeek);
  }

  /** Shows `month` (1 to 12) of `year`. Months outside 1 to 12 carry into the neighbouring years. Mirrors `lv_calendar_set_month_shown`. */
  setShownMonth(year: number, month: number): void {
    const shown = shiftMonth(year, month, 0);
    this.shownYear = shown.year;
    this.shownMonth = shown.month;
    this.syncDropdowns();
  }

  /** Selects `date`, showing its month, and fires `valueChanged`. */
  selectDate(date: CalendarDate): void {
    const day = Math.min(Math.max(1, date.day), daysInMonth(date.year, date.month));
    this.chosen = { year: date.year, month: date.month, day };
    this.setShownMonth(date.year, date.month);
    this.dispatchEvent('valueChanged');
  }

  /** Whether `date` is one of the highlighted dates. */
  isHighlighted(date: CalendarDate): boolean {
    return this.highlighted.some((candidate) => sameDate(candidate, date));
  }

  /** Tracks what is under the pointer while pressed (see {@link PointerDraggable}). */
  handlePointerPosition(localX: number, localY = 0): void {
    this.pressedTarget = this.targetAt(localX, localY);
  }

  /** What the point `(x, y)` is on: an arrow, a day, or nothing. */
  private targetAt(x: number, y: number): Target | undefined {
    const geometry = this.geometry();
    /** Whether `(x, y)` is inside `rect`. */
    const inside = (rect: { x: number; y: number; width: number; height: number }): boolean =>
      x >= rect.x && x < rect.x + rect.width && y >= rect.y && y < rect.y + rect.height;
    if (this.headerMode === 'arrow') {
      if (inside(geometry.previousArrow)) {
        return { kind: 'previous' };
      }
      if (inside(geometry.nextArrow)) {
        return { kind: 'next' };
      }
    }
    const cell = gridCellAt(geometry.grid, x, y);
    const day = cell ? this.days[cell.row]?.[cell.column] : undefined;
    return day ? { kind: 'day', date: day.date } : undefined;
  }

  /** Carries out a click on `target`. */
  private activate(target: Target): void {
    if (target.kind === 'previous' || target.kind === 'next') {
      const shown = shiftMonth(this.shownYear, this.shownMonth, target.kind === 'next' ? 1 : -1);
      this.setShownMonth(shown.year, shown.month);
    } else {
      this.selectDate(target.date);
    }
  }

  /** Moves the selection with the arrow keys, and the month with PageUp and PageDown. */
  private handleKey(key: string): void {
    const days: Readonly<Record<string, number>> = {
      ArrowLeft: -1,
      ArrowRight: 1,
      ArrowUp: -7,
      ArrowDown: 7,
    };
    const from = this.chosen ?? { year: this.shownYear, month: this.shownMonth, day: 1 };
    if (key in days) {
      // With nothing selected yet, the first key press selects the first of the month.
      this.selectDate(this.chosen ? addDays(from, days[key] ?? 0) : from);
    } else if (key === 'PageUp' || key === 'PageDown') {
      const shown = shiftMonth(from.year, from.month, key === 'PageDown' ? 1 : -1);
      this.selectDate({ ...shown, day: from.day });
    }
  }

  /** The parts' rectangles. */
  private geometry(): ReturnType<typeof calendarGeometry> {
    return calendarGeometry(this.width, this.height, this.headerHeight, this.weekdayHeight);
  }

  /** Keeps the dropdowns showing the month on show, without treating that as the user choosing. */
  private syncDropdowns(): void {
    if (!this.monthDropdown || !this.yearDropdown) {
      return;
    }
    this.syncing = true;
    this.monthDropdown.setSelected(this.shownMonth - 1);
    this.yearDropdown.setSelected(this.shownYear - this.yearStart);
    this.syncing = false;
  }

  /** Shows the month and year the user picked in the dropdowns. */
  private dropdownsChanged(): void {
    if (this.syncing || !this.monthDropdown || !this.yearDropdown) {
      return;
    }
    this.shownYear = this.yearStart + this.yearDropdown.selectedIndex;
    this.shownMonth = this.monthDropdown.selectedIndex + 1;
  }

  /** Places the dropdowns, when there are any, in the header. */
  private layoutHeader(): void {
    if (!this.monthDropdown || !this.yearDropdown) {
      return;
    }
    const inner = Math.max(0, this.width - HEADER_PADDING * 3);
    const top = (this.headerHeight - DROPDOWN_HEIGHT) / 2;
    this.monthDropdown.x = HEADER_PADDING;
    this.monthDropdown.y = top;
    this.monthDropdown.width = inner * 0.6;
    this.yearDropdown.x = HEADER_PADDING * 2 + inner * 0.6;
    this.yearDropdown.y = top;
    this.yearDropdown.width = inner * 0.4;
  }

  /** Re-places the dropdowns when the calendar is resized. */
  protected override updateLayout(): void {
    this.layoutHeader();
  }

  /** Paints the header, weekday labels and the grid of days. */
  protected override paintSelf(context: CanvasRenderingContext2D): void {
    const { x, y } = this.getAbsolutePosition();
    const style = this.resolvedStyle;
    paintBackgroundAndBorder(context, x, y, this.width, this.height, style);
    const geometry = this.geometry();
    const font = `${style.textFontSize ?? defaultTheme.fontSize}px ${style.textFontFamily ?? defaultTheme.fontFamily}`;

    const header = resolveStyle(this.headerStyle, new Set());
    paintBackgroundAndBorder(
      context,
      x + geometry.header.x,
      y + geometry.header.y,
      geometry.header.width,
      geometry.header.height,
      { bgColor: header.bgColor },
    );
    context.font = font;
    context.textBaseline = 'middle';
    context.fillStyle = header.textColor ?? style.textColor ?? defaultTheme.textColor;
    if (this.headerMode === 'arrow') {
      context.textAlign = 'center';
      const centreY = y + geometry.header.height / 2;
      context.fillText('‹', x + geometry.previousArrow.width / 2, centreY);
      context.fillText('›', x + geometry.nextArrow.x + geometry.nextArrow.width / 2, centreY);
      context.fillText(
        `${MONTH_NAMES[this.shownMonth - 1] ?? ''} ${this.shownYear}`,
        x + geometry.header.width / 2,
        centreY,
      );
    }

    context.fillStyle = '#757575';
    context.textAlign = 'center';
    const labels = weekdayLabels(this.firstDayOfWeek);
    const labelWidth = geometry.weekdays.width / labels.length;
    labels.forEach((label, column) => {
      context.fillText(
        label,
        x + (column + 0.5) * labelWidth,
        y + geometry.weekdays.y + geometry.weekdays.height / 2,
      );
    });

    this.paintDays(context, x, y, geometry.grid);
  }

  /** Paints the day cells: backgrounds for the selected, pressed and highlighted days, a ring on today, then the numbers. */
  private paintDays(
    context: CanvasRenderingContext2D,
    x: number,
    y: number,
    grid: ReturnType<typeof calendarGeometry>['grid'],
  ): void {
    const pressed = this.pressedTarget?.kind === 'day' ? this.pressedTarget.date : undefined;
    this.days.forEach((week, row) => {
      week.forEach((day, column) => {
        const cell = gridCellRect(grid, row, column);
        const states = new Set<LvState>();
        if (sameDate(day.date, this.chosen)) {
          states.add('checked');
        }
        if (sameDate(day.date, pressed)) {
          states.add('pressed');
        }
        if (!day.inMonth) {
          states.add('disabled');
        }
        const style = resolveStyle(this.dayStyle, states);
        const left = x + cell.x + DAY_INSET;
        const top = y + cell.y + DAY_INSET;
        const width = cell.width - DAY_INSET * 2;
        const height = cell.height - DAY_INSET * 2;
        const background = style.bgColor ?? (this.isHighlighted(day.date) ? '#ffe0b2' : undefined);
        if (background) {
          paintRoundedRect(context, left, top, width, height, 4, background);
        }
        if (sameDate(day.date, this.today)) {
          paintRoundedRectStroke(
            context,
            left,
            top,
            width,
            height,
            4,
            defaultTheme.primaryColor,
            1.5,
          );
        }
        context.fillStyle = style.textColor ?? defaultTheme.textColor;
        context.font = `${style.textFontSize ?? defaultTheme.fontSize}px ${style.textFontFamily ?? defaultTheme.fontFamily}`;
        context.textAlign = 'center';
        context.textBaseline = 'middle';
        context.fillText(String(day.date.day), left + width / 2, top + height / 2);
      });
    });
  }
}

/** Keeps a month number within 1 to 12. */
function clampMonth(month: number): number {
  return Math.min(12, Math.max(1, Math.floor(month)));
}
