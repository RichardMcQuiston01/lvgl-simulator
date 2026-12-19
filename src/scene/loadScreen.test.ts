import { afterEach, describe, expect, it, vi } from 'vitest';
import { Arc } from '../widgets/Arc.js';
import { ArcLabel } from '../widgets/ArcLabel.js';
import { Bar } from '../widgets/Bar.js';
import { Button } from '../widgets/Button.js';
import { ButtonMatrix } from '../widgets/ButtonMatrix.js';
import { Calendar } from '../widgets/Calendar.js';
import { Canvas } from '../widgets/Canvas.js';
import { Barcode } from '../widgets/Barcode.js';
import { QrCode } from '../widgets/QrCode.js';
import { Gif } from '../widgets/Gif.js';
import { AnimImg } from '../widgets/AnimImg.js';
import { Chart } from '../widgets/Chart.js';
import { Checkbox } from '../widgets/Checkbox.js';
import { Dropdown } from '../widgets/Dropdown.js';
import { List } from '../widgets/List.js';
import { Menu } from '../widgets/Menu.js';
import { Msgbox } from '../widgets/Msgbox.js';
import { Table } from '../widgets/Table.js';
import { Tabview } from '../widgets/Tabview.js';
import { Tileview } from '../widgets/Tileview.js';
import { Win } from '../widgets/Win.js';
import { Roller } from '../widgets/Roller.js';
import { Container } from '../widgets/Container.js';
import { ImageButton } from '../widgets/ImageButton.js';
import { ImageWidget } from '../widgets/ImageWidget.js';
import { Keyboard } from '../widgets/Keyboard.js';
import { Led } from '../widgets/Led.js';
import { Line } from '../widgets/Line.js';
import { Label } from '../widgets/Label.js';
import { Scale } from '../widgets/Scale.js';
import { Slider } from '../widgets/Slider.js';
import { Span } from '../widgets/Span.js';
import { Spinbox } from '../widgets/Spinbox.js';
import { Spinner } from '../widgets/Spinner.js';
import { Textarea } from '../widgets/Textarea.js';
import { Switch } from '../widgets/Switch.js';
import { createFakeCanvasContext } from '../testing/fakeCanvasContext.js';
import { loadScreen } from './loadScreen.js';
import { SCENE_SCHEMA_VERSION, type Scene, type SceneNode } from './SceneSchema.js';

afterEach(() => {
  vi.restoreAllMocks();
});

