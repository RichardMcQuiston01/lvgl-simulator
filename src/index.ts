import { createAnimationEngine, type AnimationEngine } from './animation/Animation.js';
import { createRenderLoop } from './core/RenderLoop.js';
import {
  createDisplayDriver,
  type ColorFormat,
  type DisplayDriver,
} from './display/DisplayDriver.js';
import { attachKeyboard, FocusGroup } from './focus/FocusGroup.js';
import { attachInteraction } from './interaction/InteractionController.js';
import { mergeStyle, paddingAll } from './style/Style.js';
import { Container, type ContainerLayout } from './widgets/Container.js';

export { LvObject } from './core/LvObject.js';
export type { LvObjectOptions } from './core/LvObject.js';
export { createRenderLoop } from './core/RenderLoop.js';
export type { RenderLoop, RenderLoopScheduler } from './core/RenderLoop.js';
export { createDisplayDriver } from './display/DisplayDriver.js';
export type { ColorFormat, DisplayDriver, DisplayDriverOptions } from './display/DisplayDriver.js';

export { defaultTheme } from './theme/defaultTheme.js';

export { mergeStyle, paddingAll, resolveStyle } from './style/Style.js';
export type { LvState, Style, StyleSet, TextDecoration } from './style/Style.js';
export { mixColors, withOpacity } from './style/color.js';

export type {
  LvEvent,
  LvEventMap,
  LvGestureDirection,
  LvGestureEvent,
  LvKeyEvent,
} from './events/LvEvent.js';

export { attachInteraction } from './interaction/InteractionController.js';
export type {
  InteractionController,
  InteractionOptions,
} from './interaction/InteractionController.js';
export { hitTest } from './interaction/hitTest.js';
export { isPointerDraggable } from './interaction/PointerDraggable.js';
export type { PointerDraggable } from './interaction/PointerDraggable.js';

export { createAnimationEngine, evaluateAnimation, startTimeline } from './animation/Animation.js';
export type {
  AnimationEngine,
  AnimationEngineOptions,
  AnimationFrameScheduler,
  AnimationHandle,
  AnimationOptions,
  TimelineEntry,
} from './animation/Animation.js';
export { cubicBezier, easings } from './animation/easing.js';
export type { EasingFunction, EasingName } from './animation/easing.js';

export { attachKeyboard, FocusGroup } from './focus/FocusGroup.js';
export type {
  FocusGroupMode,
  FocusGroupOptions,
  KeyModifiers,
  KeyboardController,
} from './focus/FocusGroup.js';

export { createTextMeasurer, fontString, textMeasurer } from './text/measureText.js';
export type { TextMeasurer } from './text/measureText.js';
export {
  caretPosition,
  lineIndexAt,
  moveOffsetVertically,
  offsetAtPoint,
  offsetAtX,
  wrapLines,
} from './text/layout.js';
export type { MeasureText, TextLine } from './text/layout.js';
export { layoutSpans, truncateLineWithEllipsis } from './text/spanLayout.js';
export type {
  MeasureSpanText,
  SpanFragment,
  SpanInput,
  SpanLayoutOptions,
  SpanLine,
} from './text/spanLayout.js';
export { TextEditState } from './text/TextEditState.js';
export type { TextEditStateOptions } from './text/TextEditState.js';

export { createNavigator } from './navigation/Navigator.js';
export type { Navigator, NavigatorOptions } from './navigation/Navigator.js';

export { applyScrollSnap, computeScrollRange, findScrollTarget } from './scroll/scrollMath.js';
export type {
  ScrollDirection,
  ScrollRange,
  ScrollSnap,
  ScrollbarMode,
} from './scroll/scrollMath.js';

export { loadScreen } from './scene/loadScreen.js';
export { SCENE_SCHEMA_VERSION } from './scene/SceneSchema.js';
export type {
  Scene,
  SceneArcLabelNode,
  SceneArcNode,
  SceneBarNode,
  SceneButtonMatrixNode,
  SceneButtonNode,
  SceneCalendarNode,
  SceneCanvasNode,
  SceneCanvasOp,
  SceneAnimImgNode,
  SceneChartNode,
  SceneGifNode,
  SceneQrCodeNode,
  SceneBarcodeNode,
  SceneChartSeries,
  SceneCheckboxNode,
  SceneContainerNode,
  SceneDropdownNode,
  SceneImageButtonNode,
  SceneImageNode,
  SceneKeyboardNode,
  SceneLabelNode,
  SceneLedNode,
  SceneLineNode,
  SceneMenuItem,
  SceneMenuNode,
  SceneMenuPage,
  SceneMenuSection,
  SceneMenuSeparator,
  SceneMsgboxNode,
  SceneListItem,
  SceneListNode,
  SceneNode,
  SceneNodeBase,
  SceneRollerNode,
  SceneScaleNode,
  SceneScaleSection,
  SceneSliderNode,
  SceneSpanNode,
  SceneSpanRun,
  SceneSpinboxNode,
  SceneSpinnerNode,
  SceneTab,
  SceneTableCellFlags,
  SceneTableNode,
  SceneTabviewNode,
  SceneTile,
  SceneTileviewNode,
  SceneWinButton,
  SceneWinNode,
  SceneTextareaNode,
  SceneSwitchNode,
  SceneWidgetType,
} from './scene/SceneSchema.js';

