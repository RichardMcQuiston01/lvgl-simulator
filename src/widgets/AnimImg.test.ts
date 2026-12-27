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

  describe('loading srcs', () => {
    interface FakeImageInstance {
      src: string;
      fire: () => void;
    }
    const created: FakeImageInstance[] = [];

    function stubImages(): void {
      created.length = 0;
      class FakeImage implements FakeImageInstance {
        src = '';
        private handler: () => void = () => {};
        addEventListener(_type: string, handler: () => void): void {
          this.handler = handler;
        }
        fire(): void {
          this.handler();
        }
      }
      vi.stubGlobal(
        'Image',
        class extends FakeImage {
          constructor() {
            super();
            created.push(this);
          }
        },
      );
    }

    function drawnFrame(anim: AnimImg): unknown {
      const context = createFakeCanvasContext();
      anim.render(context);
      return (context.drawImage as unknown as { mock: { calls: unknown[][] } }).mock.calls.at(
        -1,
      )?.[0];
    }

    it('keeps play order whatever order the frames finish loading in, and reports each load', () => {
      stubImages();
      try {
        const onLoad = vi.fn();
        const time = { now: 0 };
        const anim = new AnimImg({
          width: 1,
          height: 1,
          srcs: ['a.png', 'b.png', 'c.png'],
          durationMs: 300,
          now: () => time.now,
          onLoad,
        });
        expect(anim.frameCount).toBe(0);
        created[2]?.fire();
        created[1]?.fire();
        created[0]?.fire();
        expect(anim.frameCount).toBe(3);
        expect(onLoad).toHaveBeenCalledTimes(3);
        expect(drawnFrame(anim)).toBe(created[0]);
        time.now = 100;
        expect(drawnFrame(anim)).toBe(created[1]);
        time.now = 200;
        expect(drawnFrame(anim)).toBe(created[2]);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('puts supplied frames first and URL frames after them', () => {
      stubImages();
      try {
        const time = { now: 0 };
        const supplied = [frame('s0'), frame('s1')];
        const anim = new AnimImg({
          width: 1,
          height: 1,
          frames: supplied,
          srcs: ['a.png', 'b.png'],
          durationMs: 400,
          now: () => time.now,
        });
        created[1]?.fire();
        created[0]?.fire();
        const seen: unknown[] = [];
        for (const elapsed of [0, 100, 200, 300]) {
          time.now = elapsed;
          seen.push(drawnFrame(anim));
        }
        expect(seen).toEqual([supplied[0], supplied[1], created[0], created[1]]);
      } finally {
        vi.unstubAllGlobals();
      }
    });

    it('plays the frames that have loaded while others are still pending', () => {
      stubImages();
      try {
        const anim = new AnimImg({ width: 1, height: 1, srcs: ['a.png', 'b.png'], now: () => 0 });
        created[1]?.fire();
        expect(anim.frameCount).toBe(1);
        expect(drawnFrame(anim)).toBe(created[1]);
      } finally {
        vi.unstubAllGlobals();
      }
    });
  });
});
