import { describe, expect, it, vi } from 'vitest';
import { createFakeCanvasContext } from '../testing/fakeCanvasContext.js';
import { Gif } from './Gif.js';
import type { GifDecoded, GifFrame } from './gifDecoder.js';

function frame(label: string, durationMs: number): GifFrame {
  return { image: { label } as unknown as CanvasImageSource, durationMs };
}

function clocked(options: { passes?: number; autoStart?: boolean } = {}): {
  gif: Gif;
  time: { now: number };
  frames: GifFrame[];
} {
  const time = { now: 500 };
  const frames = [frame('a', 100), frame('b', 300), frame('c', 200)];
  const gif = new Gif({
    width: 20,
    height: 10,
    x: 3,
    y: 4,
    frames,
    now: () => time.now,
    ...options,
  });
  return { gif, time, frames };
}

describe('Gif', () => {
  it('is not clickable by default', () => {
    expect(clocked().gif.clickable).toBe(false);
  });

  it('draws each frame for its own delay, scaled to its box', () => {
    const { gif, time, frames } = clocked();
    const context = createFakeCanvasContext();
    gif.render(context);
    expect(context.drawImage).toHaveBeenLastCalledWith(frames[0]?.image, 3, 4, 20, 10);
    time.now += 150;
    gif.render(context);
    expect(context.drawImage).toHaveBeenLastCalledWith(frames[1]?.image, 3, 4, 20, 10);
    time.now += 300;
    gif.render(context);
    expect(context.drawImage).toHaveBeenLastCalledWith(frames[2]?.image, 3, 4, 20, 10);
  });

  it('treats a too-short declared delay as 100 ms', () => {
    const time = { now: 0 };
    const frames = [frame('a', 0), frame('b', 100)];
    const gif = new Gif({ width: 1, height: 1, frames, now: () => time.now });
    time.now = 99;
    expect(gif.currentFrame.index).toBe(0);
    time.now = 100;
    expect(gif.currentFrame.index).toBe(1);
  });

  it('holds the last frame after the final pass', () => {
    const { gif, time } = clocked({ passes: 1 });
    time.now += 5000;
    expect(gif.currentFrame).toEqual({ index: 2, done: true });
  });

  it('waits for start() when autoStart is false, and stop() rewinds', () => {
    const { gif, time } = clocked({ autoStart: false });
    time.now += 400;
    expect(gif.playing).toBe(false);
    expect(gif.currentFrame.index).toBe(0);
    gif.start();
    time.now += 150;
    expect(gif.currentFrame.index).toBe(1);
    gif.stop();
    expect(gif.currentFrame.index).toBe(0);
  });

  it('draws a placeholder until frames exist', () => {
    const gif = new Gif({ width: 20, height: 10 });
    const context = createFakeCanvasContext();
    gif.render(context);
    expect(context.drawImage).not.toHaveBeenCalled();
    expect(context.fill).toHaveBeenCalled();
  });

  it('decodes bytes with the injected decoder and reports load', async () => {
    const decoded: GifDecoded = { frames: [frame('x', 100)], passes: 3 };
    const decode = vi.fn(async () => decoded);
    const onLoad = vi.fn();
    const gif = new Gif({ width: 1, height: 1, data: new ArrayBuffer(4), decode, onLoad });
    await vi.waitFor(() => expect(onLoad).toHaveBeenCalledTimes(1));
    expect(decode).toHaveBeenCalledTimes(1);
    expect(gif.frameCount).toBe(1);
    expect(gif.playing).toBe(true);
  });

  it('stays stopped when stop() is called while decoding is still pending', async () => {
    let finishDecoding: (decoded: GifDecoded) => void = () => {};
    const decode = vi.fn(
      (): Promise<GifDecoded> =>
        new Promise((resolve) => {
          finishDecoding = resolve;
        }),
    );
    const onLoad = vi.fn();
    const gif = new Gif({ width: 1, height: 1, data: new ArrayBuffer(4), decode, onLoad });
    gif.stop();
    await vi.waitFor(() => expect(decode).toHaveBeenCalledTimes(1));
    finishDecoding({ frames: [frame('x', 100)], passes: 1 });
    await vi.waitFor(() => expect(onLoad).toHaveBeenCalledTimes(1));
    expect(gif.frameCount).toBe(1);
    expect(gif.playing).toBe(false);
    expect(gif.currentFrame.index).toBe(0);
  });

  it('plays once decoded when start() is called while autoStart is false', async () => {
    const decode = async (): Promise<GifDecoded> => ({ frames: [frame('x', 100)], passes: 1 });
    const onLoad = vi.fn();
    const gif = new Gif({
      width: 1,
      height: 1,
      data: new ArrayBuffer(4),
      decode,
      onLoad,
      autoStart: false,
    });
    gif.start();
    await vi.waitFor(() => expect(onLoad).toHaveBeenCalledTimes(1));
    expect(gif.playing).toBe(true);
  });

  it('fetches src, then decodes it', async () => {
    const bytes = new ArrayBuffer(8);
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: true, arrayBuffer: async () => bytes })),
    );
    try {
      const decode = vi.fn(async () => ({ frames: [frame('x', 100)], passes: 1 }));
      const onLoad = vi.fn();
      new Gif({ width: 1, height: 1, src: 'a.gif', decode, onLoad });
      await vi.waitFor(() => expect(onLoad).toHaveBeenCalled());
      expect(decode).toHaveBeenCalledWith(bytes);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('reports a descriptive error for an HTTP failure and keeps the placeholder', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => ({ ok: false, status: 404 })),
    );
    try {
      const onError = vi.fn();
      const gif = new Gif({ width: 1, height: 1, src: 'missing.gif', onError });
      await vi.waitFor(() => expect(onError).toHaveBeenCalled());
      expect(gif.loadError?.message).toBe('Could not fetch the GIF at "missing.gif": HTTP 404.');
      expect(gif.frameCount).toBe(0);
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it('reports a decoder failure', async () => {
    const onError = vi.fn();
    const gif = new Gif({
      width: 1,
      height: 1,
      data: new ArrayBuffer(1),
      decode: async () => {
        throw new Error('bad gif');
      },
      onError,
    });
    await vi.waitFor(() => expect(onError).toHaveBeenCalled());
    expect(gif.loadError?.message).toBe('bad gif');
  });

  it('explains when ImageDecoder is missing', async () => {
    const { decodeGifWithImageDecoder } = await import('./gifDecoder.js');
    vi.stubGlobal('ImageDecoder', undefined);
    try {
      await expect(decodeGifWithImageDecoder(new ArrayBuffer(1))).rejects.toThrow(
        /no WebCodecs ImageDecoder/,
      );
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
