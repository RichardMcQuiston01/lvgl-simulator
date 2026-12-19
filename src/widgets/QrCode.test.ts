import { describe, expect, it } from 'vitest';
import { createFakeCanvasContext } from '../testing/fakeCanvasContext.js';
import { QrCode } from './QrCode.js';
import { encodeQr } from './qrEncoder.js';

type FillRectMock = { mock: { calls: number[][] } };

function fillRectCalls(context: CanvasRenderingContext2D): number[][] {
  return (context.fillRect as unknown as FillRectMock).mock.calls;
}

describe('QrCode', () => {
  it('is not clickable by default', () => {
    expect(new QrCode({ width: 100, height: 100 }).clickable).toBe(false);
  });

  it('encodes its text and exposes the symbol', () => {
    const qr = new QrCode({ width: 100, height: 100, text: 'HELLO WORLD', errorCorrection: 'Q' });
    expect(qr.symbol?.version).toBe(1);
    expect(qr.symbol?.errorCorrection).toBe('Q');
    expect(qr.text).toBe('HELLO WORLD');
    expect(qr.error).toBeUndefined();
  });

  it('draws whole-pixel modules, centred, covering exactly the dark modules', () => {
    const qr = new QrCode({ x: 10, y: 20, width: 100, height: 80, text: 'HELLO WORLD' });
    const context = createFakeCanvasContext();
    qr.render(context);
    // 21 modules in 80 px: 3 px each, 63 px wide, centred in the 100x80 box.
    const calls = fillRectCalls(context);
    expect(calls.length).toBeGreaterThan(0);
    const darkArea = calls.reduce((sum, [, , width = 0, height = 0]) => sum + width * height, 0);
    const darkModules = qr.symbol?.modules.flat().filter(Boolean).length ?? 0;
    expect(darkArea).toBe(darkModules * 9);
    expect(calls[0]?.[3]).toBe(3);
    expect(Math.min(...calls.map((call) => call[0] ?? 0))).toBe(10 + Math.floor((100 - 63) / 2));
    expect(Math.min(...calls.map((call) => call[1] ?? 0))).toBe(20 + Math.floor((80 - 63) / 2));
  });

  it('shrinks the cell size to make room for the quiet zone', () => {
    const qr = new QrCode({ width: 100, height: 100, text: 'HELLO WORLD', quietZoneModules: 4 });
    const context = createFakeCanvasContext();
    qr.render(context);
    // 21 + 8 = 29 modules in 100 px: 3 px each.
    expect(fillRectCalls(context)[0]?.[3]).toBe(3);
  });

  it('updates its text and level, returning whether it worked', () => {
    const qr = new QrCode({ width: 100, height: 100, text: 'a' });
    expect(qr.update('a longer piece of text to encode', 'H')).toBe(true);
    expect(qr.symbol?.errorCorrection).toBe('H');
    expect(qr.symbol?.modules).toEqual(
      encodeQr('a longer piece of text to encode', { errorCorrection: 'H' }).modules,
    );
  });

  it('reports a descriptive error for text that is too long and keeps drawing the light box', () => {
    const qr = new QrCode({ width: 50, height: 50, text: 'x'.repeat(9000) });
    expect(qr.symbol).toBeUndefined();
    expect(qr.error?.message).toMatch(/does not fit in a QR Code/);
    const context = createFakeCanvasContext();
    expect(() => qr.render(context)).not.toThrow();
    expect(context.fillRect).not.toHaveBeenCalled();
    expect(qr.update('ok')).toBe(true);
    expect(qr.error).toBeUndefined();
  });

  it('draws only the light box for empty text', () => {
    const qr = new QrCode({ width: 50, height: 50 });
    const context = createFakeCanvasContext();
    qr.render(context);
    expect(qr.symbol).toBeUndefined();
    expect(context.fillRect).not.toHaveBeenCalled();
    expect(context.fill).toHaveBeenCalled();
  });
});
