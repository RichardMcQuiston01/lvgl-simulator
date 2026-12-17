/** The frame an animated image shows at a point in time. */
export interface AnimImgFrame {
  /** Zero-based index of the frame to draw. */
  readonly index: number;
  /** True once every requested pass has finished (the last frame is held). */
  readonly done: boolean;
}

/**
 * Picks the frame for `elapsedMs` since playback began. One pass shows
 * every frame once, each for `durationMs / frameCount`. `repeatCount` is
 * the number of passes (`Infinity` loops forever); after the last pass the
 * final frame is held, as `lv_animimg` does when its repeat count runs out.
 */
export function frameAt(
  elapsedMs: number,
  frameCount: number,
  durationMs: number,
  repeatCount: number,
): AnimImgFrame {
  if (frameCount <= 0) {
    return { index: 0, done: true };
  }
  const lastIndex = frameCount - 1;
  if (durationMs <= 0 || frameCount === 1) {
    return { index: lastIndex, done: durationMs <= 0 || repeatCount <= 1 };
  }
  const passes = Math.max(1, repeatCount);
  const elapsed = Math.max(0, elapsedMs);
  if (elapsed >= durationMs * passes) {
    return { index: lastIndex, done: true };
  }
  const withinPass = elapsed % durationMs;
  const index = Math.min(lastIndex, Math.floor((withinPass / durationMs) * frameCount));
  return { index, done: false };
}