describe('loadScreen', () => {
  it('throws a descriptive error for an unsupported schema version', () => {
    const scene = { version: 999, width: 10, height: 10 } as unknown as Scene;

    expect(() => loadScreen(scene)).toThrow(/version/i);
    expect(() => loadScreen(scene)).toThrow(/999/);
  });

  it('throws a descriptive error for an unknown node type', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 100,
      height: 100,
      children: [{ type: 'not-a-real-widget', width: 10, height: 10 } as unknown as SceneNode],
    };

    expect(() => loadScreen(scene)).toThrow(/Unknown scene node type "not-a-real-widget"/);
  });

  it('builds a Container root sized and styled per the scene', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 320,
      height: 240,
      style: { base: { bgColor: '#ff0000' } },
      padding: 10,
    };

    const root = loadScreen(scene);

    expect(root).toBeInstanceOf(Container);
    expect(root.width).toBe(320);
    expect(root.height).toBe(240);
    expect(root.resolvedStyle.bgColor).toBe('#ff0000');
  });

  it('applies the root layout to its direct children', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 100,
      height: 20,
      layout: { type: 'flex', columnGap: 5 },
      children: [
        { type: 'label', width: 10, height: 10, text: 'A' },
        { type: 'label', width: 10, height: 10, text: 'B' },
      ],
    };

    const root = loadScreen(scene);
    const context = createFakeCanvasContext();
    root.render(context);

    const [first, second] = root.children as readonly Label[];
    expect(first?.x).toBe(0);
    expect(second?.x).toBe(15);
  });

  it('builds nested containers with their own layout and children, in order', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 200,
      height: 100,
      children: [
        {
          type: 'container',
          width: 100,
          height: 50,
          layout: { type: 'flex', direction: 'column', rowGap: 2 },
          children: [
            { type: 'label', width: 10, height: 10, text: 'first' },
            { type: 'label', width: 10, height: 10, text: 'second' },
          ],
        },
      ],
    };

    const root = loadScreen(scene);
    const nested = root.children[0];
    expect(nested).toBeInstanceOf(Container);

    const context = createFakeCanvasContext();
    root.render(context);

    const [first, second] = nested?.children as readonly Label[];
    expect(first?.text).toBe('first');
    expect(second?.y).toBe(12);
  });

  it('builds each widget type with its own fields', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 300,
      height: 300,
      children: [
        { type: 'label', width: 10, height: 10, text: 'hello' },
        { type: 'button', width: 10, height: 10, text: 'click', backgroundColor: '#111111' },
        { type: 'checkbox', width: 10, height: 10, checked: true, text: 'check' },
        { type: 'switch', width: 10, height: 10, checked: true },
        { type: 'slider', width: 10, height: 10, min: 0, max: 200, value: 50 },
        { type: 'image', width: 10, height: 10, src: 'icon.png' },
      ],
    };

    const root = loadScreen(scene);
    const [label, button, checkbox, toggle, slider, image] = root.children;

    expect(label).toBeInstanceOf(Label);
    expect((label as Label).text).toBe('hello');

    expect(button).toBeInstanceOf(Button);
    expect((button as Button).text).toBe('click');
    expect((button as Button).resolvedStyle.bgColor).toBe('#111111');

    expect(checkbox).toBeInstanceOf(Checkbox);
    expect((checkbox as Checkbox).checked).toBe(true);
    expect((checkbox as Checkbox).text).toBe('check');

    expect(toggle).toBeInstanceOf(Switch);
    expect((toggle as Switch).checked).toBe(true);

    expect(slider).toBeInstanceOf(Slider);
    expect((slider as Slider).min).toBe(0);
    expect((slider as Slider).max).toBe(200);
    expect((slider as Slider).value).toBe(50);

    expect(image).toBeInstanceOf(ImageWidget);
  });

  it('passes through flexGrow and grid placement hints to child widgets', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 100,
      height: 20,
      children: [{ type: 'label', width: 10, height: 10, text: 'x', flexGrow: 2, gridColumn: 1 }],
    };

    const root = loadScreen(scene);
    const [label] = root.children;

    expect(label?.flexGrow).toBe(2);
    expect(label?.gridColumn).toBe(1);
  });

  it('renders a hand-written fixture scene end to end with no manual widget wiring', () => {
    // Everything below comes from one loadScreen() call — no `new Button()`,
    // `new Label()`, or `addChild()` calls anywhere in this test.
    const fixtureScene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 240,
      height: 80,
      padding: 8,
      layout: { type: 'flex', direction: 'column', rowGap: 8 },
      children: [
        { type: 'label', width: 200, height: 16, text: 'Fixture screen' },
        {
          type: 'container',
          width: 200,
          height: 32,
          layout: { type: 'flex', columnGap: 8 },
          children: [
            { type: 'button', width: 80, height: 32, text: 'OK' },
            { type: 'checkbox', width: 100, height: 20, text: 'Agree', checked: false },
          ],
        },
      ],
    };

    const root = loadScreen(fixtureScene);
    const context = createFakeCanvasContext();

    root.render(context);

    expect(context.fillText).toHaveBeenCalledWith(
      'Fixture screen',
      expect.any(Number),
      expect.any(Number),
    );
    expect(context.fillText).toHaveBeenCalledWith('OK', expect.any(Number), expect.any(Number));
    expect(context.fillText).toHaveBeenCalledWith('Agree', expect.any(Number), expect.any(Number));
    expect(context.fill).toHaveBeenCalled(); // the button's rounded rect
  });
});

