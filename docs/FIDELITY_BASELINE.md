# Fidelity baseline — Stage 2 widget set

This documents what the Stage 6 visual-regression check
(`e2e/widgets.spec.ts`) actually locks down, and what it deliberately
doesn't, per `docs/PLAN.md`'s Stage 6 exit criteria: _"a documented
fidelity baseline exists for the Stage 2 widget set."_

## What's covered

`e2e/fixtures/main.ts` mounts one `createSimulator()` screen containing
every Stage 2 widget, each in at least two states, at fixed positions (no
flex/grid — layout math already has its own Vitest coverage in
`src/layout/*.test.ts`, so this fixture isolates paint output):

| Widget        | States shown                                       |
| ------------- | -------------------------------------------------- |
| `Container`   | bordered box with a nested `Label`                 |
| `Label`       | default text                                       |
| `Button`      | default, `pressed: true`                           |
| `Checkbox`    | unchecked, checked                                 |
| `Switch`      | off, on                                            |
| `Slider`      | mid-value (65/100), showing track/indicator/knob   |
| `ImageWidget` | loaded (inline SVG data URI), unloaded placeholder |

`e2e/widgets.spec.ts` (Playwright, real Chromium — not jsdom) waits for
the image to finish loading, then screenshots the canvas and compares it
against the committed baseline at
`e2e/widgets.spec.ts-snapshots/stage2-widgets-chromium-linux.png` with a
2% max-diff-pixel-ratio tolerance (`playwright.config.ts`) to absorb
anti-aliasing noise across Chromium builds without masking a real
regression. CI installs the matching Chromium via
`npx playwright install --with-deps chromium` and fails the build on any
diff over that tolerance — this is what "CI blocks on visual-regression
diffs" means in practice.

## What this baseline is not

- **Not pixel parity with real LVGL.** There is no WASM/native LVGL build
  in this repo to compare against yet (`docs/PLAN.md`'s Stage 6 notes
  this fidelity harness as optional pending that path existing). This
  baseline instead locks down _this simulator's own_ rendering so a
  future change can't silently drift — regressions are caught, but
  "matches real LVGL's default theme" is not independently verified here.
- **Not exhaustive per-widget coverage.** It doesn't enumerate every
  `Style`/`StyleSet` permutation (custom colors, radii, opacity) — those
  are covered by the Vitest unit suite instead
  (`src/widgets/*.test.ts`, `src/style/Style.test.ts`), which asserts on
  resolved style values and paint calls rather than pixels. This fixture
  exists to catch _unintentional_ visual drift in the default theme, not
  to be a style-matrix test.
- **Font rendering may still vary** across OS/Chromium builds beyond the
  tolerance in rare cases — if CI fails on a diff that looks like pure
  anti-aliasing noise rather than a real change, re-run once before
  investigating further, per the guidance in `playwright.config.ts`.

## Baseline history

- Widget expansion W0: a plain `Container` now paints its `radius` and
  `borderWidth`/`borderColor` (previously ignored), so the fixture's "Box"
  gained its blue rounded border. The baseline PNG was regenerated for this
  intentional change.

- Widget expansion W1: a second fixture, `e2e/fixtures/w1.ts`, covers `Bar`,
  `Arc`, `Spinner` (clock frozen), `Led`, `Line`, `Scale` and `ImageButton`
  against its own baseline, `e2e/w1-widgets.spec.ts-snapshots/`. The Stage 2
  baseline is unchanged.

- Widget expansion W2: a third fixture, `e2e/fixtures/w2.ts`, covers `Textarea`
  (text with a selection and caret, placeholder, password), `Spinbox`, `Span`,
  `ArcLabel` (clockwise and counterclockwise) and `Keyboard` against its own
  baseline, `e2e/w2-widgets.spec.ts-snapshots/`. The Stage 2 and W1 baselines are
  unchanged.

