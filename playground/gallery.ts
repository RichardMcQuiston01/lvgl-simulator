import {
  Chart,
  createSimulator,
  loadScreen,
  type Scene,
  type SceneNode,
  type Simulator,
} from '@lvgl-simulator';

const GALLERY_WIDTH = 360;
const GALLERY_HEIGHT = 640;
const PAGE_PADDING = 12;
const PAGE_ROW_GAP = 10;
const CONTENT_WIDTH = GALLERY_WIDTH - PAGE_PADDING * 2;
const LIVE_CHART_INTERVAL_MS = 400;

/** A gallery page: its button label, the widgets it shows, and a hook for anything that moves. */
interface GalleryPage {
  readonly id: string;
  readonly title: string;
  readonly children: readonly SceneNode[];
  /** Starts live behavior on the loaded page; returns a function that stops it. */
  readonly animate?: (root: ReturnType<typeof loadScreen>) => () => void;
}

/** A one-line caption above a group of widgets. */
function caption(text: string): SceneNode {
  return {
    type: 'label',
    width: CONTENT_WIDTH,
    height: 16,
    text,
    textColor: '#616161',
    fontSize: 12,
  };
}

/** A left-to-right row of widgets. */
function row(height: number, children: readonly SceneNode[]): SceneNode {
  return {
    type: 'container',
    width: CONTENT_WIDTH,
    height,
    layout: { type: 'flex', direction: 'row', columnGap: 12, crossAlign: 'center' },
    children,
  };
}

