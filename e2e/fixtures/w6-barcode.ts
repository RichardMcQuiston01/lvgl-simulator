import { Barcode, createSimulator } from '@lvgl-simulator';

declare global {
  interface Window {
    __ready?: boolean;
  }
}

const container = document.querySelector<HTMLDivElement>('#app');
if (!container) {
  throw new Error('Missing #app container element in e2e/fixtures/w6-barcode.html.');
}

const simulator = createSimulator(container, { width: 360, height: 260 });

// Code 128, mixed text and digits (switches between subsets B and C), with a quiet zone.
simulator.screen.addChild(
  new Barcode({ x: 12, y: 12, width: 336, height: 56, text: 'LVGL-2026', quietZoneModules: 10 }),
);
// Code 128, digits only (subset C), no quiet zone (LVGL's default).
simulator.screen.addChild(
  new Barcode({ x: 12, y: 80, width: 336, height: 40, text: '0123456789012345' }),
);
// Code 39 in custom colours.
simulator.screen.addChild(
  new Barcode({
    x: 12,
    y: 132,
    width: 336,
    height: 48,
    text: 'SIMULATOR',
    format: 'code39',
    quietZoneModules: 10,
    darkColor: '#0d47a1',
    lightColor: '#e3f2fd',
  }),
);
// EAN-13 from twelve digits (the check digit is added).
simulator.screen.addChild(
  new Barcode({
    x: 12,
    y: 192,
    width: 220,
    height: 56,
    text: '590123412345',
    format: 'ean13',
    quietZoneModules: 9,
  }),
);
// Text a Code 39 barcode cannot hold: only the light box is drawn.
simulator.screen.addChild(
  new Barcode({ x: 244, y: 192, width: 104, height: 56, text: 'a_b', format: 'code39' }),
);

simulator.renderOnce();
window.__ready = true;
