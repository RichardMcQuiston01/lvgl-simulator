import { LvObject, type LvObjectOptions } from '../core/LvObject.js';
import { paintRoundedRect } from '../rendering/shapes.js';
import { mergeStyle } from '../style/Style.js';
import { defaultTheme } from '../theme/defaultTheme.js';
import { decodeGifWithImageDecoder, type GifDecode, type GifFrame } from './gifDecoder.js';
import { gifFrameAt, normaliseFrameDelay, type GifFramePick } from './gifMath.js';

export interface GifOptions extends LvObjectOptions {
  /** URL of a GIF, fetched and decoded asynchronously (see `onLoad`/`onError`). */
  readonly src?: string;
  /** GIF bytes already in memory. Takes precedence over `src`. */
  readonly data?: ArrayBuffer;
  /** Pre-decoded frames, for tests or another decoder. Takes precedence over `data`/`src`. */
  readonly frames?: readonly GifFrame[];
  /** Number of passes over the frames when `frames` is given; the GIF's own loop count otherwise. Default `Infinity`. */
  readonly passes?: number;
  /** Decoder used for `src`/`data`; defaults to WebCodecs `ImageDecoder`. */
  readonly decode?: GifDecode;
  /** Called once the frames are ready. Keep the render loop running (or call `renderOnce()`) to draw them. */
  readonly onLoad?: () => void;
  /** Called with a descriptive error when fetching or decoding fails. The placeholder stays. */
  readonly onError?: (error: Error) => void;
  /** Start playing as soon as frames are ready (default true). Otherwise call `start()`. */
  readonly autoStart?: boolean;
  /** Clock in ms, defaulting to `performance.now()`. Inject one for deterministic output. */
  readonly now?: () => number;
}

/**
 * An animated GIF, mirroring LVGL's `lv_gif`. Frames are decoded with the
 * browser's WebCodecs `ImageDecoder` and each is shown for its own delay.
 * The frame comes from the clock at paint time, so it animates while the
 * simulator repaints every frame (`simulator.start()`) and shows one frame
 * under `renderOnce()`. Until decoding finishes (or if it fails) a
 * placeholder box is drawn. Not clickable by default.
 */
export class Gif extends LvObject {
  private frameList: readonly GifFrame[] = [];
  private durations: readonly number[] = [];
  private passes: number;
  private readonly now: () => number;
  /** Whether playback should run once frames are ready: the `autoStart` default until the caller calls `start()` or `stop()`. */
  private playRequested: boolean;
  private readonly onLoadCallback: (() => void) | undefined;
  private readonly onErrorCallback: ((error: Error) => void) | undefined;
  private startedAt: number | undefined;
  /** The last decoding error, or undefined. */
  loadError: Error | undefined;

  /** Creates the widget and begins decoding `src`/`data` when given. */
  constructor(options: GifOptions) {
    super({
      ...options,
      clickable: options.clickable ?? false,
      style: {
        base: mergeStyle({ bgColor: defaultTheme.disabledColor }, options.style?.base),
        states: options.style?.states,
      },
    });
    this.passes = options.passes ?? Infinity;
    this.now = options.now ?? ((): number => performance.now());
    this.playRequested = options.autoStart ?? true;
    this.onLoadCallback = options.onLoad;
    this.onErrorCallback = options.onError;

    if (options.frames) {
      this.setFrames(options.frames, this.passes);
    } else if (options.data) {
      void this.decodeBytes(Promise.resolve(options.data), options.decode);
    } else if (options.src) {
      void this.decodeBytes(this.fetchBytes(options.src), options.decode);
    }
  }

  /** Number of decoded frames (0 until decoding finishes). */
  get frameCount(): number {
    return this.frameList.length;
  }

  /** True while playback is running. */
  get playing(): boolean {
    return this.startedAt !== undefined;
  }

  /** The frame currently shown, from the clock. Index 0 while stopped. */
  get currentFrame(): GifFramePick {
    if (this.startedAt === undefined) {
      return { index: 0, done: false };
    }
    return gifFrameAt(this.now() - this.startedAt, this.durations, this.passes);
  }

  /** Restarts playback from the first frame. */
  start(): void {
    this.playRequested = true;
    this.startedAt = this.now();
  }

  /** Stops playback and rewinds to the first frame. */
  stop(): void {
    this.playRequested = false;
    this.startedAt = undefined;
  }

  private setFrames(frames: readonly GifFrame[], passes: number): void {
    this.frameList = frames;
    this.durations = frames.map((frame) => normaliseFrameDelay(frame.durationMs));
    this.passes = passes;
    if (this.playRequested) {
      this.start();
    }
  }

  private async fetchBytes(src: string): Promise<ArrayBuffer> {
    const response = await fetch(src);
    if (!response.ok) {
      throw new Error(`Could not fetch the GIF at "${src}": HTTP ${response.status}.`);
    }
    return response.arrayBuffer();
  }

  private async decodeBytes(
    bytes: Promise<ArrayBuffer>,
    decode: GifDecode | undefined,
  ): Promise<void> {
    try {
      const decoded = await (decode ?? decodeGifWithImageDecoder)(await bytes);
      this.setFrames(decoded.frames, decoded.passes);
      this.onLoadCallback?.();
    } catch (error) {
      this.loadError = error instanceof Error ? error : new Error(String(error));
      this.onErrorCallback?.(this.loadError);
    }
  }

  /** Paints the current frame scaled to the widget box, or a placeholder. */
  protected override paintSelf(context: CanvasRenderingContext2D): void {
    const { x, y } = this.getAbsolutePosition();
    const frame = this.frameList[this.currentFrame.index];
    if (frame) {
      context.drawImage(frame.image, x, y, this.width, this.height);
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
