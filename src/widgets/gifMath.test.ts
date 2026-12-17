import { describe, expect, it } from 'vitest';
import { gifFrameAt, normaliseFrameDelay } from './gifMath.js';

describe('normaliseFrameDelay', () => {
  it('keeps normal delays and replaces tiny ones with 100 ms', () => {
    expect(normaliseFrameDelay(20)).toBe(20);
    expect(normaliseFrameDelay(250)).toBe(250);
    expect(normaliseFrameDelay(0)).toBe(100);
    expect(normaliseFrameDelay(10)).toBe(100);
  });
});

describe('gifFrameAt', () => {
  const delays = [100, 300, 200];

  it('walks the frames by their own delays', () => {
    expect(gifFrameAt(0, delays, Infinity)).toEqual({ index: 0, done: false });
    expect(gifFrameAt(99, delays, Infinity).index).toBe(0);
    expect(gifFrameAt(100, delays, Infinity).index).toBe(1);
    expect(gifFrameAt(399, delays, Infinity).index).toBe(1);
    expect(gifFrameAt(400, delays, Infinity).index).toBe(2);
    expect(gifFrameAt(599, delays, Infinity).index).toBe(2);
  });

  it('loops forever by default', () => {
    expect(gifFrameAt(600, delays, Infinity)).toEqual({ index: 0, done: false });
    expect(gifFrameAt(600 * 1000 + 150, delays, Infinity).index).toBe(1);
  });

  it('holds the last frame after the final pass', () => {
    expect(gifFrameAt(1199, delays, 2)).toEqual({ index: 2, done: false });
    expect(gifFrameAt(1200, delays, 2)).toEqual({ index: 2, done: true });
    expect(gifFrameAt(700, delays, 0)).toEqual({ index: 2, done: true });
  });

  it('clamps negative time and handles degenerate input', () => {
    expect(gifFrameAt(-5, delays, Infinity).index).toBe(0);
    expect(gifFrameAt(10, [], Infinity)).toEqual({ index: 0, done: true });
    expect(gifFrameAt(10, [0, 0], Infinity)).toEqual({ index: 1, done: true });
  });
});
