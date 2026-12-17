import { describe, expect, it, vi } from 'vitest';
import { createFakeCanvasContext } from '../testing/fakeCanvasContext.js';
import { AnimImg } from './AnimImg.js';

function frame(label: string): CanvasImageSource {
  return { label } as unknown as CanvasImageSource;
}

function clocked(options: { repeatCount?: number; autoStart?: boolean } = {}): {
  anim: AnimImg;
  time: { now: number };
  frames: CanvasImageSource[];
} {
  const time = { now: 1000 };
  const frames = [frame('a'), frame('b'), frame('c'), frame('d')];
  const anim = new AnimImg({
    width: 20,
    height: 10,
    x: 3,
    y: 4,
    frames,
    durationMs: 400,
    now: () => time.now,
    ...options,
  });
  return { anim, time, frames };
}

describe('AnimImg', () => {
  it('is not clickable by default', () => {
    expect(clocked().anim.clickable).toBe(false);
  });

  it('draws the frame for the elapsed time, scaled to its box', () => {
    const { anim, time, frames } = clocked();
    const context = createFakeCanvasContext();
    anim.render(context);
    expect(context.drawImage).toHaveBeenLastCalledWith(frames[0], 3, 4, 20, 10);
    time.now += 250;
    anim.render(context);
    expect(context.drawImage).toHaveBeenLastCalledWith(frames[2], 3, 4, 20, 10);
  });

  it('holds the last frame once the repeat count runs out', () => {
    const { anim, time, frames } = clocked({ repeatCount: 1 });
    time.now += 5000;
    const context = createFakeCanvasContext();
    anim.render(context);
    expect(context.drawImage).toHaveBeenLastCalledWith(frames[3], 3, 4, 20, 10);
    expect(anim.currentFrame.done).toBe(true);
  });

  it('stays on the first frame until started when autoStart is false', () => {
    const { anim, time } = clocked({ autoStart: false });
    time.now += 300;
    expect(anim.playing).toBe(false);
    expect(anim.currentFrame.index).toBe(0);
    anim.start();
    time.now += 150;
    expect(anim.currentFrame.index).toBe(1);
    anim.stop();
    expect(anim.currentFrame.index).toBe(0);
  });

  it('restarts from the first frame on start()', () => {
    const { anim, time } = clocked();
    time.now += 300;
    expect(anim.currentFrame.index).toBe(3);
    anim.start();
    expect(anim.currentFrame.index).toBe(0);
  });

  it('draws a placeholder box when it has no frames', () => {
    const anim = new AnimImg({ width: 20, height: 10 });
    const context = createFakeCanvasContext();
    anim.render(context);
    expect(context.drawImage).not.toHaveBeenCalled();
    expect(context.fill).toHaveBeenCalled();
  });

  it('accepts frames added later', () => {
    const anim = new AnimImg({ width: 20, height: 10, durationMs: 100, now: () => 0 });
    const added = frame('late');
    anim.addFrame(added);
    expect(anim.frameCount).toBe(1);
    const context = createFakeCanvasContext();
    anim.render(context);
    expect(context.drawImage).toHaveBeenCalledWith(added, 0, 0, 20, 10);
  });

  it('loads srcs in play order and reports each load', () => {
    const fireLoad: Array<() => void> = [];
    class FakeImage {
      src = '';
      addEventListener(_type: string, handler: () => void): void {
        fireLoad.push(handler);
      }
    }
    vi.stubGlobal('Image', FakeImage);
    try {
      const onLoad = vi.fn();
      const anim = new AnimImg({ width: 1, height: 1, srcs: ['a.png', 'b.png'], onLoad });
      expect(anim.frameCount).toBe(0);
      fireLoad[1]?.();
      fireLoad[0]?.();
      expect(anim.frameCount).toBe(2);
      expect(onLoad).toHaveBeenCalledTimes(2);
    } finally {
      vi.unstubAllGlobals();
    }
  });
});