const PAGES: readonly GalleryPage[] = [
  {
    id: 'basics',
    title: 'Basics',
    children: [
      caption('Button, checkbox, radio buttons'),
      row(32, [
        { type: 'button', width: 100, height: 32, text: 'Button' },
        { type: 'checkbox', width: 110, height: 24, text: 'Checkbox', checked: true },
      ]),
      row(24, [
        {
          type: 'checkbox',
          width: 100,
          height: 24,
          text: 'Radio A',
          radioGroup: 'demo',
          checked: true,
        },
        { type: 'checkbox', width: 100, height: 24, text: 'Radio B', radioGroup: 'demo' },
      ]),
      caption('Switch and slider'),
      row(24, [
        { type: 'switch', width: 44, height: 24, checked: true },
        { type: 'slider', width: 200, height: 20, value: 40 },
      ]),
      caption('Bar'),
      { type: 'bar', width: CONTENT_WIDTH, height: 12, value: 65 },
      caption('Arc, LED and spinner'),
      row(100, [
        { type: 'arc', width: 100, height: 100, value: 70 },
        { type: 'led', width: 24, height: 24, color: '#e53935', brightness: 255 },
        { type: 'spinner', width: 48, height: 48 },
      ]),
      caption('Line'),
      {
        type: 'line',
        width: CONTENT_WIDTH,
        height: 40,
        points: [
          { x: 0, y: 30 },
          { x: 60, y: 6 },
          { x: 120, y: 26 },
          { x: 190, y: 4 },
          { x: 260, y: 28 },
          { x: 330, y: 10 },
        ],
      },
    ],
  },
  {
    id: 'input',
    title: 'Input',
    children: [
      caption('Textarea'),
      {
        type: 'textarea',
        width: CONTENT_WIDTH,
        height: 56,
        text: 'Click to type',
        placeholder: 'Type here',
      },
      row(36, [
        { type: 'spinbox', width: 130, height: 36, value: 12, min: 0, max: 99, digitCount: 2 },
        {
          type: 'dropdown',
          width: 150,
          height: 36,
          options: ['Apple', 'Banana', 'Cherry'],
          selected: 1,
        },
      ]),
      caption('Roller and button matrix'),
      row(96, [
        {
          type: 'roller',
          width: 100,
          height: 96,
          options: ['Mon', 'Tue', 'Wed', 'Thu', 'Fri'],
          selected: 2,
        },
        {
          type: 'buttonmatrix',
          width: 210,
          height: 96,
          map: ['1', '2', '3', '\n', '4', '5', '6'],
          oneChecked: true,
        },
      ]),
      caption('Keyboard'),
      { type: 'keyboard', width: CONTENT_WIDTH, height: 170 },
    ],
  },
  {
    id: 'containers',
    title: 'Containers',
    children: [
      caption('List'),
      {
        type: 'list',
        width: CONTENT_WIDTH,
        height: 130,
        items: [
          { kind: 'text', text: 'Files' },
          { kind: 'button', text: 'Open' },
          { kind: 'button', text: 'Save' },
          { kind: 'button', text: 'Close' },
        ],
      },
      caption('Tabview'),
      {
        type: 'tabview',
        width: CONTENT_WIDTH,
        height: 150,
        tabs: [
          {
            name: 'One',
            children: [{ type: 'label', width: 200, height: 20, text: 'First tab' }],
          },
          {
            name: 'Two',
            children: [{ type: 'label', width: 200, height: 20, text: 'Second tab' }],
          },
          {
            name: 'Three',
            children: [{ type: 'label', width: 200, height: 20, text: 'Third tab' }],
          },
        ],
      },
      caption('Window'),
      {
        type: 'win',
        width: CONTENT_WIDTH,
        height: 150,
        title: 'A window',
        headerButtons: [{ text: 'OK' }],
        children: [{ type: 'label', width: 240, height: 20, text: 'Window content' }],
      },
    ],
  },
  {
    id: 'navigation',
    title: 'Navigation',
    children: [
      caption('Tileview: swipe sideways'),
      {
        type: 'tileview',
        width: CONTENT_WIDTH,
        height: 150,
        tiles: [
          {
            col: 0,
            row: 0,
            children: [{ type: 'label', width: 200, height: 20, text: 'Tile 1: swipe left' }],
          },
          {
            col: 1,
            row: 0,
            children: [{ type: 'label', width: 200, height: 20, text: 'Tile 2: swipe right' }],
          },
        ],
      },
      caption('Menu'),
      {
        type: 'menu',
        width: CONTENT_WIDTH,
        height: 190,
        rootPage: 'main',
        pages: [
          {
            id: 'main',
            title: 'Settings',
            items: [
              { text: 'Display', page: 'display' },
              { text: 'Sound', page: 'sound' },
            ],
          },
          { id: 'display', title: 'Display', items: [{ text: 'Brightness' }] },
          { id: 'sound', title: 'Sound', items: [{ text: 'Volume' }] },
        ],
      },
      caption('Message box'),
      {
        type: 'msgbox',
        width: CONTENT_WIDTH,
        height: 150,
        title: 'Hello',
        text: 'A message box with two buttons.',
        buttons: ['Apply', 'Close'],
        modal: false,
        boxWidth: 300,
      },
    ],
  },
  {
    id: 'data',
    title: 'Table & calendar',
    children: [
      caption('Table: header row and wrapped text'),
      {
        type: 'table',
        width: CONTENT_WIDTH,
        height: 150,
        columnWidths: [150, 80, 106],
        headerRows: 1,
        cells: [
          ['Item', 'Qty', 'Price'],
          ['Apple', '3', '$1.20'],
          ['Banana bread with walnuts and honey', '12', '$24.00'],
          ['Cherry', '5', '$6.50'],
        ],
      },
      caption('Calendar'),
      {
        type: 'calendar',
        width: CONTENT_WIDTH,
        height: 260,
        today: { year: 2026, month: 12, day: 12 },
        selected: { year: 2026, month: 12, day: 25 },
        highlighted: [
          { year: 2026, month: 12, day: 5 },
          { year: 2026, month: 12, day: 18 },
        ],
      },
    ],
  },
  {
    id: 'charts',
    title: 'Charts',
    children: [
      caption('Line chart'),
      {
        type: 'chart',
        width: CONTENT_WIDTH,
        height: 140,
        pointCount: 8,
        series: [
          { color: '#f44336', values: [10, 35, 20, 60, 45, 80, 55, 90] },
          { color: '#2196f3', values: [70, 50, null, 30, 40, 20, 35, 15] },
        ],
      },
      caption('Bar chart'),
      {
        type: 'chart',
        width: CONTENT_WIDTH,
        height: 130,
        chartType: 'bar',
        pointCount: 5,
        yMin: -50,
        yMax: 100,
        verticalDivisions: 0,
        series: [
          { color: '#4caf50', values: [40, 80, -20, 60, 100] },
          { color: '#ff9800', values: [-30, 20, 50, -10, 70] },
        ],
      },
      caption('Live chart: a new value every moment'),
      {
        type: 'chart',
        width: CONTENT_WIDTH,
        height: 130,
        pointCount: 24,
        pointRadius: 0,
        series: [{ color: '#9c27b0', values: [] }],
      },
    ],
    animate: (root) => {
      const liveChart = root.children[root.children.length - 1];
      if (!(liveChart instanceof Chart)) {
        throw new Error('The last widget on the charts page should be the live chart.');
      }
      const series = liveChart.series[0];
      if (!series) {
        throw new Error('The live chart should have one series.');
      }
      let step = 0;
      // Start with a full trace so the chart looks alive straight away.
      for (let index = 0; index < liveChart.pointCount; index += 1) {
        step += 1;
        liveChart.setNextValue(series, 50 + 40 * Math.sin(step / 4));
      }
      const timer = window.setInterval(() => {
        step += 1;
        liveChart.setNextValue(series, 50 + 40 * Math.sin(step / 4) + (Math.random() - 0.5) * 10);
      }, LIVE_CHART_INTERVAL_MS);
      return () => window.clearInterval(timer);
    },
  },
  {
    id: 'drawing',
    title: 'Canvas & text',
    children: [
      caption('Canvas: drawn from a list of steps'),
      {
        type: 'canvas',
        width: CONTENT_WIDTH,
        height: 120,
        backgroundColor: '#fafafa',
        draw: [
          { op: 'rect', x: 12, y: 12, width: 70, height: 44, color: '#2196f3', radius: 8 },
          { op: 'strokeRect', x: 96, y: 12, width: 70, height: 44, color: '#f44336', lineWidth: 3 },
          { op: 'circle', x: 210, y: 34, radius: 22, color: '#4caf50' },
          { op: 'line', x1: 12, y1: 80, x2: 320, y2: 80, lineWidth: 4, rounded: true },
          {
            op: 'arc',
            x: 252,
            y: 34,
            radius: 18,
            startAngle: 0,
            endAngle: 270,
            color: '#9c27b0',
            lineWidth: 5,
          },
          { op: 'text', text: 'Drawn from code', x: 12, y: 100, fontSize: 16, color: '#333333' },
        ],
      },
      caption('Span: styled runs of text'),
      {
        type: 'span',
        width: CONTENT_WIDTH,
        height: 56,
        mode: 'break',
        spans: [
          { text: 'Plain, ' },
          { text: 'bold red, ', style: { textColor: '#d32f2f' } },
          {
            text: 'and big blue text wrapping across lines.',
            style: { textColor: '#1565c0', textFontSize: 18 },
          },
        ],
      },
      caption('Arc label and scale'),
      {
        type: 'arclabel',
        width: 200,
        height: 60,
        text: 'Text on an arc',
        radius: 50,
        startAngle: 200,
        sweepAngle: 140,
        centerOffsetY: 35,
      },
      {
        type: 'scale',
        width: CONTENT_WIDTH,
        height: 48,
        mode: 'horizontalBottom',
        min: 0,
        max: 100,
      },
    ],
  },
];