export { applyFlexLayout } from './layout/flex.js';
export type {
  FlexCrossAlign,
  FlexDirection,
  FlexLayout,
  FlexMainAlign,
  FlexWrap,
} from './layout/flex.js';
export { applyGridLayout } from './layout/grid.js';
export type { GridLayout } from './layout/grid.js';

export { Arc } from './widgets/Arc.js';
export type { ArcOptions } from './widgets/Arc.js';
export {
  arcRatio,
  arcSweep,
  computeArcIndicator,
  normalizeDegrees,
  pointerAngle,
  valueFromAngle,
} from './widgets/arcMath.js';
export type { ArcMode } from './widgets/arcMath.js';
export { Bar, computeBarFill } from './widgets/Bar.js';
export type { BarMode, BarOptions, BarOrientation } from './widgets/Bar.js';
export { Spinner } from './widgets/Spinner.js';
export type { SpinnerOptions } from './widgets/Spinner.js';
export { Led, LED_BRIGHTNESS_MAX, LED_BRIGHTNESS_MIN } from './widgets/Led.js';
export type { LedOptions } from './widgets/Led.js';
export { Line } from './widgets/Line.js';
export type { LineOptions, LinePoint } from './widgets/Line.js';
export { Scale } from './widgets/Scale.js';
export type { ScaleOptions, ScaleSection } from './widgets/Scale.js';
export {
  computeScaleTicks,
  isRoundMode,
  layoutScaleTick,
  scaleAngle,
  scaleRadius,
} from './widgets/scaleMath.js';
export type { ScaleGeometry, ScaleMode, ScaleTick, TickLayout } from './widgets/scaleMath.js';
export { ImageButton } from './widgets/ImageButton.js';
export type {
  ImageButtonImages,
  ImageButtonOptions,
  ImageButtonSource,
  ImageButtonState,
} from './widgets/ImageButton.js';
export { Textarea } from './widgets/Textarea.js';
export type { TextareaOptions } from './widgets/Textarea.js';
export { Keyboard } from './widgets/Keyboard.js';
export type { KeyboardOptions } from './widgets/Keyboard.js';
export {
  KEYBOARD_LAYOUTS,
  isControlKey,
  keyAction,
  keyAtPoint,
  layoutKeys,
} from './widgets/keyboardLayout.js';
export type { KeyAction, KeyDefinition, KeyRect, KeyboardMode } from './widgets/keyboardLayout.js';
export { Spinbox } from './widgets/Spinbox.js';
export type { SpinboxOptions } from './widgets/Spinbox.js';
export {
  formatSpinbox,
  maxMagnitude,
  nextStep,
  previousStep,
  stepDigitIndex,
  stepValue,
} from './widgets/spinboxMath.js';
export { Span } from './widgets/Span.js';
export type { SpanDefinition, SpanMode, SpanOptions, SpanOverflow } from './widgets/Span.js';
export { ArcLabel } from './widgets/ArcLabel.js';
export type { ArcLabelOptions, ArcLabelVerticalAlign } from './widgets/ArcLabel.js';
export { layoutArcLabel } from './widgets/arcLabelMath.js';
export type { ArcLabelAlign, ArcLabelDirection, GlyphPlacement } from './widgets/arcLabelMath.js';
export { ButtonMatrix } from './widgets/ButtonMatrix.js';
export type { ButtonMatrixOptions } from './widgets/ButtonMatrix.js';
export {
  BUTTON_MATRIX_NEWLINE,
  countButtons,
  moveSelection,
  parseButtonMap,
} from './widgets/buttonMatrixMath.js';
export type {
  ButtonCentre,
  ButtonControl,
  ButtonDefinition,
  ButtonMove,
} from './widgets/buttonMatrixMath.js';
export { CheckboxGroup } from './widgets/CheckboxGroup.js';
export type { CheckboxGroupOptions } from './widgets/CheckboxGroup.js';
export { Dropdown } from './widgets/Dropdown.js';
export type { DropdownDirection, DropdownOptions } from './widgets/Dropdown.js';
export { List, ListItem } from './widgets/List.js';
export type { ListItemKind, ListItemOptions, ListOptions } from './widgets/List.js';
export { Roller } from './widgets/Roller.js';
export type { RollerOptions } from './widgets/Roller.js';
export {
  constrainPosition,
  positionAfterDrag,
  selectedAt,
  settleTarget,
  visibleSlots,
  wrapIndex,
} from './widgets/rollerMath.js';
export type { RollerSlot } from './widgets/rollerMath.js';
export { dismissPopups, isPopup } from './interaction/Popup.js';
export type { Popup } from './interaction/Popup.js';
export { Win } from './widgets/Win.js';
export type { WinOptions } from './widgets/Win.js';
export { Tabview } from './widgets/Tabview.js';
export type { TabviewOptions } from './widgets/Tabview.js';
export {
  activeIndexAt,
  tabButtonRects,
  tabIndicatorRect,
  tabviewLayout,
} from './widgets/tabviewMath.js';
export type { TabPosition, TabRect } from './widgets/tabviewMath.js';
export { Tileview } from './widgets/Tileview.js';
export type { TilePosition, TileviewOptions } from './widgets/Tileview.js';
export {
  ALL_TILE_DIRECTIONS,
  nearestTile,
  reachableTiles,
  resolveDirections,
  tileAt,
  tileRange,
} from './widgets/tileviewMath.js';
export type { TileDirections, TileInfo, TileRange } from './widgets/tileviewMath.js';
export { Msgbox } from './widgets/Msgbox.js';
export type { MsgboxOptions } from './widgets/Msgbox.js';
export { Menu, MenuColumn, MenuItem, MenuPage, MenuSection } from './widgets/Menu.js';
export type { MenuItemOptions, MenuOptions } from './widgets/Menu.js';
export { Table } from './widgets/Table.js';
export type { TableCellFlags, TableCellRect, TableOptions } from './widgets/Table.js';
export {
  cellAtPoint,
  cellWidth,
  computeRowHeights,
  offsetsOf,
  ownerOf,
  spanOf,
  totalOf,
} from './widgets/tableMath.js';
export type { MergesRight, TableCellRef } from './widgets/tableMath.js';
export { Calendar } from './widgets/Calendar.js';
export type { CalendarHeader, CalendarOptions } from './widgets/Calendar.js';
export {
  GRID_COLUMNS,
  GRID_ROWS,
  MONTH_NAMES,
  addDays,
  calendarGeometry,
  dayOfWeek,
  daysInMonth,
  gridCellAt,
  gridCellRect,
  isLeapYear,
  monthGrid,
  sameDate,
  shiftMonth,
  weekdayLabels,
} from './widgets/calendarMath.js';
export type {
  CalendarDate,
  CalendarGeometry,
  CalendarRect,
  FirstDayOfWeek,
  GridDay,
} from './widgets/calendarMath.js';
export { Canvas, createDefaultCanvasBuffer } from './widgets/Canvas.js';
export type {
  CanvasBuffer,
  CanvasBufferFactory,
  CanvasFillOptions,
  CanvasImageOptions,
  CanvasOptions,
  CanvasStrokeOptions,
  CanvasTextOptions,
} from './widgets/Canvas.js';
export { CHART_SERIES_COLORS, Chart } from './widgets/Chart.js';
export type { ChartOptions, ChartSeries, ChartSeriesOptions, ChartType } from './widgets/Chart.js';
export {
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
} from './widgets/chartMath.js';
export type { BarSlot, ChartRect, ChartUpdateMode, ChartValue } from './widgets/chartMath.js';
export { Container } from './widgets/Container.js';
export type { ContainerLayout, ContainerOptions } from './widgets/Container.js';
export { Label } from './widgets/Label.js';
export type { LabelOptions } from './widgets/Label.js';
export { Button } from './widgets/Button.js';
export type { ButtonOptions } from './widgets/Button.js';
export { Checkbox } from './widgets/Checkbox.js';
export type { CheckboxOptions } from './widgets/Checkbox.js';
export { Switch } from './widgets/Switch.js';
export type { SwitchOptions } from './widgets/Switch.js';
export { Slider } from './widgets/Slider.js';
export type { SliderOptions } from './widgets/Slider.js';
export { AnimImg } from './widgets/AnimImg.js';
export type { AnimImgOptions } from './widgets/AnimImg.js';
export { frameAt } from './widgets/animImgMath.js';
export type { AnimImgFrame } from './widgets/animImgMath.js';
export { Gif } from './widgets/Gif.js';
export type { GifOptions } from './widgets/Gif.js';
export { decodeGifWithImageDecoder, isImageDecoderAvailable } from './widgets/gifDecoder.js';
export type { GifDecode, GifDecoded, GifFrame } from './widgets/gifDecoder.js';
export { gifFrameAt, normaliseFrameDelay } from './widgets/gifMath.js';
export type { GifFramePick } from './widgets/gifMath.js';
export { QrCode } from './widgets/QrCode.js';
export type { QrCodeOptions } from './widgets/QrCode.js';
export { encodeQr } from './widgets/qrEncoder.js';
export type { QrEncodeOptions, QrErrorCorrection, QrSymbol } from './widgets/qrEncoder.js';
export { Barcode } from './widgets/Barcode.js';
export type { BarcodeOptions } from './widgets/Barcode.js';
export { ean13CheckDigit, encodeBarcode } from './widgets/barcodeEncoder.js';
export type { BarcodeFormat, BarcodeSymbol } from './widgets/barcodeEncoder.js';
export { ImageWidget } from './widgets/ImageWidget.js';
export type { ImageWidgetOptions } from './widgets/ImageWidget.js';