describe('loadScreen W1 widgets', () => {
  function loadOne(node: SceneNode): unknown {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 300,
      height: 300,
      children: [node],
    };
    return loadScreen(scene).children[0];
  }

  it('builds a Bar with its range, mode and orientation', () => {
    const bar = loadOne({
      type: 'bar',
      width: 100,
      height: 10,
      min: -50,
      max: 50,
      value: 20,
      mode: 'symmetrical',
      orientation: 'horizontal',
    });
    expect(bar).toBeInstanceOf(Bar);
    expect(bar).toMatchObject({ min: -50, max: 50, value: 20, mode: 'symmetrical' });
  });

  it('builds an Arc with its angles and rotation', () => {
    const arc = loadOne({
      type: 'arc',
      width: 100,
      height: 100,
      value: 30,
      bgStartAngle: 90,
      bgEndAngle: 360,
      rotation: 10,
    });
    expect(arc).toBeInstanceOf(Arc);
    expect(arc).toMatchObject({ value: 30, bgStartAngle: 90, bgEndAngle: 360, rotation: 10 });
  });

  it('builds a Spinner, a Led and a Scale', () => {
    expect(
      loadOne({ type: 'spinner', width: 40, height: 40, spinTimeMs: 500, arcLengthDegrees: 90 }),
    ).toMatchObject({ spinTimeMs: 500, arcLengthDegrees: 90 });
    expect(loadOne({ type: 'spinner', width: 40, height: 40 })).toBeInstanceOf(Spinner);

    const led = loadOne({ type: 'led', width: 16, height: 16, color: '#00ff00', brightness: 120 });
    expect(led).toBeInstanceOf(Led);
    expect(led).toMatchObject({ color: '#00ff00', brightness: 120 });

    const scale = loadOne({
      type: 'scale',
      width: 200,
      height: 40,
      mode: 'horizontalTop',
      min: 10,
      max: 20,
      totalTickCount: 6,
      labels: ['a', 'b'],
      sections: [{ min: 15, max: 20, mainStyle: { lineColor: '#ff0000' } }],
    });
    expect(scale).toBeInstanceOf(Scale);
    expect(scale).toMatchObject({ mode: 'horizontalTop', min: 10, max: 20, totalTickCount: 6 });
    expect((scale as Scale).sections).toHaveLength(1);
  });

  it('builds a Line that sizes itself to its points when no size is given', () => {
    const line = loadOne({
      type: 'line',
      points: [
        { x: 0, y: 0 },
        { x: 60, y: 30 },
      ],
      yInvert: true,
    });
    expect(line).toBeInstanceOf(Line);
    expect(line).toMatchObject({ width: 60, height: 30, yInvert: true });
  });

  it('builds an ImageButton with its flags', () => {
    const button = loadOne({
      type: 'imagebutton',
      width: 80,
      height: 30,
      checkable: true,
      checked: true,
      images: { released: { mid: 'data:image/gif;base64,R0lGODlhAQABAAAAACw=' } },
    });
    expect(button).toBeInstanceOf(ImageButton);
    expect(button).toMatchObject({ checkable: true, checked: true });
  });

  it('names the new types in the unknown-type error', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 10,
      height: 10,
      children: [{ type: 'nope', width: 1, height: 1 } as unknown as SceneNode],
    };
    expect(() => loadScreen(scene)).toThrow(/spinner, led, line, scale, imagebutton/);
  });

  it('renders every W1 widget without throwing', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 300,
      height: 300,
      children: [
        { type: 'bar', width: 100, height: 10, value: 40 },
        { type: 'arc', width: 80, height: 80, value: 40 },
        { type: 'spinner', width: 40, height: 40 },
        { type: 'led', width: 16, height: 16 },
        {
          type: 'line',
          points: [
            { x: 0, y: 0 },
            { x: 20, y: 20 },
          ],
        },
        { type: 'scale', width: 200, height: 40 },
        { type: 'imagebutton', width: 80, height: 30 },
      ],
    };
    expect(() => loadScreen(scene).render(createFakeCanvasContext())).not.toThrow();
  });
});

