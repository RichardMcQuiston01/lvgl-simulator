# Scene description schema

This is the JSON-serializable format `loadScreen()` (`src/scene/loadScreen.ts`)
consumes to build a widget tree — see `docs/PLAN.md`, Stage 5. It's
documented here on its own terms, independent of any specific producer
(a hand-authored fixture, a design tool export, or — someday — an adapter
from `html-to-lvgl`'s own internal AST). Anyone producing a `Scene` only
needs this document; they don't need to know anything about this
library's internals or about the converter engine.

The types themselves live in `src/scene/SceneSchema.ts` and are the
normative source of truth (this document explains and gives examples;
that file is what `loadScreen()` actually type-checks against). Every
field maps 1:1 onto some widget's constructor options — see
`docs/PLAN.md`'s Stage 3 notes on `Style`'s own 1:1 mapping to LVGL's
`style_*` attributes, which this schema embeds directly.

## Versioning

Every `Scene` carries a `version` field, currently `1`
(`SCENE_SCHEMA_VERSION`). `loadScreen()` throws if a scene's `version`
doesn't match the version this build of the library supports, naming
both in the error — a producer built against a different version fails
loudly, not with a subtly wrong render. A breaking change to the shapes
below bumps `SCENE_SCHEMA_VERSION`; this document and `SceneSchema.ts`
get a matching update.

## Shape

```ts
interface Scene {
  version: 1;
  width: number;
  height: number;
  style?: StyleSet; // see "Styling" below
  layout?: FlexLayout | GridLayout; // see "Layout" below
  padding?: number; // uniform inset shorthand for style.base.pad*
  children?: SceneNode[];
}
```

A `Scene`'s root is always a container — `width`/`height` size it (and
the canvas it's ultimately rendered into), matching what `createSimulator`
does with its own `screen`.

## Node types

Every entry in `children` is a `SceneNode`: a `type` tag plus that
widget's own fields. All of them also accept these common fields
(mirroring `LvObjectOptions`):

| Field                            | Meaning                                                        |
| -------------------------------- | -------------------------------------------------------------- |
| `x`, `y`                         | Position relative to the parent's content origin (default `0`) |
| `width`, `height`                | Size (required)                                                |
| `style`                          | A `StyleSet` — see "Styling"                                   |
| `flexGrow`                       | Share of a flex parent's free space this child grows into      |
| `gridColumn`, `gridRow`          | 0-based grid placement (omit to auto-place)                    |
| `gridColumnSpan`, `gridRowSpan`  | Grid cell span                                                 |
| `pressed`, `disabled`, `focused` | Initial LVGL-style state flags                                 |

### `container`

```json
{ "type": "container", "width": 200, "height": 100, "layout": { "type": "flex" }, "children": [] }
```

The only node type that may have `children`. `layout` and `padding` work
exactly as on `Scene`'s own root (a `Scene` is really just a container
with a version tag).

### `label`

```json
{ "type": "label", "width": 120, "height": 20, "text": "Hello", "textColor": "#000000" }
```

`text` (required), `textColor`, `fontSize`, `fontFamily`.

### `button`

```json
{ "type": "button", "width": 100, "height": 36, "text": "OK", "backgroundColor": "#2196f3" }
```

`text`, `backgroundColor`, `textColor`.

### `checkbox`

```json
{ "type": "checkbox", "width": 160, "height": 20, "text": "Agree", "checked": false }
```

`text`, `checked`, `indicatorStyle` (LVGL's `LV_PART_INDICATOR` — see
`src/widgets/Checkbox.ts`), `radioGroup`: a name that makes the checkbox a
radio button. Checkboxes anywhere in the same scene that share a name are one
group (checking one unchecks the others); the names are local to one
`loadScreen()` call.

### `switch`

```json
{ "type": "switch", "width": 44, "height": 24, "checked": true }
```