/**
 * Options for {@link createSimulator}.
 */
export interface SimulatorOptions {
  readonly width: number;
  readonly height: number;
  /** Sugar for the screen's `style.base.bgColor`. */
  readonly backgroundColor?: string;
  readonly colorFormat?: ColorFormat;
  readonly devicePixelRatio?: number;
  /** Flex/grid layout applied to the screen's own direct children. */
  readonly layout?: ContainerLayout;
  /** Sugar for a uniform `style.base` padding on the screen. */
  readonly padding?: number;
}

/**
 * Handle to a mounted simulator instance.
 */
export interface Simulator {
  readonly canvas: HTMLCanvasElement;
  readonly displayDriver: DisplayDriver;
  /** Root of the object tree, analogous to LVGL's `lv_scr_act()`. */
  readonly screen: Container;
  /** Animation engine (`lv_anim`); repaints the canvas on every frame while any animation runs. */
  readonly animations: AnimationEngine;
  /**
   * Keyboard/encoder focus group (`lv_group_t`). Add the objects keys
   * should reach; Tab/Shift+Tab move focus, and pressing an object in the
   * group focuses it. The canvas is focusable so it receives key events.
   */
  readonly focusGroup: FocusGroup;
  /** Starts the render loop (full repaint on every animation frame). */
  start(): void;
  /** Stops the render loop. */
  stop(): void;
  /** Repaints the current tree once, without starting the render loop. */
  renderOnce(): void;
  /** Stops the render loop and detaches pointer input handling. Call when unmounting. */
  destroy(): void;
}