describe('loadScreen W2 widgets', () => {
  function loadOne(node: SceneNode): unknown {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 400,
      height: 400,
      children: [node],
    };
    return loadScreen(scene).children[0];
  }

  it('builds a Textarea with its text and editing options', () => {
    const textarea = loadOne({
      type: 'textarea',
      width: 200,
      height: 40,
      text: 'hi',
      placeholder: 'Name',
      oneLine: true,
      passwordMode: true,
      maxLength: 8,
      acceptedChars: 'abc',
    });
    expect(textarea).toBeInstanceOf(Textarea);
    expect(textarea).toMatchObject({
      text: 'hi',
      placeholder: 'Name',
      oneLine: true,
      passwordMode: true,
    });
  });

  it('builds a Keyboard with no target, and one that can be given a target afterwards', () => {
    const keyboard = loadOne({
      type: 'keyboard',
      width: 320,
      height: 160,
      mode: 'number',
      gap: 2,
    });
    expect(keyboard).toBeInstanceOf(Keyboard);
    expect(keyboard).toMatchObject({ mode: 'number', gap: 2, target: undefined });
  });

  it('builds a Spinbox', () => {
    const spinbox = loadOne({
      type: 'spinbox',
      width: 120,
      height: 40,
      value: 250,
      min: 0,
      max: 500,
      digitCount: 4,
      decimalDigits: 1,
      step: 10,
      rollover: true,
    });
    expect(spinbox).toBeInstanceOf(Spinbox);
    expect(spinbox).toMatchObject({
      value: 250,
      max: 500,
      digitCount: 4,
      step: 10,
      rollover: true,
    });
    expect((spinbox as Spinbox).text).toBe('025.0');
  });

  it('builds a Span with its runs', () => {
    const span = loadOne({
      type: 'span',
      width: 200,
      height: 40,
      spans: [
        { text: 'a', style: { textColor: '#ff0000', textDecor: 'underline' } },
        { text: 'b' },
      ],
      mode: 'fixed',
      overflow: 'ellipsis',
      maxLines: 2,
    });
    expect(span).toBeInstanceOf(Span);
    expect(span).toMatchObject({ mode: 'fixed', overflow: 'ellipsis', maxLines: 2 });
    expect((span as Span).spans).toHaveLength(2);
    expect((span as Span).text).toBe('ab');
  });

  it('builds an ArcLabel', () => {
    const arcLabel = loadOne({
      type: 'arclabel',
      width: 200,
      height: 200,
      text: 'Hello',
      radius: 80,
      startAngle: 200,
      sweepAngle: 140,
      direction: 'counterClockwise',
      align: 'left',
      verticalAlign: 'inside',
    });
    expect(arcLabel).toBeInstanceOf(ArcLabel);
    expect(arcLabel).toMatchObject({
      text: 'Hello',
      radius: 80,
      startAngle: 200,
      direction: 'counterClockwise',
      verticalAlign: 'inside',
    });
  });

  it('names the new types in the unknown-type error', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 10,
      height: 10,
      children: [{ type: 'nope', width: 1, height: 1 } as unknown as SceneNode],
    };
    expect(() => loadScreen(scene)).toThrow(/textarea, keyboard, spinbox, span, arclabel/);
  });

  it('renders every W2 widget without throwing', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 400,
      height: 400,
      children: [
        { type: 'textarea', width: 200, height: 40, text: 'hello' },
        { type: 'keyboard', width: 320, height: 120 },
        { type: 'spinbox', width: 120, height: 40 },
        { type: 'span', width: 200, height: 40, spans: [{ text: 'rich text' }] },
        { type: 'arclabel', width: 200, height: 200, text: 'curved' },
      ],
    };
    expect(() => loadScreen(scene).render(createFakeCanvasContext())).not.toThrow();
  });
});

