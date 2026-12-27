/** The frame an animated GIF shows at a point in time. */
export interface GifFramePick {
  /** Zero-based index of the frame to draw. */
  readonly index: number;
  /** True once every pass has finished (the last frame is held). */
  readonly done: boolean;
}

/** Smallest per-frame delay in ms. Browsers treat GIF delays under 20 ms as 100 ms; so do we. */
export const MIN_GIF_FRAME_MS = 20;
/** Delay used for frames that declare less than `MIN_GIF_FRAME_MS`. */
export const DEFAULT_GIF_FRAME_MS = 100;

/** Normalises a declared frame delay the way browsers do (too-short delays become 100 ms). */
export function normaliseFrameDelay(delayMs: number): number {
  return delayMs >= MIN_GIF_FRAME_MS ? delayMs : DEFAULT_GIF_FRAME_MS;
}

/**
 * Picks the frame for `elapsedMs` since playback began. `durationsMs` holds
 * each frame's delay; one pass is their sum. `passes` is the number of
 * passes (`Infinity` loops forever, values below 1 count as 1); after the
 * last pass the final frame is held.
 */
export function gifFrameAt(
  elapsedMs: number,
  durationsMs: readonly number[],
  passes: number,
): GifFramePick {
  if (durationsMs.length === 0) {
    return { index: 0, done: true };
  }
  const lastIndex = durationsMs.length - 1;
  const passLength = durationsMs.reduce((sum, delay) => sum + delay, 0);
  if (passLength <= 0) {
    return { index: lastIndex, done: true };
  }
  const elapsed = Math.max(0, elapsedMs);
  if (elapsed >= passLength * Math.max(1, passes)) {
    return { index: lastIndex, done: true };
  }
  let remaining = elapsed % passLength;
  for (let index = 0; index < durationsMs.length; index += 1) {
    const delay = durationsMs[index] ?? 0;
    if (remaining < delay) {
      return { index, done: false };
    }
    remaining -= delay;
  }
  return { index: lastIndex, done: false };
}
