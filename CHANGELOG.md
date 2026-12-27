# CHANGELOG

## Unreleased

## 0.9.0 - 2026-12-27

- Fixes found in review of the W6 widgets: `AnimImg` keeps `srcs` in play order (and after supplied `frames`) whatever order they finish loading in; `Gif.stop()` before decoding finishes now stays stopped; `frameAt` decides completion by time and passes for single-frame animations too; `SceneWidgetType` now includes `animimg`, `gif`, `qrcode` and `barcode`.
- Widget expansion W6, part four: new `Barcode` widget backed by a pure TypeScript encoder (`encodeBarcode`: Code 128 with automatic subset B/C switching, Code 39, and EAN-13 with check digit), with a `barcode` scene node (additive; schema version unchanged), docs, unit tests (golden bit strings from a reference implementation) and a visual regression fixture (`e2e/w6-barcode.spec.ts`).

- Widget expansion W6, part three: new `QrCode` widget backed by a pure TypeScript QR encoder (`encodeQr`: versions 1-40, numeric, alphanumeric and byte modes, error-correction levels L/M/Q/H, automatic mask choice, descriptive errors), with a `qrcode` scene node (additive; schema version unchanged), docs, unit tests (including golden matrices from a reference implementation) and a visual regression fixture (`e2e/w6-qrcode.spec.ts`).

