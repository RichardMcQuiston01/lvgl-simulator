# Getting Started

A full walkthrough of the library: installation, the core rendering model,
every widget, styling/state, layout, events, JSON scenes, framework
integration, and troubleshooting. The [README](../README.md) covers the
same ground in miniature — start here if you want the whole picture before
writing code, or jump to a section below as reference while you build.

## Contents

- [Install](#install)
- [Quick start](#quick-start)
- [Core concepts](#core-concepts)
- [Widgets](#widgets)
- [Styling & state](#styling--state)
- [Layout](#layout)
- [Events & interaction](#events--interaction)
- [Scrolling](#scrolling)
- [Focus & keyboard input](#focus--keyboard-input)
- [Animations](#animations)
- [Scenes (JSON UIs)](#scenes-json-uis)
- [Navigation (multi-view UIs)](#navigation-multi-view-uis)
- [Framework integration](#framework-integration)
- [Troubleshooting](#troubleshooting)
- [Where to go next](#where-to-go-next)

## Install

```bash
npm install @richardmcquiston01/lvgl-simulator
```

The package ships as native ESM with zero runtime dependencies. It targets
a browser-like environment — see [Troubleshooting](#troubleshooting) if
you're running it somewhere other than a browser tab (SSR, Node, tests).

## Quick start

`createSimulator()` mounts a `<canvas>` inside a container element, sets up
a display driver and render loop, and wires up pointer input — everything
you need to start adding widgets:

```ts
import { createSimulator, Label, Button } from '@richardmcquiston01/lvgl-simulator';

const simulator = createSimulator(document.getElementById('app')!, {
  width: 320,
  height: 240,
  padding: 16,
  layout: { type: 'flex', direction: 'column', rowGap: 16 },
});

const label = new Label({ width: 200, height: 20, text: 'Clicks: 0' });
const button = new Button({ width: 120, height: 36, text: 'Click me' });

let clicks = 0;
button.addEventListener('clicked', () => {
  label.text = `Clicks: ${++clicks}`;
});

simulator.screen.addChild(button);
simulator.screen.addChild(label);
```

That's it — `createSimulator` already called `renderOnce()` once
internally when it mounted, but since you added children afterward, call
it again (or `start()` the render loop) to actually paint them:

```ts
simulator.renderOnce(); // one-shot repaint — good for static/mostly-static UIs
// or:
simulator.start(); // requestAnimationFrame loop — good if content animates
```

## Core concepts

- **Object tree** (`LvObject`, `src/core/LvObject.ts`): every widget is an
  `LvObject` with a parent/children hierarchy (`addChild`/`removeChild`),
  position (`x`/`y`, relative to its parent), size (`width`/`height`), and
  a `StyleSet`. This mirrors LVGL's `lv_obj_t` tree.
- **Display driver** (`createDisplayDriver`, `src/display/DisplayDriver.ts`):
  creates and sizes the actual `<canvas>` element, scaling its backing
  store by `devicePixelRatio` so drawing stays sharp on high-DPI screens.
  You write all coordinates in logical (CSS) pixels regardless of DPI —
  `createSimulator` sets this up for you via its `devicePixelRatio` option
  (defaults to `window.devicePixelRatio`).
- **Render loop** (`createRenderLoop`, `src/core/RenderLoop.ts`): a
  `requestAnimationFrame` loop that repaints the whole tree every frame
  while running (`start()`/`stop()`). `renderOnce()` does a single repaint
  without starting it — cheaper for UIs that only change in response to
  events (clicks, drags), which is what the examples in this guide use.
- **`Simulator` handle**: `createSimulator()` returns
  `{ canvas, displayDriver, screen, start, stop, renderOnce, destroy }`.
  `screen` is the root `Container` (see [Layout](#layout)) — add your
  widgets to it, directly or nested. `destroy()` stops the render loop and
  detaches pointer listeners; call it when unmounting (e.g. a framework
  component's cleanup function).

## Widgets

Every widget constructor takes the common `LvObjectOptions` fields plus its
own — pass a plain object, no builder pattern:

| Field                            | Meaning                                                        |
| -------------------------------- | -------------------------------------------------------------- |
| `x`, `y`                         | Position relative to the parent's content origin (default `0`) |
| `width`, `height`                | Size (required)                                                |
| `style`                          | A `StyleSet` — see [Styling & state](#styling--state)          |
| `flexGrow`                       | Share of a flex parent's free space this child grows into      |
| `gridColumn`, `gridRow`          | 0-based grid placement (omit to auto-place)                    |
| `gridColumnSpan`, `gridRowSpan`  | Grid cell span                                                 |
| `pressed`, `disabled`, `focused` | Initial LVGL-style state flags                                 |

### `Container`

A plain box, optionally with a [flex or grid layout](#layout) applied to
its children. `createSimulator`'s `screen` is a `Container`, so anything
you can do with a manually-created one, you can do with `screen` too.

```ts
import { Container, Label } from '@richardmcquiston01/lvgl-simulator';

const box = new Container({
  width: 200,
  height: 80,
  padding: 8, // sugar for style.base.pad{Top,Right,Bottom,Left}
  layout: { type: 'flex', direction: 'column', rowGap: 4 },
  style: { base: { bgColor: '#f5f5f5', borderColor: '#ccc', borderWidth: 1, radius: 6 } },
});
box.addChild(new Label({ width: 180, height: 20, text: 'Inside a box' }));
```

### `Label`

A single line of text (`lv_label`). `text` is required and mutable —
assign `label.text = '...'` to update it, then repaint.

```ts
new Label({ width: 200, height: 20, text: 'Hello', textColor: '#333333', fontSize: 16 });
```

### `Button`

A rounded, filled push button (`lv_button`). Darkens automatically when
`pressed` (a caller-supplied `style.states.pressed` replaces that default
outright, since state overrides are shallow, not deep-merged).

```ts
new Button({ width: 120, height: 36, text: 'OK', backgroundColor: '#2196f3' });
```

### `Checkbox`

A square indicator with an optional trailing label (`lv_checkbox`). Toggles
its own `checked` (and fires `valueChanged`) when clicked — you don't need
to wire that up yourself. The indicator box is LVGL's `LV_PART_INDICATOR`,
styled separately via `indicatorStyle`; the object's own `style` covers the
label text.

```ts
const agree = new Checkbox({ width: 160, height: 20, text: 'I agree', checked: false });
agree.addEventListener('valueChanged', () => console.log(agree.checked));
```

### `Switch`

A pill-shaped toggle (`lv_switch`), same click-to-toggle/`valueChanged`
behavior as `Checkbox`. The sliding knob is `LV_PART_KNOB`, styled via
`knobStyle`.

```ts
new Switch({ width: 44, height: 24, checked: true });
```

### `Slider`

A draggable track (`lv_slider`) with a filled indicator and a knob.
Dragging updates `value` and fires `valueChanged` — the interaction
controller (see [Events & interaction](#events--interaction)) forwards
pointer position to it automatically. The filled portion is
`LV_PART_INDICATOR` (`indicatorStyle`), the knob is `LV_PART_KNOB`
(`knobStyle`).

```ts
const volume = new Slider({ width: 200, height: 20, min: 0, max: 100, value: 60 });
volume.addEventListener('valueChanged', () => console.log(Math.round(volume.value)));
```

### `ImageWidget`

Draws a bitmap (`lv_image`). Loading a `src` URL is asynchronous — pass
`onLoad` to repaint once it's ready. `image` (a pre-decoded
`CanvasImageSource`) takes precedence over `src` if both are given, and is
useful in tests or when you already have a decoded bitmap. Renders a
neutral placeholder box until a source is available.

```ts
const icon = new ImageWidget({
  width: 32,
  height: 32,
  src: '/icon.png',
  onLoad: () => simulator.renderOnce(),
});
```

### `Bar`

A filled track (`lv_bar`) for progress and levels. `mode` is `'normal'`
(fills from `min`), `'symmetrical'` (from zero out to `value`), or `'range'`
(between `startValue` and `value`). It runs vertically, filling upward, when
it is taller than wide, or force it with `orientation`. The filled part is
`indicatorStyle`. Not interactive; update it with `setValue()` (fires
`valueChanged`).

```ts
const level = new Bar({
  width: 160,
  height: 12,
  min: -100,
  max: 100,
  value: 40,
  mode: 'symmetrical',
});
level.setValue(65);
```

### `Arc`

A circular dial (`lv_arc`) with a knob. The defaults draw a 270° arc opening
at the bottom (`bgStartAngle: 135`, `bgEndAngle: 45`, angles clockwise from
3 o'clock); `rotation` turns the whole dial. Dragging sets `value` and fires
`valueChanged`; a pointer in the gap pins it to the nearer end. Thickness,
color and caps come from the style's `arcWidth`, `arcColor`, `arcOpa` and
`arcRounded`: the object's own `style` is the background arc, `indicatorStyle`
the filled arc, `knobStyle` the knob. Pass `clickable: false` for a read-only
gauge.

```ts
const dial = new Arc({ width: 120, height: 120, value: 65, mode: 'normal' });
```

### `Spinner`

A ring with a spinning arc (`lv_spinner`) for "loading". Its angle comes from
the clock at paint time, so it only moves while the render loop runs
(`simulator.start()`); `renderOnce()` draws one frame. `spinTimeMs` is one
revolution (default 1000) and `arcLengthDegrees` the arc (default 60). Not
clickable. The arc length is constant, a simplification of LVGL's pulsing arc.

### `Led`

A round indicator light (`lv_led`). `color` is the lit color; `brightness`
runs 0–255 and anything under 80 draws as dim as "off". Lit LEDs glow.
`on()`, `off()`, `toggle()` and `setBrightness()` change it (repaint
afterwards). Not clickable.

```ts
const power = new Led({ width: 20, height: 20, color: '#4caf50' });
power.off();
```

### `Line`

A polyline (`lv_line`) through `points` (relative to the object's top-left).
Omit `width`/`height` and the object sizes itself to the points, re-sizing on
`setPoints()`. `yInvert` flips the points within the height. Stroke comes
from the style's `lineWidth`, `lineColor`, `lineOpa` and `lineRounded`.

```ts
new Line({
  points: [
    { x: 0, y: 30 },
    { x: 40, y: 0 },
    { x: 80, y: 30 },
  ],
  style: { base: { lineWidth: 3, lineColor: '#e53935' } },
});
```

### `Scale`

Tick marks and labels along a line (`lv_scale`), linear or round. `mode` is
`horizontalTop`, `horizontalBottom`, `verticalLeft`, `verticalRight`,
`roundInner` or `roundOuter` (vertical scales run min at the bottom to max at
the top). `totalTickCount` ticks are spread over `min`–`max` with a major tick
every `majorTickEvery`; major ticks are labelled with their value or from
`labels`. Round scales use `angleRange` (270) and `rotation` (135).
`sections` recolor a value range, e.g. a red zone. The object's `style` is the
line and label text, `indicatorStyle` the major ticks, `itemsStyle` the minor
ticks. It draws the scale only; draw a needle with a `Line`. Not clickable.

```ts
new Scale({
  width: 220,
  height: 44,
  sections: [{ min: 70, max: 100, mainStyle: { lineColor: '#e53935' } }],
});
```

### `ImageButton`

A button drawn from per-state images (`lv_imagebutton`) instead of a style.
`images` maps `released`, `pressed`, `disabled` and the `checked*` states to a
`left` cap, a `right` cap and a `mid` image tiled between them, each a URL or
a decoded `CanvasImageSource`. A state with no image shows the `released`
one. `checkable` makes a click toggle `checked` (firing `valueChanged`). URL
sources load asynchronously, so pass `onLoad` to repaint.

```ts
new ImageButton({
  width: 120,
  height: 32,
  images: { released: { left: '/l.png', mid: '/m.png', right: '/r.png' } },
  onLoad: () => simulator.renderOnce(),
});
```

### `Textarea`

An editable text box (`lv_textarea`) with a caret, selection, word wrapping or a
single scrolling line (`oneLine`), a `placeholder`, and `passwordMode`
(`passwordChar` masks each character). It receives keys from a focus group, so
add it to `simulator.focusGroup` and click it (or Tab to it) before typing; it
also handles Shift+arrows and Ctrl/Cmd+A for selection, Up/Down in multi-line
mode, and pointer press and drag to place the caret and select. The caret only
shows while it has focus. `maxLength` and `acceptedChars` limit what can be
entered.

Events: `valueChanged` when the text changes, `ready` on Enter in one-line
mode, `cancel` on Escape. `setText()`, `insertText()`, `deleteBackward()` and
`moveCaret()` edit it from code. `placeholderStyle`, `selectionStyle` and
`cursorStyle` are the LVGL parts of the same names. Input arrives key by key,
so IME composition and paste are not handled.

```ts
const name = new Textarea({ width: 220, height: 36, oneLine: true, placeholder: 'Your name' });
simulator.focusGroup.add(name);
name.addEventListener('ready', () => console.log(name.text));
```

### `Keyboard`

An on-screen keyboard (`lv_keyboard`) with `textLower`, `textUpper`, `special`
and `number` layouts (the `ABC`, `abc` and `1#` keys switch between them). Set
`target` to a `Textarea` and keys type into it; backspace, the arrows and Enter
act on it too. The check key fires `ready` and the hide key fires `cancel` on
the keyboard, and every key fires `valueChanged` with the key's label in
`lastKey`. `gap` and `padding` space the keys; `itemsStyle` (with
`states.pressed`) and `controlKeyStyle` restyle them. A keyboard loaded from a
JSON scene has no target, so set `keyboard.target` in code afterwards.

```ts
const keyboard = new Keyboard({ width: 340, height: 160, target: name });
keyboard.addEventListener('ready', () => (keyboard.hidden = true));
```

### `Spinbox`

A number you step with the keys (`lv_spinbox`). The value is an **integer** with
a fixed count of `decimalDigits`, so there is no floating-point error: 12345
with two decimals shows as `123.45` (`decimalValue` gives the real number).
One digit is selected: Up/Down change the value by that digit's place (`step`),
Left/Right move the selection, and pressing a digit selects it. `min`, `max`
(limited to what `digitCount` digits can show) and `rollover` bound it. A sign
shows when the range includes negatives. `valueChanged` fires on a change and
`ready` on Enter.

```ts
const price = new Spinbox({ width: 120, height: 36, min: 0, value: 12345, decimalDigits: 2 });
```

### `Span`

Rich text (`lv_spangroup`): `spans` are runs that each override the group's text
color, size, family and `textDecor` (`'underline'` or `'strikethrough'`). Runs
wrap together and share a baseline, so mixed sizes line up. `mode` is `'break'`
(fixed width, height grows to the wrapped text, the default), `'fixed'` (keeps
its size and clips) or `'expand'` (one line, width grows). `maxLines` with
`overflow: 'ellipsis'` ends the last line in an ellipsis, `indent` indents the
first line, `lineSpacing` adds to every line, and the group's `textAlign`
aligns each line. A line can break between two spans even with no whitespace
between them. In `'break'` and `'expand'` mode the object resizes itself when
painted, so siblings in a flex or grid parent pick up the new size on the next
repaint.

```ts
new Span({
  width: 220,
  height: 60,
  spans: [
    { text: 'Rich ', style: { textColor: '#e53935' } },
    { text: 'text', style: { textFontSize: 22, textDecor: 'underline' } },
  ],
});
```

### `ArcLabel`

Text set along an arc (`lv_arclabel`, LVGL 9.3+). Each glyph is rotated to
stand on a circle of `radius`, running `direction` (`'clockwise'` or
`'counterClockwise'`) from `startAngle` for up to `sweepAngle` degrees, placed
by `align` within that sweep. `verticalAlign` puts the glyphs outside or inside
the circle, and `centerOffsetX`/`centerOffsetY` shift it. Text longer than the
sweep is cut off at its end. Glyph widths are measured one character at a time,
so kerning between glyphs is not applied.

```ts
new ArcLabel({ width: 150, height: 150, text: 'CURVED TEXT', radius: 55 });
```

### `Dropdown`

A closed box showing the selected option that opens a list to choose from
(`lv_dropdown`). Click it to open the list, click an option to pick it, and a
press anywhere else closes it. The list floats above everything else on the
screen (it is a `topLayer` object, so later siblings do not cover it and are not
clicked through it), opens `direction` `'down'` (default), `'up'`, `'left'` or
`'right'`, and is limited to the room left on screen (or `maxListHeight`),
scrolling beyond that and opening scrolled to the selection. With the keyboard,
Up/Down change the selection (and move the highlight while open), Enter or
Space opens it and then picks the highlighted option, and Escape closes it.
`text` shows fixed text (a placeholder) instead of the selection, `symbol`
replaces the arrow (`''` for none), `itemHeight` and `itemsStyle` shape the rows
and `selectedHighlight: false` turns the highlight off. `valueChanged` fires
when the selection changes; read `selectedIndex` / `selectedText`.

```ts
const fruit = new Dropdown({ width: 160, height: 36, options: ['Apple', 'Banana', 'Cherry'] });
fruit.addEventListener('valueChanged', () => console.log(fruit.selectedText));
```

### `Roller`

A drum of options with the centre row selected (`lv_roller`). Drag it (a flick
keeps it rolling a little, then it settles on a row), tap a row to roll to it,
or use the arrow keys. `visibleRows` sets how many rows show (the row height is
the roller's height divided by that), `infinite` wraps the options around like a
drum, and `selectedStyle` is the highlighted band (`LV_PART_SELECTED`).
`valueChanged` fires when the settled selection changes. Pass the simulator's
`animations` engine to ease the settling; without one it jumps to the resting
row. `setSelected(index, animate)` rolls to an option from code.

```ts
const month = new Roller({
  width: 100,
  height: 96,
  options: ['Jan', 'Feb', 'Mar', 'Apr'],
  animations: simulator.animations,
});
```

### `ButtonMatrix`

A grid of buttons in one object (`lv_buttonmatrix`). `map` lists the labels, with
a `'\n'` entry starting a new row, and `controls` gives each button (by
position) its relative `width` (1–15), and whether it is `hidden`, `disabled`,
`checkable` or starts `checked`. A click selects the button
(`selectedIndex` / `selectedText`) and fires `valueChanged`; checkable buttons
toggle, and with `oneChecked` exactly one is checked at a time, like radio
buttons. Sliding the pointer off a button before releasing cancels the click.
When focused, the arrow keys move `focusedIndex` and Enter or Space presses it.
`setMap()`, `setChecked()` and `setButtonControl()` change it from code;
`gap`, `padding` and `itemsStyle` (with `states.pressed`, `checked` and
`disabled`) restyle it.

```ts
const modes = new ButtonMatrix({
  width: 220,
  height: 84,
  map: ['Home', 'Play', 'Stop', '\n', 'Prev', 'Next'],
  controls: [{ checkable: true, checked: true }, undefined, { disabled: true }],
});
```

### `List`

A scrollable vertical list (`lv_list`). Add section headings with `addText()` and
pressable rows with `addButton(text, icon?)` (the icon is any glyph or short
string, like LVGL's `LV_SYMBOL_*`). Rows are as wide as the list, `itemHeight`
sets the button row height, and the list scrolls vertically when they overflow
(drag, wheel or throw, like any scrollable). React to a row with its own
`clicked` event or `list.onItemClicked(listener)`, which returns a function that
stops listening. `removeItem()` takes a row out; `items` and `buttons` list the
rows.

```ts
const menu = new List({ width: 220, height: 110 });
menu.addText('Files');
menu.addButton('New', '+');
menu.onItemClicked((item) => console.log(item.text));
```

### Radio buttons (`CheckboxGroup`)

LVGL has no radio widget; its examples uncheck the siblings in a callback. A
`CheckboxGroup` does that for you: checkboxes in one group are exclusive,
drawn round with a dot, and clicking the checked one leaves it checked unless
the group is created with `allowUncheck: true`. Pass the group as a checkbox's
`group` option (or call `group.add(checkbox)`); when one is clicked, each box it
unchecked and the one checked all fire `valueChanged`. `checkbox.setChecked()`
respects the group but fires no event. `group.checked` is the checked one.

```ts
const sizes = new CheckboxGroup();
for (const text of ['Small', 'Medium', 'Large']) {
  screen.addChild(new Checkbox({ width: 110, height: 24, text, group: sizes }));
}
```

### `Win`

A window with a header bar over a content area (`lv_win`). The header is a flex
row: `addTitle(text)` adds a title that takes the free width, and
`addButton(text, width?)` adds a button (square by default, so a glyph works as
an icon). Put your own widgets in `win.content`. `headerHeight`, `headerStyle`
and `contentStyle` shape it. The header is always on top.

```ts
const win = new Win({ width: 300, height: 200, title: 'Settings' });
win.addButton('\u00d7').addEventListener('clicked', () => win.parent?.removeChild(win));
win.content.addChild(new Label({ x: 12, y: 12, width: 200, height: 20, text: 'Hello' }));
```

### `Tabview`

Pages you switch between with a bar of tabs (`lv_tabview`). `addTab(name)` returns
the page (a `Container`) to fill; `tabs: ['A', 'B']` adds empty ones up front.
The bar sits on `tabPosition` `'top'` (default), `'bottom'`, `'left'` or `'right'`,
`tabBarSize` thick. The pages lie side by side in a scroller that snaps to a
whole page, so a swipe, a throw and a click all land on a page; a page taller
than the view scrolls vertically on its own. The line under the active tab slides
along with a swipe (`indicatorColor`, `indicatorThickness`). `setActive(index)`
switches from code, a horizontal wheel or trackpad steps one page per gesture, and `valueChanged` fires when the active tab changes
(`activeIndex`). Pass the simulator's `animations` to ease clicks and
`setActive(index, true)`. `tabStyle` (with `states.checked` and `states.pressed`)
and `barStyle` restyle the bar.

```ts
const tabs = new Tabview({ width: 320, height: 200, tabs: ['Home', 'Chat'] });
tabs.pages[0]?.addChild(new Label({ x: 12, y: 12, width: 200, height: 20, text: 'Home' }));
```

### `Tileview`

A grid of full-size tiles you swipe between (`lv_tileview`). `addTile(col, row,
directions?)` returns the tile (a `Container`) to fill; the first tile added is
active. The view scrolls one tile at a time toward neighbours that exist and that
the current tile allows (`directions: { right: false }` forbids leaving that way;
the default allows all), and snaps onto a whole tile. `setActiveTile(col, row)`
and the arrow keys move from code or a keyboard, `activeTile` reads it, and
`valueChanged` fires when it changes. Pass `animations` to ease moves.

```ts
const tiles = new Tileview({ width: 200, height: 120 });
tiles.addTile(0, 0);
tiles.addTile(1, 0, { left: true, right: false });
```

### `Msgbox`

A message box (`lv_msgbox`) with a title, wrapped `text`, an optional
`closeButton` and footer `buttons`. Its height follows the text. A footer button
fires `valueChanged` with its index in `lastButtonIndex` (and label in
`lastButtonText`) and does not close the box: call `close()` yourself. The close
button and Escape fire `cancel` and close it. With `modal: true` the object is a
dimmed backdrop the size of `width` x `height` (the screen), on the top layer so
it covers and blocks clicks to everything under it, with a `boxWidth`-wide box
centred in it; `dismissOnBackdrop: true` closes it, firing `cancel`, when the
dimmed area is clicked. Add it to a screen to show it and `close()` to hide it.
The first frame wraps text with an estimate of the font's width and the next uses
the real one.

```ts
const box = new Msgbox({
  width: 400,
  height: 300,
  modal: true,
  title: 'Delete file?',
  text: 'This cannot be undone.',
  buttons: ['Cancel', 'Delete'],
});
box.addEventListener('valueChanged', () => box.close());
simulator.screen.addChild(box);
```

### `Menu`

A page-based settings-style menu (`lv_menu`). `createPage(title?)` returns a
page to fill with `addItem(text, { icon, page })`, `addSection(title?)` (a framed
group with its own `addItem`) and `addSeparator()`. An item with a `page` shows a
chevron and opens that page, pushing it so the header's back button returns to
the previous one; `setPage(page)` shows a root page and clears the history, and
`push()`, `back()`, `currentPage`, `canGoBack` and `historyDepth` drive it from
code. `setSidebarPage(page)` keeps a page on the left (`sidebarWidth`); its items
replace the main page instead of stacking. The header shows the page title and the
back button (only when there is somewhere to go back, unless `alwaysShowBack`),
and is left out when there is neither. `valueChanged` fires when the page on show
changes. Pages scroll when their rows overflow.

```ts
const menu = new Menu({ width: 320, height: 240 });
const settings = menu.createPage('Settings');
const display = menu.createPage('Display');
settings.addItem('Display', { page: display });
display.addItem('Brightness');
menu.setPage(settings);
```

### `Table`

A grid of text cells (`lv_table`). Make it from `cells` (text by row then column)
or a `rows` x `columns` count, and set text later with `setCell(row, col, text)`,
which grows the table to include the cell. Columns are `columnWidths` wide
(100 by default, or `defaultColumnWidth`); text wraps to the cell's width and the
row grows to fit it, or with the `crop` flag stays on one line and is cut off at the
edge. A cell with `mergeRight` merges into the one on its right, so its text spans
both columns (`setCellFlags(row, col, { mergeRight: true, crop: true })`). The
first `headerRows` rows use `headerStyle`. The table scrolls when its content is
larger than it is. Click a cell to select it: `valueChanged` fires and
`selectedCell` says which (a merged cell is selected as its leftmost cell); a drag
scrolls instead of selecting. With focus, the arrow keys move the selection.
`cellStyle` is the cells' `LV_PART_ITEMS` (`states.pressed` for the cell being
pressed, `states.checked` for the selected one). The first frame wraps text with an
estimate of the font's width and the next uses the real one.

```ts
const prices = new Table({
  width: 320,
  height: 160,
  headerRows: 1,
  columnWidths: [160, 60, 100],
  cells: [
    ['Item', 'Qty', 'Price'],
    ['Apple', '3', '$1.20'],
  ],
});
prices.addEventListener('valueChanged', () => console.log(prices.selectedCell));
```

### `Calendar`

A month view (`lv_calendar`): weekday labels over a grid of six weeks, with the days
of the neighbouring months dimmed (clicking one moves to its month). It never reads
the clock, so pass `today` to ring it; `selected` is the filled day and `highlighted`
marks dates such as days with events. Dates are `{ year, month, day }` with the
month 1 to 12. `year` and `month` choose what is shown first (the selected or
today's month by default), `firstDayOfWeek` is 0 for Sunday (the default) or 1 for
Monday and so on, and `setShownMonth(year, month)` and `selectDate(date)` drive it
from code. Click a day to select it (`valueChanged` fires, `selectedDate` says
which). The header changes month with arrows (`header: 'arrow'`, the default) or with a
month and a year dropdown (`header: 'dropdown'`, with `yearRange` for the years
offered). With focus the arrow keys move the selection a day or a week and
PageUp/PageDown change month. `headerStyle` and `dayStyle` restyle it (`dayStyle`
states: `pressed`, `checked` for the selected day, `disabled` for other months' days).

```ts
const calendar = new Calendar({
  width: 336,
  height: 260,
  today: { year: 2026, month: 11, day: 22 },
  highlighted: [{ year: 2026, month: 11, day: 5 }],
});
calendar.addEventListener('valueChanged', () => console.log(calendar.selectedDate));
```

### `Chart`

Plots data series as lines, bars or scatter points (`lv_chart`). Choose with
`chartType` (`'line'` by default, `'bar'` or `'scatter'`), give each series room for
`pointCount` values, and set the y range with `yMin` and `yMax` (0 to 100 by default;
scatter charts also have `xMin` and `xMax`). `addSeries({ color, values })` returns a
series; fill it with `setValues`, `setValueAt` or live with `setNextValue`, which
drops the oldest point (`updateMode: 'shift'`, the default) or overwrites it in place
(`'circular'`, drawn oldest first). A `null` value is a gap and breaks the line. A
scatter series takes `setNextPoint(series, x, y)`. `horizontalDivisions` and
`verticalDivisions` are the grid lines, edges included. Press a chart and
`pressedPoint` is the bar group, nearest line point or nearest scatter point under the
pointer. Set `series.hidden` to leave a series out without losing its data. Values
outside the range are clipped. There are no axis ticks or cursors: put a `Scale` or
`Label`s beside the chart.

```ts
const chart = new Chart({ width: 336, height: 160, pointCount: 8 });
const temperature = chart.addSeries({ color: '#f44336' });
setInterval(() => chart.setNextValue(temperature, Math.random() * 100), 1000);
```

### `AnimImg`

A frame-sequence animation (`lv_animimg`). Pass `frames` (drawables such as
`ImageBitmap`s or canvases) and/or `srcs` (URLs, loaded in order; a frame that
fails to load is skipped). `durationMs` is the time for one pass over all frames
(1000 by default) and `repeatCount` is the number of passes (`Infinity` by default);
after the last pass the final frame stays. It plays from construction unless
`autoStart` is `false`; `start()` restarts from the first frame and `stop()` rewinds.
The frame comes from the clock at paint time, so it moves under `simulator.start()`
and shows one frame under `renderOnce()`. Until a frame is available it draws the
same placeholder box as `ImageWidget`. It is not clickable by default.

```ts
const spinnerFrames = new AnimImg({
  width: 64,
  height: 64,
  srcs: ['f0.png', 'f1.png', 'f2.png'],
  durationMs: 600,
});
```

### `Gif`

An animated GIF (`lv_gif`). Give it `src` (a URL, fetched) or `data` (an
`ArrayBuffer`). It decodes every frame with the browser's WebCodecs `ImageDecoder`
(Chromium-based browsers and recent Safari; check with `isImageDecoderAvailable()`),
then shows each frame for its own delay (delays under 20 ms count as 100 ms, as in
browsers) and follows the file's loop count. `onLoad` fires when the frames are ready
and `onError` gets a descriptive `Error` if the fetch or decode fails (the placeholder
box stays, and `loadError` keeps the error). `autoStart: false` waits for `start()`;
`stop()` rewinds. Like `AnimImg` it reads the clock at paint time. Pass `frames` for
pre-decoded frames, or `decode` to use another decoder (for example where
`ImageDecoder` is missing). Frames stay in memory as `ImageBitmap`s, so large GIFs
cost memory. It is not clickable by default.

```ts
const spinner = new Gif({ width: 64, height: 64, src: '/loading.gif', onError: console.error });
```

### `QrCode`

A QR Code (`lv_qrcode`). Give it `text` and, if you like, `errorCorrection`
(`'L'`, `'M'` by default, `'Q'` or `'H'`). A pure TypeScript encoder picks the smallest
version (1 to 40) that fits, in numeric, alphanumeric or byte (UTF-8) mode. Modules are
drawn as whole pixels at the largest size that fits, centred, in `darkColor` on
`lightColor`. Like LVGL there is no quiet zone by default; scanners want four modules
of light around the symbol, so set `quietZoneModules: 4` (or leave room around it).
`update(text, level?)` re-encodes and returns `false` if the text does not fit (`error`
then says why and only the light box is drawn). `encodeQr()` is exported if you want
the module matrix itself. It is not clickable by default.

```ts
const code = new QrCode({
  width: 128,
  height: 128,
  text: 'https://example.com',
  quietZoneModules: 4,
});
if (!code.update('https://example.com/other')) {
  console.error(code.error);
}
```

### `Barcode`

A 1-D barcode (`lv_barcode`). Give it `text` and a `format`: `'code128'` (default;
printable ASCII, switching between subsets B and C for the shortest symbol),
`'code39'` (`0-9 A-Z - . space $ / + %`, lowercase is upper-cased) or `'ean13'` (12
digits, the check digit is added, or 13 digits, which are checked). Bars span the full
height; each module is a whole number of pixels wide, at the widest that fits, and the
symbol is centred. Set `darkColor`/`lightColor`, and `quietZoneModules` for the blank
margin scanners need (about 10 for Code 128 and Code 39, 9 for EAN-13; the default is 0
as in LVGL). `update(text, format?)` re-encodes and returns `false` if the text is
unsupported (`error` says why and only the light box is drawn). `encodeBarcode()` is
exported for the raw modules. The human-readable text under the bars is not drawn:
add a `Label`. It is not clickable by default.

```ts
const code = new Barcode({ width: 300, height: 50, text: 'LVGL-2026', quietZoneModules: 10 });
```

### `Canvas`

A surface you draw on from code (`lv_canvas`). The pixels live in an off-screen
buffer the size of the widget (or `bufferWidth` by `bufferHeight`), drawn 1:1 from
the widget's top-left and never smoothed. Draw with `fillBackground`, `setPixel`,
`fillRect`, `strokeRect`, `fillCircle`, `drawLine`, `drawArc` (degrees clockwise,
0 at 3 o'clock), `drawText` and `drawImage`; `getPixel` reads one back, `clear`
erases, and `context` is the raw 2D context for anything else. Drawing is permanent
until cleared, and the widget's own border is hidden under the buffer. The buffer is
an `OffscreenCanvas` where there is one; pass `createBuffer` to use another, or where
a host cannot make one every call does nothing.

```ts
const canvas = new Canvas({ width: 200, height: 100, backgroundColor: '#fafafa' });
canvas.fillRect(10, 10, 60, 40, { color: '#2196f3', radius: 8 });
canvas.drawText('Hello', 100, 30, { fontSize: 18 });
```

## Styling & state

Every widget's paint properties are a **`StyleSet`** (`src/style/Style.ts`)
— a `base` `Style` plus optional per-state overrides, mirroring LVGL's
part/state model:

```ts
interface Style {
  bgColor?: string; // '#rrggbb'
  bgOpa?: number; // 0-255, LVGL's LV_OPA_* scale (not CSS's 0-1)
  borderWidth?: number;
  borderColor?: string;
  radius?: number;
  padTop?: number;
  padRight?: number;
  padBottom?: number;
  padLeft?: number;
  textColor?: string;
  textFontFamily?: string;
  textFontSize?: number;
  opa?: number; // overall object opacity, 0-255
}

interface StyleSet {
  base: Style;
  states?: Partial<Record<'checked' | 'focused' | 'pressed' | 'disabled', Partial<Style>>>;
}
```

States are resolved against whichever of `checked`/`focused`/`pressed`/
`disabled` are currently active on the object (`pressed`/`disabled`/
`focused` are plain fields on every `LvObject`; `checked` is added by
`Checkbox`/`Switch`). If more than one is active at once, a fixed priority
order applies (`checked` < `focused` < `pressed` < `disabled`, lowest to
highest) — e.g. a disabled _and_ pressed object resolves as disabled, since
a disabled control isn't really pressable:

```ts
new Button({
  width: 160,
  height: 36,
  text: 'Custom pressed color',
  style: { base: {}, states: { pressed: { bgColor: '#8e24aa' } } },
});
```

Widgets with more than one LVGL "part" expose extra named `StyleSet`
fields, resolved the same way against the same active states:
`Checkbox.indicatorStyle`, `Switch.knobStyle`, `Slider.indicatorStyle` /
`Slider.knobStyle`.

Many widgets also accept flat convenience options (`Label.textColor`,
`Button.backgroundColor`, etc.) as sugar over `style.base` — use whichever
reads better for your case; an explicit `style.base` value always wins over
an unset convenience option.

## Layout

`Container` (including `screen`) can arrange its children with a `layout`:

**Flex** (`{ type: 'flex', ... }`), mirroring LVGL's flex container:

| Field        | Values                                                                                          | Default    |
| ------------ | ----------------------------------------------------------------------------------------------- | ---------- |
| `direction`  | `'row'` \| `'column'`                                                                           | `'row'`    |
| `wrap`       | `'nowrap'` \| `'wrap'`                                                                          | `'nowrap'` |
| `mainAlign`  | `'start'` \| `'center'` \| `'end'` \| `'space_between'` \| `'space_around'` \| `'space_evenly'` | `'start'`  |
| `crossAlign` | `'start'` \| `'center'` \| `'end'`                                                              | `'start'`  |
| `rowGap`     | Gap between rows (the cross axis when `direction: 'row'`, the main axis when `'column'`)        | `0`        |
| `columnGap`  | Gap between columns (the main axis when `'row'`, the cross axis when `'column'`)                | `0`        |

Children can also set `flexGrow` (share of free main-axis space to grow
into, consumed before alignment runs — same semantics as CSS flex-grow).

**Grid** (`{ type: 'grid', ... }`):

```ts
new Container({
  width: 168,
  height: 88,
  layout: { type: 'grid', columns: [80, 80], rows: [40, 40], columnGap: 8, rowGap: 8 },
});
```

`columns`/`rows` are explicit pixel track sizes (required — this is a live
layout engine, not one that measures children). Children auto-place in
row-major order unless they set `gridColumn`/`gridRow` (0-based) explicitly;
`gridColumnSpan`/`gridRowSpan` span multiple tracks, including the gaps
between them.

## Events & interaction

`createSimulator` wires pointer/touch input onto its canvas automatically
(`attachInteraction`, `src/interaction/InteractionController.ts`) —
there's no separate setup step. It hit-tests the pointer against the
object tree (deepest/topmost object under the cursor, skipping `disabled`
objects) and dispatches LVGL-style events through
`addEventListener`/`dispatchEvent`, mirroring `lv_obj_add_event_cb`:

| Event                                  | Fires when                                                                                             |
| -------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| `pressed`                              | A pointer goes down on the object                                                                      |
| `released`                             | The pointer that pressed it is released or cancelled                                                   |
| `clicked`                              | A release lands back on the same object it was pressed on                                              |
| `valueChanged`                         | A widget's own value changes (`Checkbox`/`Switch` toggling, `Slider` dragging)                         |
| `pressLost`                            | The press turned into a scroll, so no `released`/`clicked` will follow                                 |
| `longPressed`                          | Held for 400 ms without moving more than 10 px                                                         |
| `longPressedRepeat`                    | Every 100 ms after `longPressed` while still held                                                      |
| `gesture`                              | Released after a 50 px+ swipe (`event.direction`: `left`/`right`/`top`/`bottom`), instead of `clicked` |
| `scrollBegin` / `scroll` / `scrollEnd` | A scroll gesture or throw starts, moves, and settles                                                   |
| `key`                                  | A key reaches the focused object (`event.key`)                                                         |
| `focused` / `defocused`                | A `FocusGroup` moves focus onto / off the object                                                       |

```ts
button.addEventListener('clicked', (event) => {
  console.log(event.target === button); // true — every event carries { target }
});
button.removeEventListener('clicked', handler); // also available
```

To make a custom widget draggable like `Slider`, implement
`PointerDraggable` (`src/interaction/PointerDraggable.ts`) —
`handlePointerPosition(localX, localY)`, called on press and on every move
while your widget is the active (pointer-captured) target, with the
position local to your widget's own top-left corner. The interaction
controller duck-types for this interface rather than special-casing
specific classes, so any widget can opt in.

## Scrolling

Any object whose children overflow it scrolls (`scrollable`, default
`true`): drag, mouse wheel, or the API. Content is clipped to the object, a
scrollbar shows per `scrollbarMode` (`'auto'` default, `'on'`, `'active'`,
`'off'`), a fast release throws the content, and a child at its scroll
limit passes the drag to its scrolling parent (like LVGL's scroll chain).

```ts
const list = new Container({
  width: 200,
  height: 120,
  layout: { type: 'flex', direction: 'column' },
  scrollDirection: 'vertical', // 'all' (default) | 'horizontal' | 'none'
  scrollSnapY: 'start', // settle on the nearest child edge: 'start' | 'center' | 'end'
});
list.scrollTo(0, 80); // clamped to list.getScrollRange(); dispatches `scroll`
list.scrollBy(0, 20);
list.scrollToView(someChild);
```

Padding counts toward the scrollable area only when the container applies it
through a flex/grid `layout`; manually positioned children are measured
against the border box. Per-object flags: `hidden`, `clickable`, `floating`,
`ignoreLayout` (the last two keep a child out of flex/grid layout) and
`topLayer` (paints the object and its subtree above everything else and tests
it for clicks first, as an open `Dropdown` list needs). `lastPointer` is where the
pointer last pressed or released on an object, in its own coordinates (they follow a
scrolling parent), so a `clicked` listener can tell which part was hit without the
widget taking over dragging, which would stop it scrolling.

## Focus & keyboard input

`simulator.focusGroup` is a `FocusGroup` (`lv_group_t`). Add the objects
keys should reach; the first one added takes focus, pressing an object in
the group focuses it, and a focused object draws the theme's focus outline
(set `outlineWidth` yourself to override, or `0` to hide it) and applies
`style.states.focused`.

```ts
simulator.focusGroup.add(okButton);
simulator.focusGroup.add(cancelButton);
okButton.addEventListener('key', (event) => console.log(event.key));
```

`'keypad'` mode (default): Tab / Shift+Tab move focus, Enter clicks the
focused object, everything else arrives as a `key` event. `'encoder'` mode:
arrows move focus until Enter puts an `editable` object into edit mode
(arrows then arrive as `key` events until Enter/Escape). Click the canvas
(it is focusable) before typing.

## Animations

`simulator.animations` is an `lv_anim`-style engine that repaints the canvas
while anything runs — no `start()` needed.

```ts
simulator.animations.start({
  from: 0,
  to: 100,
  durationMs: 400,
  easing: 'easeOut', // linear | easeIn | easeOut | easeInOut | overshoot | bounce | step
  repeatCount: Infinity,
  playbackDurationMs: 400, // ping-pong back to `from`
  onUpdate: (value) => {
    slider.value = value;
  },
});
```

`startTimeline(engine, [{ atMs, animation }, ...])` sequences several, and
`createAnimationEngine({ now, scheduler: null })` gives a manually ticked
engine for tests.

## Scenes (JSON UIs)

A whole subtree can come from plain JSON via `loadScreen()` instead of
manual `new Widget()`/`addChild()` calls — see
[`docs/SCENE_SCHEMA.md`](./SCENE_SCHEMA.md) for the complete, versioned
schema (every field maps 1:1 onto a widget's constructor options):

```ts
import { loadScreen, type Scene } from '@richardmcquiston01/lvgl-simulator';

const scene: Scene = {
  version: 1,
  width: 200,
  height: 40,
  layout: { type: 'flex', columnGap: 8 },
  children: [{ type: 'button', width: 90, height: 32, text: 'OK' }],
};

simulator.screen.addChild(loadScreen(scene));
```

`loadScreen()` throws if the scene's `version` doesn't match the schema
version this build supports (naming both), so a producer built against a
stale/newer schema fails loudly rather than misrendering silently. Scene
import is currently one-way — there's no `Container` → `Scene` serializer.

## Navigation (multi-view UIs)

`createSimulator()` gives you one `screen`, but a real UI is usually more
than one page — a home screen with a button that opens a Settings screen,
say. `createNavigator()` (`src/navigation/Navigator.ts`) manages that: it
mounts one "view" (any `LvObject`, typically a `Container` built the same
way you'd build `screen`'s contents) under a screen at a time, and keeps a
back-stack so a "Back" button can return to whatever was showing before —
mirroring LVGL's `lv_screen_load()` plus the navigation history LVGL itself
doesn't track:

```ts
import {
  Container,
  createNavigator,
  createSimulator,
  Button,
} from '@richardmcquiston01/lvgl-simulator';

const simulator = createSimulator(document.getElementById('app')!, { width: 320, height: 240 });

const home = new Container({ width: 320, height: 240, padding: 16 });
const settings = new Container({ width: 320, height: 240, padding: 16 });

const openSettings = new Button({ width: 120, height: 32, text: 'Settings' });
const back = new Button({ width: 120, height: 32, text: 'Back' });
home.addChild(openSettings);
settings.addChild(back);

const navigator = createNavigator(simulator.screen, home, simulator.renderOnce);
openSettings.addEventListener('clicked', () => navigator.push(settings));
back.addEventListener('clicked', () => navigator.pop());
```

`createNavigator(screen, initialView, render, options?)` takes over
`screen`'s children — it mounts `initialView` immediately, clearing
anything already there. `push(view)` swaps in a new view and remembers the
current one; `pop()` (a no-op if there's nothing to return to) restores it.
`render` is called after every swap, so pass `simulator.renderOnce` (or any
function that repaints) to keep the canvas in sync automatically — you
don't need to call it yourself after navigating. `current`, `depth`
(`0` at the initial view), and `canPop` reflect the navigator's state at
any point. An optional `maxDepth` caps how many `push()`es are allowed
above the initial view — `push()` throws once reached, which is useful for
bounding how deep an embedded-style UI's navigation can go.

Since `push`/`pop` only ever swap `screen`'s single child, this needs no
changes to `createSimulator`, the render loop, or pointer interaction —
hit-testing and rendering already walk whatever's currently mounted there.

## Framework integration

The library is framework-agnostic — `createSimulator` just needs a DOM
element to mount into. A React example, since it's the most common case
needing explicit mount/unmount handling:

```tsx
import { useEffect, useRef } from 'react';
import { createSimulator, Button, Label } from '@richardmcquiston01/lvgl-simulator';

function LvglPreview() {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!containerRef.current) return;

    const simulator = createSimulator(containerRef.current, { width: 320, height: 240 });
    const label = new Label({ width: 200, height: 20, text: 'Ready' });
    simulator.screen.addChild(label);
    simulator.renderOnce();

    return () => simulator.destroy(); // stop the render loop, detach pointer listeners
  }, []);

  return <div ref={containerRef} />;
}
```

For Vue/Svelte/plain HTML, the pattern is the same: create the simulator
once the target element exists (`onMounted`, `mount()`, or just a
`<script type="module">` after the element in markup), and call
`destroy()` when it's removed.

## Troubleshooting

- **"Cannot find module '.../dist/...'" when importing the package.**
  This was a real bug in the `0.1.0` release (fixed in `0.1.1` — see
  `CHANGELOG.md`). Make sure you're on `0.1.1` or later:
  `npm view @richardmcquiston01/lvgl-simulator version`.
- **"Failed to acquire a 2D rendering context" / running outside a
  browser.** This library needs a real `<canvas>` 2D context, which plain
  Node.js and jsdom don't provide out of the box (jsdom throws "Not
  implemented: HTMLCanvasElement's getContext()" without the separate
  `canvas` npm package installed). In a server-rendered framework
  (Next.js, Nuxt, SvelteKit, etc.), only call `createSimulator` on the
  client — inside `useEffect`/`onMounted`/a browser-only guard, never at
  module scope or during SSR.
- **Canvas looks blurry on a high-DPI display.** `createSimulator`'s
  `devicePixelRatio` option defaults to `window.devicePixelRatio`, which
  should already handle this — only pass it explicitly if you need a
  different scale (e.g. rendering at a fixed resolution for a screenshot).
- **A style override isn't taking effect.** State overrides in
  `style.states` are shallow per-state replacements, not deep merges — if
  you override `states.pressed`, you replace the widget's _entire_ default
  pressed style for that state, not just the properties you listed.
- **Widgets aren't showing up after `addChild`.** Adding children doesn't
  repaint by itself — call `simulator.renderOnce()` (or `start()` the
  render loop) after changing the tree, same as after any state change
  made outside of `clicked`/`valueChanged` handlers (which already
  don't auto-repaint either — see the Quick Start example).

## Where to go next

- [`docs/SCENE_SCHEMA.md`](./SCENE_SCHEMA.md) — full JSON scene format
- [`docs/FIDELITY_BASELINE.md`](./FIDELITY_BASELINE.md) — what the visual
  regression suite covers for the current widget set
- [`docs/PLAN.md`](./PLAN.md) — architecture rationale and the full
  multi-stage development plan
- [`docs/ROADMAP.md`](./ROADMAP.md) — current status and open items
- `playground/` — a live, interactive gallery of everything in this guide
  (`npm run dev` after cloning the repo)