/**
 * Mounts a simulator display inside `container`: a `<canvas>` sized to the
 * given resolution, an object tree rooted at `screen`, a render loop that
 * repaints the whole tree every frame, and pointer input wired to `screen`
 * (see docs/PLAN.md — `attachInteraction` drives pressed/released/clicked/
 * valueChanged). `screen` is a {@link Container}, so widgets can be added
 * directly with an optional flex/grid layout and a `StyleSet`.
 */
export function createSimulator(container: HTMLElement, options: SimulatorOptions): Simulator {
  const {
    width,
    height,
    backgroundColor = '#ffffff',
    colorFormat,
    devicePixelRatio,
    layout,
    padding,
  } = options;

  const displayDriver = createDisplayDriver({ width, height, colorFormat, devicePixelRatio });
  const screen = new Container({
    x: 0,
    y: 0,
    width,
    height,
    layout,
    style: {
      base: mergeStyle(
        { bgColor: backgroundColor },
        padding !== undefined ? paddingAll(padding) : undefined,
      ),
    },
  });

  function renderOnce(): void {
    displayDriver.context.clearRect(0, 0, displayDriver.width, displayDriver.height);
    screen.render(displayDriver.context);
  }

  const animations = createAnimationEngine({ onFrame: renderOnce });
  const loop = createRenderLoop(renderOnce);
  const focusGroup = new FocusGroup();
  const interaction = attachInteraction(displayDriver.canvas, screen, renderOnce, {
    animations,
    focusGroup,
  });
  displayDriver.canvas.tabIndex = 0;
  const keyboard = attachKeyboard(displayDriver.canvas, focusGroup, renderOnce);

  container.appendChild(displayDriver.canvas);
  renderOnce();

  return {
    canvas: displayDriver.canvas,
    displayDriver,
    screen,
    animations,
    focusGroup,
    start: () => loop.start(),
    stop: () => loop.stop(),
    renderOnce,
    destroy: () => {
      loop.stop();
      animations.cancelAll();
      interaction.dispose();
      keyboard.dispose();
    },
  };
}