- Widget expansion W3: a fourth fixture, `e2e/fixtures/w3.ts`, covers `Dropdown`
  (closed, and open with its list floating over a button under it),
  `ButtonMatrix` (checked, disabled, hidden and wider buttons), `List`,
  `Roller` and radio `Checkbox`es against its own baseline,
  `e2e/w3-widgets.spec.ts-snapshots/`. The earlier baselines are unchanged.

- Widget expansion W4: a fifth fixture, `e2e/fixtures/w4.ts`, covers `Win`, `Tabview`
  (middle tab active), `Tileview`, `Msgbox` (wrapped text, close button, footer
  buttons) and a `Menu` with a sidebar, a section, a separator and a chevron item
  against its own baseline, `e2e/w4-widgets.spec.ts-snapshots/`. The earlier
  baselines are unchanged.

- Widget expansion W5 (Table and Calendar): a sixth fixture, `e2e/fixtures/w5.ts`,
  covers a `Table` (header row, wrapped, merged, cropped and selected cells) and
  two `Calendar`s (arrow header with today, selected and highlighted days and
  Monday first; dropdown header on a leap-year February) against its own baseline,
  `e2e/w5-widgets.spec.ts-snapshots/`. The earlier baselines are unchanged.

- Widget expansion W5 part two (Chart and Canvas): a seventh fixture,
  `e2e/fixtures/w5-chart.ts`, covers a two-series line chart with a gap, a two-series
  bar chart over a negative range, a scatter chart, and a `Canvas` drawn with
  rectangles, a circle, a rounded line, an arc, text and a pixel, against its own
  baseline, `e2e/w5-chart.spec.ts-snapshots/`. The earlier baselines are unchanged.

- Widget expansion W6 part one (AnimImg): an eighth fixture,
  `e2e/fixtures/w6-animimg.ts`, freezes four animations at set times with fake clocks
  (frames 0, 1 and 2 of a loop, and a held last frame after one pass), plus a stopped
  one and a frameless placeholder, against its own baseline,
  `e2e/w6-animimg.spec.ts-snapshots/`. The earlier baselines are unchanged.

- Widget expansion W6 part two (Gif): a ninth fixture, `e2e/fixtures/w6-gif.ts`,
  fetches and really decodes a three-frame GIF (`e2e/fixtures/w6-anim.gif`, delays 100,
  300 and 200 ms) in Chromium and freezes three players at 50, 200 and 450 ms so each
  frame shows once, plus a placeholder, against its own baseline,
  `e2e/w6-gif.spec.ts-snapshots/`. The earlier baselines are unchanged.

- Widget expansion W6 part three (QrCode): a tenth fixture, `e2e/fixtures/w6-qrcode.ts`,
  draws alphanumeric, byte, custom-colour and numeric symbols (plus one with text too
  long to encode) against its own baseline, `e2e/w6-qrcode.spec.ts-snapshots/`. The
  encoder itself is checked against the reference `qrcode` Python library: matrices
  for all 40 versions at every level and mode matched module for module, and the
  rendered fixture decodes back to its text with OpenCV.

- Widget expansion W6 part four (Barcode): an eleventh fixture,
  `e2e/fixtures/w6-barcode.ts`, draws Code 128 (mixed and digits-only), Code 39 in custom
  colours and EAN-13, plus one with unsupported text, against its own baseline,
  `e2e/w6-barcode.spec.ts-snapshots/`. The encoder was cross-checked with an independent
  decoder (zxing-cpp): 600 Code 128 strings, 100 Code 39 and 100 EAN-13 all decoded back
  to their text, Code 39 and EAN-13 matched the reference `python-barcode` bit for bit,
  and the rendered fixture decodes back to its texts.

## Updating the baseline

When a change intentionally alters a Stage 2 widget's default appearance,
regenerate the screenshot rather than hand-editing it:

```bash
PLAYWRIGHT_BROWSERS_PATH=/opt/pw-browsers PLAYWRIGHT_SKIP_BROWSER_DOWNLOAD=1 \
  npm run test:e2e:update
```

(Omit the env vars if Playwright's own browser install is already on
`PATH` — they only matter in this project's sandboxed dev environment.)
Review the diff in the resulting PNG like any other reviewed change
before committing it.