- Widget expansion W6, part two: new `Gif` widget that decodes animated GIFs with WebCodecs `ImageDecoder` (per-frame delays, the file's loop count, injectable decoder, descriptive load errors), with a `gif` scene node (additive; schema version unchanged), docs, unit tests and a visual regression fixture that decodes a real GIF (`e2e/w6-gif.spec.ts`).

- Widget expansion W6, part one: new `AnimImg` frame-sequence widget with an `animimg` scene node (additive; schema version unchanged), docs, unit tests and a visual regression fixture (`e2e/w6-animimg.spec.ts`).

## 0.8.0 - 2026-12-17

- Hardening: new `npm run smoke` (`scripts/smokeTest.mjs`) packs the package as npm would, installs the tarball into a clean project, checks the packed file list, imports every runtime export under Node, and compiles a consumer against the shipped type declarations under strict TypeScript. CI runs it after the build, and the Release workflow runs it before publishing, so a broken package fails before it reaches npm.
- Playground: new widget gallery (`playground/gallery.html`) with seven pages covering every widget family, each built from a JSON scene through `loadScreen()`, including a live-updating chart. The playground build now includes both pages, and both carry the Ko-fi support card.
- README gains Prerequisites and Support sections, and `package.json` lists the author's email.

## 0.7.0 - 2026-12-06

- Widget expansion W5, part one: new `Table` and `Calendar` widgets, each with a JSON scene node type (additive; schema version unchanged), docs, unit tests and a new visual regression fixture (`e2e/w5-widgets.spec.ts`) and a real-browser interaction test (`e2e/w5-input.spec.ts`: selecting a table cell, a drag scrolling instead of selecting, wheel scrolling, calendar day and arrow clicks, keyboard selection, and the month dropdown header). `Chart` and `Canvas` follow in a second part (below).
  - `Table`: wrapped or cropped text, merge-right cells, per-column widths, header rows, selection by click or arrow keys, and only the rows in view are painted.
  - `Calendar`: a month grid with today, selected and highlighted days, a Monday- or Sunday-first week, and an arrow or month/year dropdown header. It never reads the clock; pass `today` in.
  - New `LvObject.lastPointer`: the pointer controller records where the pointer last pressed or released on an object, in its own coordinates, so a widget that must scroll yet needs to know what was hit (a table cell) can read it from `clicked` without implementing `PointerDraggable`.
  - Known limits: `Table` wraps its first frame with an estimate of the font's width and the next with the real one, and has no column resizing or sorting; `Calendar` uses English month and weekday names.
- Widget expansion W5, part two: new `Chart` and `Canvas` widgets, each with a JSON scene node type (additive; schema version unchanged), docs, unit tests and a visual regression fixture (`e2e/w5-chart.spec.ts`, which also clicks a bar to check `pressedPoint`).
  - `Chart`: line, bar and scatter types, any number of series with gaps, a configurable y range, division lines, and live updates that shift or wrap (circular, drawn oldest first); `pressedPoint` reports the bar group, line point or scatter point last pressed.
  - `Canvas`: an off-screen buffer drawn from code (rect, circle, line, arc, text, image, pixel) and painted 1:1 without smoothing; the `canvas` scene node runs a list of drawing steps. Where the host cannot make a canvas the drawing calls do nothing instead of throwing.
  - Known limits: `Chart` has no axis tick labels, cursors or zoom (LVGL 9 draws ticks with `Scale`); `Canvas` hides the widget's own border under the buffer, as LVGL does.

## 0.6.0 - 2026-11-30

- Widget expansion W4: new `Win`, `Tabview`, `Tileview`, `Msgbox` and `Menu` widgets, each with a JSON scene node type (additive; schema version unchanged), docs, unit tests and a new visual regression fixture (`e2e/w4-widgets.spec.ts`) and a real-browser interaction test (`e2e/w4-input.spec.ts`: tab click and swipe, tile swipes, window button, menu navigation, and a modal message box blocking what is under it).
  - `win`, `tabview` and `tileview` scene nodes build their `children` into the content area, each tab page and each tile; `menu` pages refer to each other by `id`, and a missing page, or a section nested in a section, fails with a message naming it.
  - Fixed: a scroll released after the pointer had rested still coasted with its last drag velocity (so holding a swipe still and letting go could throw a list or tab view several pages). The flick is now dropped when more than 100ms passed since the last move.
  - Fixed: a `flexGrow` child only ever grew, so it kept space it had grown into when a sibling was added or its container narrowed and overflowed (a `Win` or `Menu` header's title pushed a later button out of the header). Growth now restarts from the child's own size each layout; a size you set yourself becomes the new starting size.
  - Fixed: dragging a `Tabview` or `Tileview` while it eases to a tab or tile now takes over from the easing instead of fighting it, and changing a `MenuItem`'s `target` after it is created now changes where a click goes.
  - A horizontal wheel (or any scroll no drag drives) on a `Tabview` or `Tileview` steps one page or tile in its direction when it moves less than half a page (once per gesture, so a trackpad's stream of small events does not race through several), instead of snapping back so that a wheel could never switch; and grabbing a `Tileview` during an easing move follows the pointer from where it is instead of jumping to the old destination.
  - Known limits: `Msgbox` wraps its first frame with an estimate of the font's width, `Tileview` has no per-tile transition animation beyond its optional eased moves, `Menu` has no animated page transition and supports one level of sections, and `Win` has its header on top only.

## 0.5.0 - 2026-11-20

- Widget expansion W3: new `Dropdown`, `Roller`, `ButtonMatrix` and `List` widgets, radio grouping for `Checkbox` (`CheckboxGroup`), JSON scene support for all of them (additive; schema version unchanged, plus a `radioGroup` name on `checkbox`), docs, unit tests and a new visual regression fixture (`e2e/w3-widgets.spec.ts`) and a real-browser interaction test (`e2e/w3-input.spec.ts`: dropdown open/pick/dismiss and key handling, roller drag, button matrix, list wheel scroll and clicks, radio buttons).
  - New `topLayer` object flag: an object (and its subtree) paints above everything else and is hit-tested first, like LVGL's top layer. An open `Dropdown` list uses it.
  - New `Popup` interface and `dismissPopups()`: the interaction controller closes an open popup when a press lands outside it.
  - Known limits: `Roller` has no mouse-wheel support, and its fade toward the edges is a simple falloff rather than LVGL's mask; `Dropdown` opens beside the dropdown only and does not flip sides when there is no room; a loaded `roller` jumps to its resting row (a scene cannot supply the animation engine).

## 0.4.0 - 2026-11-10

- Widget expansion W2: new `Textarea`, `Keyboard`, `Spinbox`, `Span` and `ArcLabel` widgets, each with a JSON scene node type (additive; schema version unchanged), docs, unit tests and a new visual regression fixture (`e2e/w2-widgets.spec.ts`) and a real-browser input test (`e2e/w2-input.spec.ts`: click-to-focus, typing, selection, and the on-screen keyboard).
  - `key` events now carry `shiftKey`/`ctrlKey`/`metaKey`/`altKey` (only when held), and new `ready`/`cancel` events exist.
  - The keyboard bridge now lets AltGr characters (such as `@`) through and forwards Ctrl/Cmd+A to editable objects; other Alt and Ctrl/Cmd shortcuts still go to the browser.
  - New `textDecor` style property (`underline`, `strikethrough`); word-wrap and caret helpers (`wrapLines`, `caretPosition`, ...) and span layout (`layoutSpans`) are exported.
  - Known limits: `Textarea` has no IME or paste handling; a `Keyboard` loaded from a scene needs its `target` set in code; `Span` can break between runs without whitespace and does not apply kerning across runs; `ArcLabel` measures glyphs one at a time.

## 0.3.0 - 2026-11-08

- Widget expansion W1: new `Bar`, `Arc`, `Spinner`, `Led`, `Line`, `Scale` and `ImageButton` widgets, each with a JSON scene node type (additive; schema version unchanged), docs, unit tests and a new visual regression fixture (`e2e/w1-widgets.spec.ts`).
  - `mixColors()` colour helper exported.
  - Known limits: `Spinner` keeps a constant arc length, `Scale` has no needle (draw one with `Line`), and vertical scales run min at the bottom.

## 0.2.2 - 2026-11-07

- Widget expansion W0 (foundations, no new widgets yet):
  - Object flags `hidden`, `clickable`, `scrollable`, `floating`, `ignoreLayout`.
  - Scrolling: clipping, scrollbars, drag/wheel, throw, chaining, snap, `scrollTo`/`scrollBy`/`scrollToView`.
  - Events: `longPressed`, `longPressedRepeat`, `gesture`, `pressLost`, `scrollBegin`/`scroll`/`scrollEnd`, `key`, `focused`/`defocused`.
  - `FocusGroup` (keypad/encoder) and `simulator.focusGroup`; focused objects draw a theme outline.
  - `lv_anim`-style animation engine (`simulator.animations`, easings, repeat, playback, timelines).
  - New style properties: gradients, shadow, outline, `borderOpa`, `textAlign`, transforms, `clipCorner`, plus `line*`/`arc*` for upcoming widgets.
  - `textMeasurer` cache and `TextEditState` caret/selection model.
  - Behavior change: a plain `Container` now paints `radius` and borders; the visual baseline was regenerated.
- Donations now point at Ko-fi instead of PayPal: the README badge, the `package.json` `funding` link (and the matching root `funding` URL in `package-lock.json`, which still pointed at Stripe) and a new `.github/FUNDING.yml`. The PayPal QR image is removed.
- Docs: ROADMAP gains a phased plan (W0-W6) for the remaining LVGL widgets.
- CI: pin workflow runners to `ubuntu-24.04`; `ubuntu-latest` now resolves to 26.04, which Playwright 1.56.1 cannot install Chromium on.

## 0.2.1 - 2026-10-20

- No code changes. Added a `funding` entry to `package.json` (so `npm fund`
  and the npm package page show the donate link) and rewrote `README.md`
  with install, a quick start, a features overview, and development
  commands.

## 0.2.0 - 2026-09-24

- Added `createNavigator()` (`src/navigation/Navigator.ts`) for multi-view
  UIs: mounts one view under a screen at a time and keeps a back-stack for
  a "Back" button, with an optional `maxDepth` guard. No changes needed to
  `createSimulator`, the render loop, or `attachInteraction`. Documented in
  `docs/GETTING_STARTED.md`; demonstrated in `playground/` with a
  Home → Settings → Advanced three-view flow.

## 0.1.3 - 2026-09-23

- No code changes. README cleanup: regenerated `donate.svg` (it was
  missing entirely, so the Stripe QR image in Buy Me a Coffee was
  broken), added a Live Demo link under the title, removed the
  Releasing section, and collapsed Getting Started down to a link to
  `docs/GETTING_STARTED.md` (dropping the now-redundant link to it from
  Overview).

## 0.1.2 - 2026-09-18

- No code changes. Removed all references to a private consumer
  repository from `README.md`, `docs/PLAN.md`, and `docs/ROADMAP.md` —
  the README is rendered verbatim on the public npm package page, which
  had leaked the private repo's name and URL there. See
  `docs/PLAN.md`/`docs/ROADMAP.md` for the same architecture rationale
  and integration plan, now described generically.

## 0.1.1 - 2026-09-18

- Fix: the published `0.1.0` package failed to load under plain Node.js
  ESM (`Cannot find module '.../dist/core/RenderLoop'`) — this library's
  relative imports omitted file extensions, which Node's native ESM
  resolver requires (bundlers like Vite/Vitest tolerate it, which is why
  this wasn't caught by the existing test suite). Added `.js` extensions
  to every relative import/export specifier across `src/` — the standard
  pattern for a TypeScript package that ships as native ESM — verified by
  installing the built tarball fresh and importing it with plain
  `node --input-type=module`.

## 0.1.0 - 2026-09-18

- Stage 7 packaging & docs: filled in `LICENSE` (Apache License 2.0, matching
  the license already declared in `package.json`/`README.md`), added
  `repository`/`homepage`/`bugs`/`keywords`/`author`/`publishConfig` to
  `package.json`, and added a tag-triggered release workflow
  (`.github/workflows/release.yml`) that lints/typechecks/tests/builds and
  publishes to npm with provenance on a `vX.Y.Z` tag push. Cut this
  changelog's accumulated `Unreleased` entries (Stages 0–6) as the `0.1.0`
  release.
- Stage 6 testing & fidelity validation: extended the Vitest layout suite
  (`src/layout/flex.test.ts`/`grid.test.ts`) with `space_around`/
  `space_evenly` main-axis distribution, per-line cross-axis sizing and
  alignment once flex wraps, cross-axis gaps between wrapped lines, and
  grid row-span sizing (169 tests total). Added Playwright as a real
  devDependency (`@playwright/test`) with a dedicated fixture
  (`e2e/fixtures/`) rendering every Stage 2 widget in multiple states and
  a snapshot regression test (`e2e/widgets.spec.ts`) comparing it against
  a committed baseline PNG — wired into CI (`npm run test:e2e`), which
  now blocks the build on a visual diff. Documented exactly what that
  baseline covers, and what it doesn't (no WASM/real-LVGL comparison
  exists yet), in `docs/FIDELITY_BASELINE.md`.
- Stage 5 scene import adapter: a versioned JSON scene-description schema
  (`Scene`/`SceneNode` in `src/scene/SceneSchema.ts`, `SCENE_SCHEMA_VERSION`),
  documented independently of any producer in `docs/SCENE_SCHEMA.md`, and
  `loadScreen()` (`src/scene/loadScreen.ts`), which builds the object tree
  a `Scene` describes and returns its root `Container` — rejecting an
  unsupported `version` or unknown node `type` with a descriptive error.
  Every node field maps 1:1 onto some widget's constructor options; a
  node's `style`/`layout` fields are used exactly as their TypeScript
  counterparts (`StyleSet`, `FlexLayout`/`GridLayout`), since both are
  already plain, JSON-safe data. Verified end to end with a real
  headless-browser click against a hand-written fixture scene rendered in
  the playground, not just unit assertions.
- Stage 4 input & interaction: `hitTest()` (`src/interaction/hitTest.ts`,
  deepest/topmost object under a point), `attachInteraction()`
  (`src/interaction/InteractionController.ts`, pointer/touch → hit-test →
  pressed/released/clicked, plus continuous drag forwarding to any object
  implementing `PointerDraggable`), and an `LvEvent`/`LvEventMap`
  (`pressed`/`released`/`clicked`/`valueChanged`) dispatched through a new
  `EventEmitter`. `LvObject` gained `addEventListener`/`removeEventListener`/
  `dispatchEvent`. `createSimulator()` now wires `attachInteraction` onto
  its canvas by default and exposes `destroy()` to detach it.
  `Checkbox`/`Switch` toggle `checked` (dispatching `valueChanged`) on
  `clicked`; `Slider` implements `PointerDraggable` to set `value` from
  drag position. Verified end to end with a real headless-browser
  click/drag against the playground (button click counter, switch
  toggle, slider drag), not just unit assertions.
- Stage 3 style & theme system: `Style`/`StyleSet`/`LvState`/`resolveStyle`
  (`src/style/Style.ts`) — a flat, LVGL-`style_*`-mappable property bag
  plus per-state overrides (pressed/checked/disabled/focused), resolved
  with a documented fixed priority order. `LvObject` gained `style`,
  `pressed`/`disabled`/`focused`, `getActiveStates()`, and a `resolvedStyle`
  getter; `render()` now applies a resolved `opa` via `globalAlpha`.
  Widgets with multiple LVGL "parts" (Checkbox's indicator, Switch's/
  Slider's knob, Slider's indicator) expose separate `StyleSet` fields.
  `Button` now darkens when `pressed`, matching LVGL's default theme, and
  every widget's per-state styling is caller-overridable via `style.states`.
  `Container`'s `padding` option is now sugar over `style.base`'s
  `pad*` fields (still supports per-side padding directly).
- Stage 2 widget library: `Container` (flex + grid layout engines matching
  LVGL's flex/grid vocabulary), `Label`, `Button`, `Checkbox`, `Switch`,
  `Slider`, `ImageWidget`, drawn against an LVGL-default-theme
  approximation (`defaultTheme`). `createSimulator()`'s `screen` is now a
  `Container`, so widgets can be added directly with an optional
  flex/grid layout.
- Stage 1 core rendering engine: `LvObject` object tree, `createDisplayDriver`
  (devicePixelRatio-scaled canvas backing store), `createRenderLoop`
  (full-repaint `requestAnimationFrame` loop). `createSimulator()` now
  renders a real static screen instead of Stage 0's placeholder fill.
- Stage 0 scaffolding: `package.json`/`tsconfig`, ESLint + Prettier, Vitest,
  a Vite-based `playground/` app, and CI (lint/format/typecheck/test/build).
  See `docs/PLAN.md` and `docs/ROADMAP.md`.
