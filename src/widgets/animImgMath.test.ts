import { describe, expect, it } from 'vitest';
import { frameAt } from './animImgMath.js';

describe('frameAt', () => {
  it('steps through frames evenly across one pass', () => {
    expect(frameAt(0, 4, 400, Infinity)).toEqual({ index: 0, done: false });
    expect(frameAt(99, 4, 400, Infinity).index).toBe(0);
    expect(frameAt(100, 4, 400, Infinity).index).toBe(1);
    expect(frameAt(250, 4, 400, Infinity).index).toBe(2);
    expect(frameAt(399, 4, 400, Infinity).index).toBe(3);
  });

  it('loops forever when the repeat count is infinite', () => {
    expect(frameAt(400, 4, 400, Infinity)).toEqual({ index: 0, done: false });
    expect(frameAt(1_000_150, 4, 400, Infinity).index).toBe(
      Math.floor(((1_000_150 % 400) / 400) * 4),
    );
  });

  it('holds the last frame after the final pass', () => {
    expect(frameAt(799, 4, 400, 2)).toEqual({ index: 3, done: false });
    expect(frameAt(800, 4, 400, 2)).toEqual({ index: 3, done: true });
    expect(frameAt(5000, 4, 400, 1)).toEqual({ index: 3, done: true });
  });

  it('treats repeat counts below one as a single pass', () => {
    expect(frameAt(400, 4, 400, 0)).toEqual({ index: 3, done: true });
  });

  it('clamps negative elapsed time to the first frame', () => {
    expect(frameAt(-50, 4, 400, Infinity).index).toBe(0);
  });

  it('decides completion by time and passes for a single frame, too', () => {
    expect(frameAt(0, 1, 400, 1)).toEqual({ index: 0, done: false });
    expect(frameAt(399, 1, 400, 1)).toEqual({ index: 0, done: false });
    expect(frameAt(400, 1, 400, 1)).toEqual({ index: 0, done: true });
    expect(frameAt(1000, 1, 400, 2)).toEqual({ index: 0, done: true });
    expect(frameAt(799, 1, 400, 2)).toEqual({ index: 0, done: false });
    expect(frameAt(1_000_000, 1, 400, Infinity)).toEqual({ index: 0, done: false });
  });

  it('handles degenerate inputs', () => {
    expect(frameAt(10, 0, 400, Infinity)).toEqual({ index: 0, done: true });
    expect(frameAt(10, 3, 0, Infinity)).toEqual({ index: 2, done: true });
  });
});
