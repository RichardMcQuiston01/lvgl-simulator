import { describe, expect, it, vi } from 'vitest';
import { createFakeCanvasContext } from '../testing/fakeCanvasContext.js';
import { Canvas, createDefaultCanvasBuffer, type CanvasBuffer } from './Canvas.js';

interface Harness {
  readonly canvas: Canvas;
  readonly buffer: CanvasBuffer;
  readonly bufferContext: CanvasRenderingContext2D;
  readonly factory: ReturnType<typeof vi.fn>;
}

function makeCanvas(options: { backgroundColor?: string; bufferWidth?: number } = {}): Harness {
  const bufferContext = createFakeCanvasContext();
  const buffer: CanvasBuffer = { image: {} as CanvasImageSource, context: bufferContext };
  const factory = vi.fn(() => buffer);
  const canvas = new Canvas({
    x: 10,
    y: 20,
    width: 100,
    height: 50,
    createBuffer: factory,
    ...options,
  });
  return { canvas, buffer, bufferContext, factory };
}

describe('Canvas buffer', () => {
  it('makes a buffer the size of the widget by default', () => {
    const { canvas, factory } = makeCanvas();
    expect(factory).toHaveBeenCalledWith(100, 50);
    expect(canvas.bufferWidth).toBe(100);
    expect(canvas.bufferHeight).toBe(50);
    expect(canvas.hasBuffer).toBe(true);
  });

  it('honours an explicit buffer size and resizes on request', () => {
    const { canvas, factory } = makeCanvas({ bufferWidth: 40 });
    expect(factory).toHaveBeenCalledWith(40, 50);
    canvas.resizeBuffer(20.4, 0);
    expect(factory).toHaveBeenLastCalledWith(20, 1);
    expect(canvas.bufferWidth).toBe(20);
    expect(canvas.bufferHeight).toBe(1);
  });

  it('fills the background at construction when asked', () => {
    const { bufferContext } = makeCanvas({ backgroundColor: '#ff0000' });
    expect(bufferContext.fillRect).toHaveBeenCalledWith(0, 0, 100, 50);
    expect(bufferContext.fillStyle).toBe('#ff0000');
  });

  it('does nothing, without throwing, when no buffer can be made', () => {
    const canvas = new Canvas({ x: 0, y: 0, width: 10, height: 10, createBuffer: () => undefined });
    expect(canvas.hasBuffer).toBe(false);
    expect(canvas.context).toBeUndefined();
    canvas.fillBackground('#fff');
    canvas.setPixel(1, 1, '#fff');
    canvas.fillRect(0, 0, 2, 2);
    canvas.strokeRect(0, 0, 2, 2);
    canvas.fillCircle(2, 2, 1);
    canvas.drawLine(0, 0, 1, 1);
    canvas.drawArc(2, 2, 1, 0, 90);
    canvas.drawText('x', 0, 0);
    canvas.drawImage({} as CanvasImageSource, 0, 0);
    canvas.clear();
    expect(canvas.getPixel(0, 0)).toBeUndefined();
    canvas.render(createFakeCanvasContext());
  });
});

