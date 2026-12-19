import { describe, expect, it } from 'vitest';
import { createFakeCanvasContext } from '../testing/fakeCanvasContext.js';
import { Barcode } from './Barcode.js';
import { encodeBarcode } from './barcodeEncoder.js';

type FillRectMock = { mock: { calls: number[][] } };

function fillRectCalls(context: CanvasRenderingContext2D): number[][] {
  return (context.fillRect as unknown as FillRectMock).mock.calls;
}

describe('Barcode', () => {
  it('is not clickable by default', () => {
    expect(new Barcode({ width: 100, height: 40 }).clickable).toBe(false);
  });

  it('encodes its text with Code 128 by default', () => {
    const barcode = new Barcode({ width: 200, height: 40, text: 'Hello' });
    expect(barcode.symbol?.format).toBe('code128');
    expect(barcode.text).toBe('Hello');
    expect(barcode.error).toBeUndefined();
  });

  it('draws whole-pixel bars, centred, spanning the full height', () => {
    const barcode = new Barcode({ x: 5, y: 7, width: 300, height: 40, text: 'Hello' });
    const context = createFakeCanvasContext();
    barcode.render(context);
    // 90 modules in 300 px: 3 px each, 270 px wide, centred.
    const calls = fillRectCalls(context);
    expect(calls.length).toBeGreaterThan(0);
    const darkModules = barcode.symbol?.modules.filter(Boolean).length ?? 0;
    expect(calls.reduce((sum, [, , width = 0]) => sum + width, 0)).toBe(darkModules * 3);
    expect(calls.every((call) => call[1] === 7 && call[3] === 40)).toBe(true);
    expect(Math.min(...calls.map((call) => call[0] ?? 0))).toBe(5 + 15);
  });

  it('shrinks the module width to make room for the quiet zone', () => {
    const barcode = new Barcode({
      width: 300,
      height: 40,
      text: '5901234123457',
      format: 'ean13',
      quietZoneModules: 9,
    });
    const context = createFakeCanvasContext();
    barcode.render(context);
    // 95 + 18 = 113 modules in 300 px: 2 px each.
    expect(fillRectCalls(context)[0]?.[2]).toBe(2);
  });

  it('updates its text and format, returning whether it worked', () => {
    const barcode = new Barcode({ width: 200, height: 40, text: 'a' });
    expect(barcode.update('590123412345', 'ean13')).toBe(true);
    expect(barcode.symbol?.modules).toEqual(encodeBarcode('590123412345', 'ean13').modules);
  });

  it('reports a descriptive error for unsupported text and keeps the light box', () => {
    const barcode = new Barcode({ width: 200, height: 40, text: 'A_B', format: 'code39' });
    expect(barcode.symbol).toBeUndefined();
    expect(barcode.error?.message).toMatch(/"_" is not supported/);
    const context = createFakeCanvasContext();
    expect(() => barcode.render(context)).not.toThrow();
    expect(context.fillRect).not.toHaveBeenCalled();
    expect(barcode.update('AB')).toBe(true);
    expect(barcode.error).toBeUndefined();
  });

  it('draws only the light box for empty text', () => {
    const barcode = new Barcode({ width: 100, height: 40 });
    const context = createFakeCanvasContext();
    barcode.render(context);
    expect(context.fillRect).not.toHaveBeenCalled();
    expect(context.fill).toHaveBeenCalled();
  });
});