describe('loadScreen W3 widgets', () => {
  function load(children: SceneNode[]): Container {
    return loadScreen({ version: SCENE_SCHEMA_VERSION, width: 400, height: 400, children });
  }

  it('builds a Dropdown with its options and settings', () => {
    const dropdown = load([
      {
        type: 'dropdown',
        width: 120,
        height: 36,
        options: ['a', 'b', 'c'],
        selected: 2,
        direction: 'up',
        text: 'Pick',
        symbol: '+',
        itemHeight: 30,
        selectedHighlight: false,
      },
    ]).children[0];
    expect(dropdown).toBeInstanceOf(Dropdown);
    expect(dropdown).toMatchObject({
      selectedIndex: 2,
      direction: 'up',
      text: 'Pick',
      symbol: '+',
      itemHeight: 30,
      selectedHighlight: false,
    });
  });

  it('builds a Roller with its options and settings', () => {
    const roller = load([
      {
        type: 'roller',
        width: 100,
        height: 90,
        options: ['x', 'y', 'z'],
        selected: 1,
        visibleRows: 5,
        infinite: true,
      },
    ]).children[0];
    expect(roller).toBeInstanceOf(Roller);
    expect(roller).toMatchObject({ selectedIndex: 1, visibleRows: 5, infinite: true });
  });

  it('builds a ButtonMatrix, reading a null control as "no flags"', () => {
    const matrix = load([
      {
        type: 'buttonmatrix',
        width: 200,
        height: 100,
        map: ['1', '2', '\n', '3'],
        controls: [null, { checkable: true, checked: true }, { hidden: true }],
        oneChecked: true,
      },
    ]).children[0] as ButtonMatrix;
    expect(matrix).toBeInstanceOf(ButtonMatrix);
    expect(matrix.buttonCount).toBe(3);
    expect(matrix.isChecked(1)).toBe(true);
    expect(matrix.isPressable(2)).toBe(false);
    expect(matrix.oneChecked).toBe(true);
  });

  it('builds a List of buttons and headings', () => {
    const list = load([
      {
        type: 'list',
        width: 200,
        height: 120,
        itemHeight: 32,
        items: [{ kind: 'text', text: 'Files' }, { text: 'New', icon: '+' }, { text: 'Open' }],
      },
    ]).children[0] as List;
    expect(list).toBeInstanceOf(List);
    expect(list.items.map((item) => item.kind)).toEqual(['text', 'button', 'button']);
    expect(list.buttons[0]?.icon).toBe('+');
    expect(list.buttons[0]?.height).toBe(32);
  });

  it('groups checkboxes that share a radioGroup name, across containers', () => {
    const root = load([
      { type: 'checkbox', width: 100, height: 20, radioGroup: 'size', checked: true },
      {
        type: 'container',
        width: 200,
        height: 100,
        children: [
          { type: 'checkbox', width: 100, height: 20, radioGroup: 'size' },
          { type: 'checkbox', width: 100, height: 20, radioGroup: 'other' },
        ],
      },
      { type: 'checkbox', width: 100, height: 20 },
    ]);
    const [first, container, plain] = root.children as [Checkbox, Container, Checkbox];
    const [second, other] = container.children as [Checkbox, Checkbox];
    expect(first.group).toBeDefined();
    expect(second.group).toBe(first.group);
    expect(other.group).toBeDefined();
    expect(other.group).not.toBe(first.group);
    expect(plain.group).toBeUndefined();
    second.setChecked(true);
    expect(first.checked).toBe(false);
  });

  it('does not share radio groups between separate loads', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 100,
      height: 100,
      children: [{ type: 'checkbox', width: 100, height: 20, radioGroup: 'size' }],
    };
    const first = loadScreen(scene).children[0] as Checkbox;
    const second = loadScreen(scene).children[0] as Checkbox;
    expect(first.group).not.toBe(second.group);
  });

  it('names the new types in the unknown-type error', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 10,
      height: 10,
      children: [{ type: 'nope', width: 1, height: 1 } as unknown as SceneNode],
    };
    expect(() => loadScreen(scene)).toThrow(/dropdown, roller, buttonmatrix, list/);
  });

  it('renders every W3 widget without throwing', () => {
    const root = load([
      { type: 'dropdown', width: 120, height: 36, options: ['a', 'b'] },
      { type: 'roller', width: 100, height: 90, options: ['x', 'y'] },
      { type: 'buttonmatrix', width: 200, height: 80, map: ['1', '2', '\n', '3'] },
      { type: 'list', width: 200, height: 100, items: [{ text: 'One' }] },
      { type: 'checkbox', width: 100, height: 20, radioGroup: 'g', text: 'Radio' },
    ]);
    expect(() => root.render(createFakeCanvasContext())).not.toThrow();
  });
});