describe('Canvas drawing', () => {
  it('clears the whole buffer', () => {
    const { canvas, bufferContext } = makeCanvas();
    canvas.clear();
    expect(bufferContext.clearRect).toHaveBeenCalledWith(0, 0, 100, 50);
  });

  it('sets and reads a pixel', () => {
    const { canvas, bufferContext } = makeCanvas();
    canvas.setPixel(3, 4, '#00ff00');
    expect(bufferContext.clearRect).toHaveBeenCalledWith(3, 4, 1, 1);
    expect(bufferContext.fillRect).toHaveBeenCalledWith(3, 4, 1, 1);
    (bufferContext.getImageData as ReturnType<typeof vi.fn>).mockReturnValueOnce({
      data: new Uint8ClampedArray([1, 2, 3, 4]),
    });
    expect(canvas.getPixel(3.7, 4)).toEqual({ r: 1, g: 2, b: 3, a: 4 });
    expect(bufferContext.getImageData).toHaveBeenCalledWith(3, 4, 1, 1);
  });

  it('returns no pixel outside the buffer', () => {
    const { canvas } = makeCanvas();
    expect(canvas.getPixel(-1, 0)).toBeUndefined();
    expect(canvas.getPixel(0, 50)).toBeUndefined();
    expect(canvas.getPixel(100, 0)).toBeUndefined();
  });

  it('fills plain and rounded rectangles', () => {
    const { canvas, bufferContext } = makeCanvas();
    canvas.fillRect(1, 2, 3, 4, { color: '#123456' });
    expect(bufferContext.fillRect).toHaveBeenCalledWith(1, 2, 3, 4);
    expect(bufferContext.fillStyle).toBe('#123456');
    canvas.fillRect(1, 2, 30, 40, { radius: 5 });
    expect(bufferContext.fill).toHaveBeenCalledTimes(1);
  });

  it('strokes plain and rounded rectangles with the given line settings', () => {
    const { canvas, bufferContext } = makeCanvas();
    canvas.strokeRect(1, 2, 3, 4, { width: 3, rounded: true });
    expect(bufferContext.strokeRect).toHaveBeenCalledWith(1, 2, 3, 4);
    expect(bufferContext.lineWidth).toBe(3);
    expect(bufferContext.lineCap).toBe('round');
    canvas.strokeRect(1, 2, 30, 40, { radius: 4 });
    expect(bufferContext.stroke).toHaveBeenCalledTimes(1);
    expect(bufferContext.lineCap).toBe('butt');
    expect(bufferContext.lineWidth).toBe(1);
  });

  it('fills circles, clamping a negative radius', () => {
    const { canvas, bufferContext } = makeCanvas();
    canvas.fillCircle(10, 11, -3);
    expect(bufferContext.arc).toHaveBeenCalledWith(10, 11, 0, 0, Math.PI * 2);
    expect(bufferContext.fill).toHaveBeenCalled();
  });

  it('draws lines', () => {
    const { canvas, bufferContext } = makeCanvas();
    canvas.drawLine(1, 2, 3, 4, { color: '#abcdef' });
    expect(bufferContext.moveTo).toHaveBeenCalledWith(1, 2);
    expect(bufferContext.lineTo).toHaveBeenCalledWith(3, 4);
    expect(bufferContext.stroke).toHaveBeenCalled();
    expect(bufferContext.strokeStyle).toBe('#abcdef');
  });

  it("draws arcs in degrees clockwise from 3 o'clock, skipping empty ones", () => {
    const { canvas, bufferContext } = makeCanvas();
    canvas.drawArc(20, 20, 10, 0, 90);
    expect(bufferContext.arc).toHaveBeenCalledWith(20, 20, 10, 0, Math.PI / 2);
    canvas.drawArc(20, 20, 10, 90, 90);
    canvas.drawArc(20, 20, 10, 90, 10);
    expect(bufferContext.arc).toHaveBeenCalledTimes(1);
  });

  it('draws text with the middle baseline and chosen alignment', () => {
    const { canvas, bufferContext } = makeCanvas();
    canvas.drawText('Hi', 5, 6, { fontSize: 20, fontFamily: 'serif', align: 'center' });
    expect(bufferContext.fillText).toHaveBeenCalledWith('Hi', 5, 6);
    expect(bufferContext.font).toBe('20px serif');
    expect(bufferContext.textAlign).toBe('center');
    expect(bufferContext.textBaseline).toBe('middle');
  });

  it('draws images at their own size or scaled, inside a saved state', () => {
    const { canvas, bufferContext } = makeCanvas();
    const source = {} as CanvasImageSource;
    canvas.drawImage(source, 1, 2);
    expect(bufferContext.drawImage).toHaveBeenLastCalledWith(source, 1, 2);
    canvas.drawImage(source, 3, 4, { width: 10, height: 20, opacity: 128 });
    expect(bufferContext.drawImage).toHaveBeenLastCalledWith(source, 3, 4, 10, 20);
    expect(bufferContext.save).toHaveBeenCalledTimes(2);
    expect(bufferContext.restore).toHaveBeenCalledTimes(2);
  });
});

describe('Canvas painting', () => {
  it('draws the buffer 1:1 at the widget origin, unsmoothed and clipped', () => {
    const { canvas, buffer } = makeCanvas({ bufferWidth: 40 });
    const screen = createFakeCanvasContext();
    canvas.render(screen);
    expect(screen.rect).toHaveBeenCalledWith(10, 20, 100, 50);
    expect(screen.clip).toHaveBeenCalled();
    expect(screen.imageSmoothingEnabled).toBe(false);
    expect(screen.drawImage).toHaveBeenCalledWith(buffer.image, 10, 20, 40, 50);
  });
});

describe('createDefaultCanvasBuffer', () => {
  it('returns undefined rather than throwing where no canvas can be made', () => {
    const originalDocument = globalThis.document;
    vi.stubGlobal('OffscreenCanvas', undefined);
    vi.stubGlobal('document', undefined);
    try {
      expect(createDefaultCanvasBuffer(10, 10)).toBeUndefined();
    } finally {
      vi.unstubAllGlobals();
      expect(globalThis.document).toBe(originalDocument);
    }
  });
});