`checked`, `knobStyle` (LVGL's `LV_PART_KNOB`).

### `slider`

```json
{ "type": "slider", "width": 200, "height": 20, "min": 0, "max": 100, "value": 60 }
```

`min`, `max`, `value`, `indicatorStyle` (`LV_PART_INDICATOR`), `knobStyle`
(`LV_PART_KNOB`).

### `image`

```json
{ "type": "image", "width": 64, "height": 64, "src": "https://example.com/icon.png" }
```

`src` only. `ImageWidget`'s `image`/`onLoad` constructor options are a
live bitmap and a callback — neither is JSON-serializable, so they have
no place here; a scene can only ever reference an image by URL.

### `bar`

```json
{ "type": "bar", "width": 160, "height": 12, "min": 0, "max": 100, "value": 60, "mode": "normal" }
```

`min`, `max`, `value`, `startValue`, `mode` (`normal`, `symmetrical`,
`range`), `orientation` (`auto`, `horizontal`, `vertical`), `indicatorStyle`.

### `arc`

```json
{ "type": "arc", "width": 120, "height": 120, "value": 65, "bgStartAngle": 135, "bgEndAngle": 45 }
```

`min`, `max`, `value`, `bgStartAngle`, `bgEndAngle`, `rotation`, `mode`
(`normal`, `symmetrical`, `reverse`), `indicatorStyle`, `knobStyle`.

### `spinner`

```json
{ "type": "spinner", "width": 44, "height": 44, "spinTimeMs": 1000, "arcLengthDegrees": 60 }
```

`spinTimeMs`, `arcLengthDegrees`, `indicatorStyle`. `SpinnerOptions.now` is a
function and is not part of the schema.

### `led`

```json
{ "type": "led", "width": 20, "height": 20, "color": "#4caf50", "brightness": 255 }
```

`color`, `brightness` (0-255).

### `line`

```json
{
  "type": "line",
  "points": [
    { "x": 0, "y": 30 },
    { "x": 40, "y": 0 },
    { "x": 80, "y": 30 }
  ]
}
```

`points`, `yInvert`. The only node whose `width` and `height` are optional:
omitted, the line sizes itself to its points.

### `scale`

```json
{
  "type": "scale",
  "width": 220,
  "height": 44,
  "mode": "horizontalBottom",
  "min": 0,
  "max": 100,
  "sections": [{ "min": 70, "max": 100, "mainStyle": { "lineColor": "#e53935" } }]
}
```

`mode`, `min`, `max`, `totalTickCount`, `majorTickEvery`, `labelShow`,
`labels`, `angleRange`, `rotation`, `majorTickLength`, `minorTickLength`,
`sections` (each `min`, `max`, and partial `mainStyle`/`indicatorStyle`/
`itemsStyle`), `indicatorStyle`, `itemsStyle`.

### `imagebutton`

```json
{
  "type": "imagebutton",
  "width": 120,
  "height": 32,
  "checkable": true,
  "images": { "released": { "left": "/l.png", "mid": "/m.png", "right": "/r.png" } }
}
```

`images` (states `released`, `pressed`, `disabled`, `checkedReleased`,
`checkedPressed`, `checkedDisabled`, each with `left`/`mid`/`right` URLs),
`checkable`, `checked`. Only URLs are representable; `ImageButtonOptions`'
decoded drawables and `onLoad` callback are not.

### `textarea`

```json
{ "type": "textarea", "width": 220, "height": 36, "oneLine": true, "placeholder": "Your name" }
```

`text`, `placeholder`, `oneLine`, `passwordMode`, `passwordChar`, `maxLength`,
`acceptedChars`, `blinkMs`, `placeholderStyle`, `selectionStyle`, `cursorStyle`.
`TextareaOptions.now` is a function and is not part of the schema.

### `keyboard`

```json
{ "type": "keyboard", "width": 340, "height": 160, "mode": "textLower" }
```

`mode` (`textLower`, `textUpper`, `special`, `number`), `gap`, `padding`,
`itemsStyle`, `controlKeyStyle`. `KeyboardOptions.target` is a live widget that a
scene cannot reference, so a loaded keyboard has no target: set
`keyboard.target` in code after `loadScreen()`.

### `spinbox`

```json
{ "type": "spinbox", "width": 120, "height": 36, "min": 0, "value": 12345, "decimalDigits": 2 }
```

`value` (an integer, see `decimalDigits`), `min`, `max`, `digitCount`,
`decimalDigits`, `step`, `rollover`, `cursorStyle`.

### `span`

```json
{
  "type": "span",
  "width": 220,
  "height": 60,
  "spans": [
    { "text": "Rich ", "style": { "textColor": "#e53935" } },
    { "text": "text", "style": { "textFontSize": 22, "textDecor": "underline" } }
  ]
}
```

`spans` (each a `text` and an optional partial `style`), `mode` (`fixed`,
`break`, `expand`), `overflow` (`clip`, `ellipsis`), `maxLines`, `indent`,
`lineSpacing`.

### `arclabel`

```json
{ "type": "arclabel", "width": 150, "height": 150, "text": "CURVED TEXT", "radius": 55 }
```

`text`, `radius`, `startAngle`, `sweepAngle`, `direction` (`clockwise`,
`counterClockwise`), `align` (`left`, `center`, `right`), `verticalAlign`
(`outside`, `inside`), `centerOffsetX`, `centerOffsetY`.

### `dropdown`

```json
{
  "type": "dropdown",
  "width": 160,
  "height": 36,
  "options": ["Apple", "Banana", "Cherry"],
  "selected": 1
}
```

`options`, `selected`, `direction` (`down`, `up`, `left`, `right`), `text`
(shown instead of the selection), `symbol`, `itemHeight`, `maxListHeight`,
`selectedHighlight`, `itemsStyle`.

### `roller`

```json
{ "type": "roller", "width": 100, "height": 96, "options": ["Jan", "Feb", "Mar"], "selected": 1 }
```

`options`, `selected`, `visibleRows`, `infinite`, `selectedStyle`. A scene
cannot supply an animation engine, so a loaded roller jumps to its resting row;
create it in code with `animations` to ease the settling.

### `buttonmatrix`

```json
{
  "type": "buttonmatrix",
  "width": 220,
  "height": 84,
  "map": ["Home", "Play", "Stop", "\n", "Prev", "Next"],
  "controls": [{ "checkable": true, "checked": true }, null, { "disabled": true }]
}
```

`map` (a `"\n"` entry starts a new row), `controls` (one entry per button, in
order: `width` 1–15, `hidden`, `disabled`, `checkable`, `checked`; `null` for a
button with no flags), `oneChecked`, `gap`, `padding`, `itemsStyle`.

### `list`

```json
{
  "type": "list",
  "width": 220,
  "height": 110,
  "items": [{ "kind": "text", "text": "Files" }, { "text": "New", "icon": "+" }, { "text": "Open" }]
}
```

`items` (each a `text`, an optional `icon`, and a `kind` of `button`, the
default, or `text` for a section heading), `itemHeight`.

### `win`

```json
{
  "type": "win",
  "width": 300,
  "height": 200,
  "title": "Settings",
  "headerButtons": [{ "text": "x" }],
  "children": [{ "type": "label", "x": 12, "y": 12, "width": 200, "height": 20, "text": "Hello" }]
}
```

`title`, `headerHeight`, `headerButtons` (each a `text` and optional `width`),
`headerStyle`, `contentStyle`. `children` are built into the window's content
area, not the header.

### `tabview`

```json
{
  "type": "tabview",
  "width": 320,
  "height": 200,
  "tabs": [
    {
      "name": "Home",
      "children": [
        { "type": "label", "x": 12, "y": 12, "width": 200, "height": 20, "text": "Home" }
      ]
    },
    { "name": "Chat" }
  ]
}
```

`tabs` (each a `name` and the `children` of that tab's page), `tabPosition`
(`top`, `bottom`, `left`, `right`), `tabBarSize`, `barStyle`, `tabStyle`,
`indicatorColor`, `indicatorThickness`.

### `tileview`

```json
{
  "type": "tileview",
  "width": 200,
  "height": 120,
  "tiles": [
    { "col": 0, "row": 0, "directions": { "left": false }, "children": [] },
    { "col": 1, "row": 0 }
  ]
}
```

`tiles` (each a `col`, `row`, optional `directions` of `left`, `right`, `top` and
`bottom` booleans, default all allowed, and the `children` of that tile). The
first tile listed is the active one.

### `msgbox`

```json
{
  "type": "msgbox",
  "width": 260,
  "title": "Delete file?",
  "text": "This cannot be undone.",
  "buttons": ["Cancel", "Delete"],
  "closeButton": true
}
```

`title`, `text`, `buttons`, `closeButton`, `modal`, `boxWidth`,
`dismissOnBackdrop`, `boxStyle`. `height` is required when `modal` (the backdrop
fills `width` x `height`) and otherwise ignored, as the box's height follows its
content.

### `menu`

```json
{
  "type": "menu",
  "width": 320,
  "height": 240,
  "pages": [
    {
      "id": "root",
      "title": "Settings",
      "items": [
        { "text": "Display", "page": "display" },
        { "kind": "separator" },
        { "kind": "section", "title": "More", "items": [{ "text": "About" }] }
      ]
    },
    { "id": "display", "title": "Display", "items": [{ "text": "Brightness" }] }
  ]
}
```

`pages` (each an `id`, a `title` and `items`), `rootPage` (an `id`; the first page
by default), `sidebarPage` (an `id`), `headerHeight`, `sidebarWidth`,
`itemHeight`, `alwaysShowBack`, `headerStyle`. An item is a `text` with an
optional `icon` and `page` (the `id` of the page it opens, which may be defined
later in the list); a `{ "kind": "section" }` groups items under an optional
`title` (sections do not nest) and `{ "kind": "separator" }` is a divider. An
`id` that names no page is an error that lists the ones that exist.

### `table`

```json
{
  "type": "table",
  "width": 320,
  "height": 160,
  "headerRows": 1,
  "columnWidths": [160, 60, 100],
  "cells": [
    ["Item", "Qty", "Price"],
    ["Apple", "3", "$1.20"]
  ],
  "cellFlags": [{ "row": 0, "col": 0, "mergeRight": true }]
}
```

`cells` (text by row then column) or `rows` and `columns`, `columnWidths`,
`defaultColumnWidth`, `minRowHeight`, `headerRows`, `cellFlags` (each a `row`, a
`col` and `mergeRight` and/or `crop`), `cellStyle`, `headerStyle`.

### `calendar`

```json
{
  "type": "calendar",
  "width": 336,
  "height": 260,
  "today": { "year": 2026, "month": 11, "day": 22 },
  "selected": { "year": 2026, "month": 11, "day": 11 },
  "highlighted": [{ "year": 2026, "month": 11, "day": 5 }],
  "firstDayOfWeek": 1
}
```

`year` and `month` (shown first), `today`, `selected`, `highlighted` (dates are
`{ year, month, day }`, the month 1 to 12), `firstDayOfWeek` (0 Sunday, 1 Monday, ...),
`header` (`arrow`, `dropdown`), `yearRange` (`[first, last]` for the dropdown header),
`headerHeight`, `weekdayHeight`, `headerStyle`, `dayStyle`.

### `canvas`

```json
{
  "type": "canvas",
  "width": 200,
  "height": 100,
  "backgroundColor": "#fafafa",
  "draw": [
    { "op": "rect", "x": 10, "y": 10, "width": 60, "height": 40, "color": "#2196f3", "radius": 8 },
    { "op": "text", "text": "Hello", "x": 100, "y": 30, "fontSize": 18 }
  ]
}
```

`bufferWidth`, `bufferHeight`, `backgroundColor` and `draw`, a list of steps run in
order. Each has an `op`: `fill` (`color`), `rect` (`x`, `y`, `width`, `height`,
`color`, `radius`), `strokeRect` (the same plus `lineWidth`), `circle` (`x`, `y`,
`radius`, `color`), `line` (`x1`, `y1`, `x2`, `y2`, `color`, `lineWidth`, `rounded`),
`arc` (`x`, `y`, `radius`, `startAngle`, `endAngle` in degrees clockwise from 3
o'clock, plus the line options), `text` (`text`, `x`, `y`, `color`, `fontSize`,
`align`) and `pixel` (`x`, `y`, `color`). Each also takes `opacity` (0 to 255).

### `chart`

```json
{
  "type": "chart",
  "width": 336,
  "height": 160,
  "chartType": "line",
  "pointCount": 4,
  "series": [{ "color": "#f44336", "values": [10, 40, null, 70] }]
}
```

`chartType` (`line`, `bar`, `scatter`), `pointCount`, `yMin`, `yMax`, `xMin`, `xMax`,
`horizontalDivisions`, `verticalDivisions`, `updateMode` (`shift`, `circular`),
`lineWidth`, `pointRadius`, `groupGap`, `seriesGap`, `divisionColor`,
`divisionWidth`, and `series`: each has a `color`, `hidden`, and either `values` (a
number, or `null` for a gap, per point) or, for scatter, `points` (`{ "x": 1, "y": 2 }`).

### `animimg`

```json
{ "type": "animimg", "width": 64, "height": 64, "srcs": ["f0.png", "f1.png"], "durationMs": 600 }
```

`srcs` (frame URLs), `durationMs`, `repeatCount` (omit to loop forever) and
`autoStart`. Live bitmaps and `onLoad` do not serialize, so they are not in the schema.

### `gif`

```json
{ "type": "gif", "width": 64, "height": 64, "src": "/loading.gif" }
```

`src` (the GIF's URL) and `autoStart`. Decoding needs `ImageDecoder`; where it is
missing the placeholder box stays.

### `qrcode`

```json
{
  "type": "qrcode",
  "width": 128,
  "height": 128,
  "text": "https://example.com",
  "quietZoneModules": 4
}
```

`text`, `errorCorrection` (`L`, `M`, `Q`, `H`), `darkColor`, `lightColor` and
`quietZoneModules`. Text that does not fit leaves just the light box.

### `barcode`

```json
{ "type": "barcode", "width": 300, "height": 50, "text": "LVGL-2026", "format": "code128" }
```

`text`, `format` (`code128`, `code39`, `ean13`), `darkColor`, `lightColor` and
`quietZoneModules`. Text the format cannot hold leaves just the light box.

## Styling

`style` is a `StyleSet` (`src/style/Style.ts`) — a plain, JSON-safe
object, so it's used here exactly as it's used in TypeScript:

```json
{
  "type": "button",
  "width": 120,
  "height": 36,
  "text": "Danger",
  "style": {
    "base": { "bgColor": "#e53935" },
    "states": { "pressed": { "bgColor": "#b71c1c" } }
  }
}
```

## Layout

`layout` on a `container` (or on `Scene`'s own root) is a `FlexLayout` or
`GridLayout` (`src/layout/flex.ts`, `src/layout/grid.ts`), used exactly
as in TypeScript:

```json
{ "type": "flex", "direction": "column", "rowGap": 8, "mainAlign": "center" }
```

```json
{ "type": "grid", "columns": [80, 80], "rows": [40, 40], "columnGap": 8 }
```

## A complete example

```json
{
  "version": 1,
  "width": 240,
  "height": 80,
  "padding": 8,
  "layout": { "type": "flex", "direction": "column", "rowGap": 8 },
  "children": [
    { "type": "label", "width": 200, "height": 16, "text": "Fixture screen" },
    {
      "type": "container",
      "width": 200,
      "height": 32,
      "layout": { "type": "flex", "columnGap": 8 },
      "children": [
        { "type": "button", "width": 80, "height": 32, "text": "OK" },
        { "type": "checkbox", "width": 100, "height": 20, "text": "Agree" }
      ]
    }
  ]
}
```

```ts
import { loadScreen } from '@richardmcquiston01/lvgl-simulator';
import scene from './fixture-scene.json';

const root = loadScreen(scene); // a Container, ready to render or add to a screen
```

## Non-goals (for now)

- **Serialization** (`Container` → `Scene`) isn't provided — this schema
  is currently import-only, matching Stage 5's scope.
- **`html-to-lvgl` AST compatibility** is deliberately not built in. If a
  producer wants to feed that converter's output through `loadScreen()`,
  it needs a small adapter translating that AST into this shape — this
  schema does not adopt the converter's AST as its own contract, keeping
  the two repos decoupled (see `docs/PLAN.md`).