const container = document.querySelector<HTMLDivElement>('#app');
const nav = document.querySelector<HTMLElement>('#nav');
if (!container || !nav) {
  throw new Error('Missing #app or #nav element in playground/gallery.html.');
}

let activeSimulator: Simulator | undefined;
let stopAnimation: (() => void) | undefined;

/** Tears down the page on screen: its live behavior, its simulator and its canvas. */
function unmountActivePage(): void {
  stopAnimation?.();
  stopAnimation = undefined;
  activeSimulator?.destroy();
  activeSimulator = undefined;
  container?.replaceChildren();
}

/** Builds `page` from its JSON scene and puts it on screen. */
function mountPage(page: GalleryPage): void {
  unmountActivePage();
  const scene: Scene = {
    version: 1,
    width: GALLERY_WIDTH,
    height: GALLERY_HEIGHT,
    padding: PAGE_PADDING,
    layout: { type: 'flex', direction: 'column', rowGap: PAGE_ROW_GAP, crossAlign: 'start' },
    children: page.children,
  };
  const simulator = createSimulator(container as HTMLDivElement, {
    width: GALLERY_WIDTH,
    height: GALLERY_HEIGHT,
  });
  const root = loadScreen(scene);
  simulator.screen.addChild(root);
  stopAnimation = page.animate?.(root);
  simulator.start();
  activeSimulator = simulator;
  history.replaceState(null, '', `#${page.id}`);
}

for (const page of PAGES) {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = page.title;
  button.dataset['page'] = page.id;
  button.addEventListener('click', () => {
    mountPage(page);
    for (const other of nav.querySelectorAll('button')) {
      other.setAttribute('aria-pressed', String(other === button));
    }
  });
  nav.appendChild(button);
}

const initialId = window.location.hash.slice(1);
const initialButton =
  nav.querySelector<HTMLButtonElement>(`button[data-page="${initialId}"]`) ??
  nav.querySelector<HTMLButtonElement>('button');
initialButton?.click();