describe('loadScreen W4 widgets', () => {
  function load(children: SceneNode[]): Container {
    return loadScreen({ version: SCENE_SCHEMA_VERSION, width: 400, height: 400, children });
  }

  it('builds a Win with header buttons and widgets in its content area', () => {
    const win = load([
      {
        type: 'win',
        width: 300,
        height: 200,
        title: 'Settings',
        headerHeight: 36,
        headerButtons: [{ text: 'X' }, { text: 'Help', width: 60 }],
        children: [{ type: 'label', x: 5, y: 5, width: 80, height: 20, text: 'Hello' }],
      },
    ]).children[0] as Win;
    expect(win).toBeInstanceOf(Win);
    expect(win.headerHeight).toBe(36);
    // The title and two buttons.
    expect(win.header.children).toHaveLength(3);
    expect(win.content.children).toHaveLength(1);
  });

  it('builds a Tabview with a page per tab, filled with each tab children', () => {
    const view = load([
      {
        type: 'tabview',
        width: 300,
        height: 200,
        tabPosition: 'bottom',
        tabs: [
          { name: 'One', children: [{ type: 'label', width: 50, height: 20, text: 'a' }] },
          { name: 'Two' },
        ],
      },
    ]).children[0] as Tabview;
    expect(view).toBeInstanceOf(Tabview);
    expect(view.tabPosition).toBe('bottom');
    expect(view.names).toEqual(['One', 'Two']);
    expect(view.pages[0]?.children).toHaveLength(1);
    expect(view.pages[1]?.children).toHaveLength(0);
  });

  it('builds a Tileview, the first tile being active, with its directions', () => {
    const view = load([
      {
        type: 'tileview',
        width: 200,
        height: 100,
        tiles: [
          {
            col: 0,
            row: 0,
            directions: { right: false },
            children: [{ type: 'switch', width: 44, height: 24 }],
          },
          { col: 1, row: 0 },
        ],
      },
    ]).children[0] as Tileview;
    expect(view).toBeInstanceOf(Tileview);
    expect(view.activeTile).toEqual({ col: 0, row: 0 });
    expect(view.tileContainer(0, 0)?.children).toHaveLength(1);
    expect(view.getScrollRange().maxX).toBe(0);
  });

  it('builds a Msgbox, including a modal one', () => {
    const [plain, modal] = load([
      { type: 'msgbox', width: 260, title: 'Hi', text: 'Body', buttons: ['OK'], closeButton: true },
      { type: 'msgbox', width: 400, height: 400, modal: true, boxWidth: 200, text: 'Wait' },
    ]).children as [Msgbox, Msgbox];
    expect(plain).toBeInstanceOf(Msgbox);
    expect(plain.buttons).toHaveLength(1);
    expect(plain.closeButton).toBeDefined();
    expect(modal.modal).toBe(true);
    expect(modal.box.width).toBe(200);
  });

  it('builds a Menu whose items open pages by id, including pages defined later', () => {
    const menu = load([
      {
        type: 'menu',
        width: 300,
        height: 240,
        sidebarPage: 'nav',
        pages: [
          {
            id: 'root',
            title: 'Settings',
            items: [
              { text: 'Display', icon: '*', page: 'display' },
              { kind: 'separator' },
              { kind: 'section', title: 'More', items: [{ text: 'Sound', page: 'sound' }] },
            ],
          },
          { id: 'display', title: 'Display', items: [{ text: 'Brightness' }] },
          { id: 'sound', title: 'Sound' },
          { id: 'nav', title: 'Menu', items: [{ text: 'Sound', page: 'sound' }] },
        ],
      },
    ]).children[0] as Menu;
    expect(menu).toBeInstanceOf(Menu);
    expect(menu.pages).toHaveLength(4);
    expect(menu.currentPage?.title).toBe('Settings');
    expect(menu.sidebarPage?.title).toBe('Menu');
    menu.currentPage?.entries[0]?.dispatchEvent('clicked');
    expect(menu.currentPage?.title).toBe('Display');
  });

  it('uses the rootPage the menu names', () => {
    const menu = load([
      {
        type: 'menu',
        width: 300,
        height: 240,
        rootPage: 'b',
        pages: [
          { id: 'a', title: 'A' },
          { id: 'b', title: 'B' },
        ],
      },
    ]).children[0] as Menu;
    expect(menu.currentPage?.title).toBe('B');
  });

  it('names a missing page in the error, with the pages that exist', () => {
    const scene: SceneNode = {
      type: 'menu',
      width: 300,
      height: 240,
      pages: [{ id: 'a', items: [{ text: 'Go', page: 'nowhere' }] }],
    };
    expect(() => load([scene])).toThrow(/"nowhere".*\["a"\]/);
    expect(() => load([{ ...scene, pages: [{ id: 'a' }], rootPage: 'missing' }])).toThrow(
      /rootPage.*"missing"/,
    );
  });

  it('rejects a section nested inside a section', () => {
    const scene = {
      type: 'menu',
      width: 300,
      height: 240,
      pages: [
        {
          id: 'a',
          items: [{ kind: 'section', items: [{ kind: 'section', items: [] }] }],
        },
      ],
    } as unknown as SceneNode;
    expect(() => load([scene])).toThrow(/section inside a section/);
  });

  it('names the new types in the unknown-type error', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 10,
      height: 10,
      children: [{ type: 'nope', width: 1, height: 1 } as unknown as SceneNode],
    };
    expect(() => loadScreen(scene)).toThrow(/win, tabview, tileview, msgbox, menu/);
  });

  it('renders every W4 widget without throwing', () => {
    const root = load([
      { type: 'win', width: 200, height: 120, title: 'Win' },
      { type: 'tabview', width: 200, height: 120, tabs: [{ name: 'A' }, { name: 'B' }] },
      { type: 'tileview', width: 200, height: 120, tiles: [{ col: 0, row: 0 }] },
      { type: 'msgbox', width: 200, text: 'Hello', buttons: ['OK'] },
      {
        type: 'menu',
        width: 200,
        height: 120,
        pages: [{ id: 'a', title: 'A', items: [{ text: 'One' }] }],
      },
    ]);
    expect(() => root.render(createFakeCanvasContext())).not.toThrow();
  });
});

