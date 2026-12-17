import { LvObject, type LvObjectOptions } from '../core/LvObject.js';
import { paintRoundedRect } from '../rendering/shapes.js';
import { mergeStyle } from '../style/Style.js';
import { defaultTheme } from '../theme/defaultTheme.js';
import { frameAt, type AnimImgFrame } from './animImgMath.js';

export interface AnimImgOptions extends LvObjectOptions {
  /** Already-available frames, in play order. Entries from `srcs` are appended as they load. */
  readonly frames?: readonly CanvasImageSource[];
  /** Frame URLs, loaded asynchronously in order (see `onLoad`). A frame that fails to load is skipped. */
  readonly srcs?: readonly string[];
  /** Time for one pass over all frames in ms (default 1000). Mirrors `lv_animimg_set_duration`. */
  readonly durationMs?: number;
  /** Number of passes; `Infinity` (default) loops forever. Mirrors `lv_animimg_set_repeat_count`. */
  readonly repeatCount?: number;
  /** Start playing at construction (default true). Otherwise call `start()`. */
  readonly autoStart?: boolean;
  /** Called each time a `srcs` frame finishes loading. */
  readonly onLoad?: () => void;
  /** Clock in ms, defaulting to `performance.now()`. Inject one for deterministic output. */
  readonly now?: () => number;
}

/**
 * A frame-sequence animation, mirroring LVGL's `lv_animimg`. The frame comes
 * from the clock at paint time, so it advances while the simulator repaints
 * every frame (`simulator.start()`); under `renderOnce()` it shows a single
 * frame. Shows a placeholder box until a frame is available. Not clickable
 * by default.
 */
export class AnimImg extends LvObject {
  durationMs: number;
  repeatCount: number;

  private readonly frameList: CanvasImageSource[];
  private readonly now: () => number;
  private readonly onLoadCallback: (() => void) | undefined;
  /** Clock reading when playback (re)started; undefined while stopped. */
  private startedAt: number | undefined;

  /** Creates the widget and begins loading `srcs`. */
  constructor(options: AnimImgOptions) {
    super({
      ...options,
      clickable: options.clickable ?? false,
      style: {
        base: mergeStyle({ bgColor: defaultTheme.disabledColor }, options.style?.base),
        states: options.style?.states,
      },
    });
    this.durationMs = options.durationMs ?? 1000;
    this.repeatCount = options.repeatCount ?? Infinity;
    this.frameList = [...(options.frames ?? [])];
    this.now = options.now ?? ((): number => performance.now());
    this.onLoadCallback = options.onLoad;
    if (options.autoStart ?? true) {
      this.start();
    }
    options.srcs?.forEach((src, order) => this.loadFrame(src, order));
  }

  /** Number of frames available right now. */
  get frameCount(): number {
    return this.frameList.length;
  }

  /** True while playback is running (including a held final frame after the last pass). */
  get playing(): boolean {
    return this.startedAt !== undefined;
  }

  /** The frame currently shown, from the clock. Index 0 while stopped. */
  get currentFrame(): AnimImgFrame {
    if (this.startedAt === undefined) {
      return { index: 0, done: false };
    }
    return frameAt(
      this.now() - this.startedAt,
      this.frameList.length,
      this.durationMs,
      this.repeatCount,
    );
  }

  /** Restarts playback from the first frame. */
  start(): void {
    this.startedAt = this.now();
  }

  /** Stops playback and rewinds to the first frame. */
  stop(): void {
    this.startedAt = undefined;
  }

  /** Appends a frame, e.g. one decoded elsewhere. */
  addFrame(frame: CanvasImageSource): void {
    this.frameList.push(frame);
  }

  private loadFrame(src: string, order: number): void {
    const element = new Image();
    element.addEventListener('load', () => {
      // Keep play order even when later frames finish loading first.
      const position = Math.min(order, this.frameList.length);
      this.frameList.splice(position, 0, element);
      this.onLoadCallback?.();
    });
    element.src = src;
  }

  /** Paints the current frame scaled to the widget box, or a placeholder. */
  protected override paintSelf(context: CanvasRenderingContext2D): void {
    const { x, y } = this.getAbsolutePosition();
    const frame = this.frameList[this.currentFrame.index];
    if (frame) {
      context.drawImage(frame, x, y, this.width, this.height);
      return;
    }
    const style = this.resolvedStyle;
    paintRoundedRect(
      context,
      x,
      y,
      this.width,
      this.height,
      style.radius ?? 0,
      style.bgColor ?? defaultTheme.disabledColor,
    );
  }
}
