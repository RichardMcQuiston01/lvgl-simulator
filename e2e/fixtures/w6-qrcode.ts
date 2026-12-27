import { QrCode, createSimulator } from '@lvgl-simulator';

declare global {
  interface Window {
    __ready?: boolean;
  }
}

const container = document.querySelector<HTMLDivElement>('#app');
if (!container) {
  throw new Error('Missing #app container element in e2e/fixtures/w6-qrcode.html.');
}

const simulator = createSimulator(container, { width: 360, height: 240 });

// Alphanumeric, version 1, with the standard four-module quiet zone.
simulator.screen.addChild(
  new QrCode({
    x: 12,
    y: 12,
    width: 108,
    height: 108,
    text: 'HELLO WORLD',
    errorCorrection: 'Q',
    quietZoneModules: 4,
  }),
);
// Byte mode URL, no quiet zone (LVGL's default), on a coloured surround.
simulator.screen.addChild(
  new QrCode({
    x: 132,
    y: 12,
    width: 108,
    height: 108,
    text: 'https://example.com/lvgl-simulator',
    errorCorrection: 'L',
  }),
);
// Custom colours and high error correction.
simulator.screen.addChild(
  new QrCode({
    x: 252,
    y: 12,
    width: 96,
    height: 96,
    text: 'lvgl-simulator',
    errorCorrection: 'H',
    quietZoneModules: 2,
    darkColor: '#0d47a1',
    lightColor: '#e3f2fd',
  }),
);
// Numeric mode, a larger symbol, and a rounded light box.
simulator.screen.addChild(
  new QrCode({
    x: 12,
    y: 132,
    width: 96,
    height: 96,
    text: '31415926535897932384626433832795028841971693993751',
    quietZoneModules: 2,
    style: { base: { radius: 12 } },
  }),
);
// Text too long to encode: only the light box is drawn.
simulator.screen.addChild(
  new QrCode({ x: 132, y: 132, width: 96, height: 96, text: 'x'.repeat(9000) }),
);

simulator.renderOnce();
window.__ready = true;