describe('loadScreen W5 widgets', () => {
  function load(children: SceneNode[]): Container {
    return loadScreen({ version: SCENE_SCHEMA_VERSION, width: 400, height: 400, children });
  }

  it('builds a Table with its cells, widths, header rows and per-cell flags', () => {
    const table = load([
      {
        type: 'table',
        width: 240,
        height: 120,
        cells: [
          ['Name', 'Qty'],
          ['Apple', '3'],
        ],
        columnWidths: [150, 60],
        headerRows: 1,
        cellFlags: [
          { row: 0, col: 0, mergeRight: true },
          { row: 1, col: 0, crop: true },
        ],
      },
    ]).children[0] as Table;
    expect(table).toBeInstanceOf(Table);
    expect(table.rowCount).toBe(2);
    expect(table.cell(1, 0)).toBe('Apple');
    expect(table.columnWidth(0)).toBe(150);
    expect(table.headerRows).toBe(1);
    expect(table.cellFlags(0, 0)).toMatchObject({ mergeRight: true });
    expect(table.cellFlags(1, 0)).toMatchObject({ crop: true });
  });

  it('builds a Table from a row and column count', () => {
    const table = load([{ type: 'table', width: 100, height: 50, rows: 2, columns: 3 }])
      .children[0] as Table;
    expect(table.rowCount).toBe(2);
    expect(table.columnCount).toBe(3);
  });

  it('builds a Calendar with its dates and settings', () => {
    const calendar = load([
      {
        type: 'calendar',
        width: 210,
        height: 280,
        year: 2026,
        month: 11,
        today: { year: 2026, month: 11, day: 22 },
        selected: { year: 2026, month: 11, day: 3 },
        highlighted: [{ year: 2026, month: 11, day: 5 }],
        firstDayOfWeek: 1,
        header: 'dropdown',
        yearRange: [2020, 2030],
      },
    ]).children[0] as Calendar;
    expect(calendar).toBeInstanceOf(Calendar);
    expect(calendar).toMatchObject({
      year: 2026,
      month: 11,
      firstDayOfWeek: 1,
      headerMode: 'dropdown',
    });
    expect(calendar.selectedDate).toEqual({ year: 2026, month: 11, day: 3 });
    expect(calendar.isHighlighted({ year: 2026, month: 11, day: 5 })).toBe(true);
    expect(calendar.today).toEqual({ year: 2026, month: 11, day: 22 });
  });

  it('builds a Canvas and runs its drawing steps in order', () => {
    const bufferContext = createFakeCanvasContext();
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(
      bufferContext as unknown as ReturnType<HTMLCanvasElement['getContext']>,
    );
    const canvas = load([
      {
        type: 'canvas',
        width: 120,
        height: 80,
        backgroundColor: '#ffffff',
        draw: [
          { op: 'rect', x: 1, y: 2, width: 3, height: 4, color: '#ff0000' },
          { op: 'line', x1: 0, y1: 0, x2: 5, y2: 5, lineWidth: 2 },
          { op: 'arc', x: 20, y: 20, radius: 10, startAngle: 0, endAngle: 180 },
          { op: 'text', text: 'Hi', x: 5, y: 5, align: 'center' },
          { op: 'circle', x: 9, y: 9, radius: 3 },
          { op: 'strokeRect', x: 1, y: 1, width: 5, height: 5 },
          { op: 'pixel', x: 7, y: 7, color: '#00ff00' },
          { op: 'fill', color: '#000000' },
        ],
      },
    ]).children[0] as Canvas;
    expect(canvas).toBeInstanceOf(Canvas);
    expect(canvas.hasBuffer).toBe(true);
    expect(bufferContext.fillRect).toHaveBeenCalledWith(1, 2, 3, 4);
    expect(bufferContext.lineTo).toHaveBeenCalledWith(5, 5);
    expect(bufferContext.arc).toHaveBeenCalledWith(20, 20, 10, 0, Math.PI);
    expect(bufferContext.fillText).toHaveBeenCalledWith('Hi', 5, 5);
    expect(bufferContext.strokeRect).toHaveBeenCalledWith(1, 1, 5, 5);
    expect(bufferContext.fillRect).toHaveBeenLastCalledWith(0, 0, 120, 80);
  });

  it('builds a Chart with its series', () => {
    const chart = load([
      {
        type: 'chart',
        width: 200,
        height: 100,
        chartType: 'bar',
        pointCount: 3,
        yMin: -10,
        yMax: 10,
        series: [
          { color: '#ff0000', values: [1, null, 3] },
          { values: [4], hidden: true },
        ],
      },
    ]).children[0] as Chart;
    expect(chart).toBeInstanceOf(Chart);
    expect(chart).toMatchObject({ chartType: 'bar', pointCount: 3, yMin: -10, yMax: 10 });
    expect(chart.series).toHaveLength(2);
    expect(chart.series[0]).toMatchObject({ color: '#ff0000', values: [1, null, 3] });
    expect(chart.series[1]).toMatchObject({ hidden: true, values: [4, null, null] });
  });

  it('builds scatter series from points', () => {
    const chart = load([
      {
        type: 'chart',
        width: 200,
        height: 100,
        chartType: 'scatter',
        pointCount: 2,
        series: [
          {
            points: [
              { x: 10, y: 20 },
              { x: 30, y: 40 },
            ],
          },
        ],
      },
    ]).children[0] as Chart;
    expect(chart.series[0]?.xValues).toEqual([10, 30]);
    expect(chart.series[0]?.values).toEqual([20, 40]);
  });

  it('names the new types in the unknown-type error', () => {
    const scene: Scene = {
      version: SCENE_SCHEMA_VERSION,
      width: 10,
      height: 10,
      children: [{ type: 'nope', width: 1, height: 1 } as unknown as SceneNode],
    };
    expect(() => loadScreen(scene)).toThrow(
      /menu, table, calendar, canvas, chart, animimg, gif, qrcode, barcode/,
    );
  });

  it('builds a barcode node', () => {
    const barcode = load([
      {
        type: 'barcode',
        width: 200,
        height: 50,
        text: '590123412345',
        format: 'ean13',
        quietZoneModules: 9,
      },
    ]).children[0] as Barcode;
    expect(barcode).toBeInstanceOf(Barcode);
    expect(barcode.symbol?.text).toBe('5901234123457');
    expect(barcode.quietZoneModules).toBe(9);
    expect(() => barcode.render(createFakeCanvasContext())).not.toThrow();
  });

  it('builds a qrcode node', () => {
    const qr = load([
      {
        type: 'qrcode',
        width: 90,
        height: 90,
        text: 'https://example.com',
        errorCorrection: 'Q',
        quietZoneModules: 2,
      },
    ]).children[0] as QrCode;
    expect(qr).toBeInstanceOf(QrCode);
    expect(qr.symbol?.errorCorrection).toBe('Q');
    expect(qr.quietZoneModules).toBe(2);
    expect(() => qr.render(createFakeCanvasContext())).not.toThrow();
  });

  it('builds a gif node without a source as a placeholder', () => {
    const gif = load([{ type: 'gif', width: 30, height: 30 }]).children[0] as Gif;
    expect(gif).toBeInstanceOf(Gif);
    expect(() => gif.render(createFakeCanvasContext())).not.toThrow();
  });

  it('builds an animimg node', () => {
    class FakeImage {
      src = '';
      addEventListener(): void {}
    }
    vi.stubGlobal('Image', FakeImage);
    try {
      const anim = load([
        {
          type: 'animimg',
          width: 30,
          height: 30,
          srcs: ['a.png'],
          durationMs: 500,
          repeatCount: 2,
        },
      ]).children[0] as AnimImg;
      expect(anim).toBeInstanceOf(AnimImg);
      expect(anim.durationMs).toBe(500);
      expect(anim.repeatCount).toBe(2);
      expect(() => anim.render(createFakeCanvasContext())).not.toThrow();
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('renders every W5 widget so far without throwing', () => {
    const root = load([
      { type: 'table', width: 200, height: 100, cells: [['a', 'b']] },
      { type: 'calendar', width: 210, height: 280, today: { year: 2026, month: 11, day: 22 } },
      { type: 'chart', width: 200, height: 100, series: [{ values: [1, 2, 3] }] },
    ]);
    expect(() => root.render(createFakeCanvasContext())).not.toThrow();
  });
});
