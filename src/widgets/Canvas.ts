import { LvObject, type LvObjectOptions } from '../core/LvObject.js';
import { paintBackgroundAndBorder } from '../rendering/box.js';
import { traceRoundedRect } from '../rendering/shapes.js';
import { withOpacity } from '../style/color.js';
import { defaultTheme } from '../theme/defaultTheme.js';

/** A pixel buffer a {@link Canvas} draws into: something paintable and a 2D context that draws on it. */
export interface CanvasBuffer {
  readonly image: CanvasImageSource;
  readonly context: CanvasRenderingContext2D;
}

/**
 * Makes a `width` by `height` buffer, or `undefined` when none can be made
 * (a canvas with no drawing support). Pass your own to a {@link Canvas} to
 * draw somewhere else, such as an `OffscreenCanvas` or a test double.
 */
export type CanvasBufferFactory = (width: number, height: number) => CanvasBuffer | undefined;

/**
 * The default buffer: an `OffscreenCanvas` where there is one, otherwise a
 * detached `<canvas>` element. `undefined` where neither exists or can draw.
 */
export function createDefaultCanvasBuffer(width: number, height: number): CanvasBuffer | undefined {
  const pixelWidth = Math.max(1, Math.round(width));
  const pixelHeight = Math.max(1, Math.round(height));
  try {
    if (typeof OffscreenCanvas !== 'undefined') {
      const offscreen = new OffscreenCanvas(pixelWidth, pixelHeight);
      const context = offscreen.getContext('2d');
      return context
        ? { image: offscreen, context: context as unknown as CanvasRenderingContext2D }
        : undefined;
    }
    if (typeof document !== 'undefined') {
      const element = document.createElement('canvas');
      element.width = pixelWidth;
      element.height = pixelHeight;
      const context = element.getContext('2d');
      return context ? { image: element, context } : undefined;
    }
  } catch {
    // A host without canvas support just gets a canvas that draws nothing.
  }
  return undefined;
}

/** Options shared by the stroked drawing calls. */
export interface CanvasStrokeOptions {
  /** Stroke color (default black). */
  readonly color?: string;
  /** Stroke width in pixels (default 1). */
  readonly width?: number;
  /** Opacity, 0 to 255 like LVGL's `LV_OPA_*` (default 255). */
  readonly opacity?: number;
  /** Round the ends of a line or arc (default `false`). */
  readonly rounded?: boolean;
}

/** Options for the filled drawing calls. */
export interface CanvasFillOptions {
  /** Fill color (default black). */
  readonly color?: string;
  /** Opacity, 0 to 255 (default 255). */
  readonly opacity?: number;
  /** Corner radius for a rectangle (default 0). */
  readonly radius?: number;
}

/** Options for {@link Canvas.drawText}. */
export interface CanvasTextOptions {
  readonly color?: string;
  readonly opacity?: number;
  /** Font size in pixels (default the theme's). */
  readonly fontSize?: number;
  readonly fontFamily?: string;
  /** Which side of `x` the text sits on (default `'left'`). */
  readonly align?: 'left' | 'center' | 'right';
}

/** Options for {@link Canvas.drawImage}. */
export interface CanvasImageOptions {
  /** Draw scaled to this width (default the image's own). */
  readonly width?: number;
  /** Draw scaled to this height (default the image's own). */
  readonly height?: number;
  readonly opacity?: number;
}

export interface CanvasOptions extends LvObjectOptions {
  /** Width of the buffer in pixels (default the widget's width). Mirrors `lv_canvas_set_buffer`. */
  readonly bufferWidth?: number;
  /** Height of the buffer in pixels (default the widget's height). */
  readonly bufferHeight?: number;
  /** Fills the buffer with this color to start with (default transparent). */
  readonly backgroundColor?: string;
  /** Makes the buffer; defaults to {@link createDefaultCanvasBuffer}. */
  readonly createBuffer?: CanvasBufferFactory;
}

/**
 * A surface you draw on from code, mirroring LVGL's `lv_canvas`: the pixels
 * live in an off-screen buffer, drawn with {@link fillRect}, {@link drawLine},
 * {@link drawArc}, {@link drawText}, {@link drawImage} and friends, and the
 * widget paints the buffer. Drawing is immediate and permanent until you
 * {@link clear} or {@link fillBackground}. Coordinates are buffer pixels,
 * measured from the top-left, and the buffer is drawn 1:1 at the widget's
 * top-left, so a buffer larger or smaller than the widget is clipped or leaves
 * the rest empty. It never smooths the buffer when it paints it.
 */
export class Canvas extends LvObject {
  private readonly factory: CanvasBufferFactory;
  private buffer: CanvasBuffer | undefined;
  private widthInPixels: number;
  private heightInPixels: number;

  /** Creates a canvas with an empty buffer, or one filled with `options.backgroundColor`. */
  constructor(options: CanvasOptions) {
    super(options);
    this.factory = options.createBuffer ?? createDefaultCanvasBuffer;
    this.widthInPixels = Math.max(1, Math.round(options.bufferWidth ?? options.width));
    this.heightInPixels = Math.max(1, Math.round(options.bufferHeight ?? options.height));
    this.buffer = this.factory(this.widthInPixels, this.heightInPixels);
    if (options.backgroundColor !== undefined) {
      this.fillBackground(options.backgroundColor);
    }
  }

  /** The buffer's width in pixels. */
  get bufferWidth(): number {
    return this.widthInPixels;
  }

  /** The buffer's height in pixels. */
  get bufferHeight(): number {
    return this.heightInPixels;
  }

  /** Whether there is a buffer to draw on. It is missing where the host cannot make a canvas, and every drawing call then does nothing. */
  get hasBuffer(): boolean {
    return this.buffer !== undefined;
  }

  /** The buffer's 2D context, for drawing the calls here do not cover; `undefined` without a buffer. */
  get context(): CanvasRenderingContext2D | undefined {
    return this.buffer?.context;
  }

  /** Makes a new, empty buffer of the given size (dropping what was drawn). Mirrors `lv_canvas_set_buffer`. */
  resizeBuffer(width: number, height: number): void {
    this.widthInPixels = Math.max(1, Math.round(width));
    this.heightInPixels = Math.max(1, Math.round(height));
    this.buffer = this.factory(this.widthInPixels, this.heightInPixels);
  }

  /** Erases the whole buffer to transparent. */
  clear(): void {
    this.buffer?.context.clearRect(0, 0, this.widthInPixels, this.heightInPixels);
  }

  /** Fills the whole buffer with `color`, replacing what was there. Mirrors `lv_canvas_fill_bg`. */
  fillBackground(color: string, opacity = 255): void {
    const context = this.buffer?.context;
    if (!context) {
      return;
    }
    context.clearRect(0, 0, this.widthInPixels, this.heightInPixels);
    context.fillStyle = withOpacity(color, opacity);
    context.fillRect(0, 0, this.widthInPixels, this.heightInPixels);
  }

  /** Sets one pixel. Mirrors `lv_canvas_set_px`. */
  setPixel(x: number, y: number, color: string, opacity = 255): void {
    const context = this.buffer?.context;
    if (!context) {
      return;
    }
    context.clearRect(x, y, 1, 1);
    context.fillStyle = withOpacity(color, opacity);
    context.fillRect(x, y, 1, 1);
  }

  /** Reads one pixel as 0 to 255 red, green, blue and alpha values, or `undefined` outside the buffer or without one. Mirrors `lv_canvas_get_px`. */
  getPixel(
    x: number,
    y: number,
  ):
    { readonly r: number; readonly g: number; readonly b: number; readonly a: number } | undefined {
    const context = this.buffer?.context;
    if (!context || x < 0 || y < 0 || x >= this.widthInPixels || y >= this.heightInPixels) {
      return undefined;
    }
    const data = context.getImageData(Math.floor(x), Math.floor(y), 1, 1).data;
    return { r: data[0] ?? 0, g: data[1] ?? 0, b: data[2] ?? 0, a: data[3] ?? 0 };
  }

  /** Fills a rectangle, with rounded corners when `radius` is set. */
  fillRect(
    x: number,
    y: number,
    width: number,
    height: number,
    options: CanvasFillOptions = {},
  ): void {
    const context = this.buffer?.context;
    if (!context) {
      return;
    }
    context.fillStyle = withOpacity(options.color ?? '#000000', options.opacity ?? 255);
    if (options.radius && options.radius > 0) {
      traceRoundedRect(context, x, y, width, height, options.radius);
      context.fill();
    } else {
      context.fillRect(x, y, width, height);
    }
  }

  /** Outlines a rectangle, with rounded corners when `radius` is set. The stroke is centred on the edge. */
  strokeRect(
    x: number,
    y: number,
    width: number,
    height: number,
    options: CanvasStrokeOptions & { readonly radius?: number } = {},
  ): void {
    const context = this.buffer?.context;
    if (!context) {
      return;
    }
    this.applyStroke(context, options);
    if (options.radius && options.radius > 0) {
      traceRoundedRect(context, x, y, width, height, options.radius);
      context.stroke();
    } else {
      context.strokeRect(x, y, width, height);
    }
  }

  /** Fills a circle. */
  fillCircle(
    centerX: number,
    centerY: number,
    radius: number,
    options: CanvasFillOptions = {},
  ): void {
    const context = this.buffer?.context;
    if (!context) {
      return;
    }
    context.fillStyle = withOpacity(options.color ?? '#000000', options.opacity ?? 255);
    context.beginPath();
    context.arc(centerX, centerY, Math.max(0, radius), 0, Math.PI * 2);
    context.fill();
  }

  /** Draws a line from `(x1, y1)` to `(x2, y2)`. */
  drawLine(
    x1: number,
    y1: number,
    x2: number,
    y2: number,
    options: CanvasStrokeOptions = {},
  ): void {
    const context = this.buffer?.context;
    if (!context) {
      return;
    }
    this.applyStroke(context, options);
    context.beginPath();
    context.moveTo(x1, y1);
    context.lineTo(x2, y2);
    context.stroke();
  }

  /**
   * Draws an arc of the circle centred on `(centerX, centerY)`, from
   * `startDegrees` to `endDegrees` clockwise, with 0 at 3 o'clock like
   * LVGL's arcs. Mirrors `lv_draw_arc`.
   */
  drawArc(
    centerX: number,
    centerY: number,
    radius: number,
    startDegrees: number,
    endDegrees: number,
    options: CanvasStrokeOptions = {},
  ): void {
    const context = this.buffer?.context;
    if (!context || endDegrees <= startDegrees) {
      return;
    }
    this.applyStroke(context, options);
    context.beginPath();
    context.arc(
      centerX,
      centerY,
      Math.max(0, radius),
      (startDegrees * Math.PI) / 180,
      (endDegrees * Math.PI) / 180,
    );
    context.stroke();
  }

  /** Draws `text` with its vertical middle on `y`. */
  drawText(text: string, x: number, y: number, options: CanvasTextOptions = {}): void {
    const context = this.buffer?.context;
    if (!context) {
      return;
    }
    context.fillStyle = withOpacity(options.color ?? '#000000', options.opacity ?? 255);
    context.font = `${options.fontSize ?? defaultTheme.fontSize}px ${options.fontFamily ?? defaultTheme.fontFamily}`;
    context.textAlign = options.align ?? 'left';
    context.textBaseline = 'middle';
    context.fillText(text, x, y);
  }

  /** Draws an image (or another canvas) with its top-left at `(x, y)`. Mirrors `lv_canvas_copy_buf` / `lv_draw_image`. */
  drawImage(
    source: CanvasImageSource,
    x: number,
    y: number,
    options: CanvasImageOptions = {},
  ): void {
    const context = this.buffer?.context;
    if (!context) {
      return;
    }
    context.save();
    context.globalAlpha = Math.max(0, Math.min(255, options.opacity ?? 255)) / 255;
    if (options.width !== undefined && options.height !== undefined) {
      context.drawImage(source, x, y, options.width, options.height);
    } else {
      context.drawImage(source, x, y);
    }
    context.restore();
  }

  /** Sets the stroke state for one drawing call, leaving no line settings behind. */
  private applyStroke(context: CanvasRenderingContext2D, options: CanvasStrokeOptions): void {
    context.strokeStyle = withOpacity(options.color ?? '#000000', options.opacity ?? 255);
    context.lineWidth = options.width ?? 1;
    context.lineCap = options.rounded ? 'round' : 'butt';
  }

  /** Paints the widget's own background and border, then the buffer pixel for pixel at its top-left. */
  protected override paintSelf(context: CanvasRenderingContext2D): void {
    const { x, y } = this.getAbsolutePosition();
    paintBackgroundAndBorder(context, x, y, this.width, this.height, this.resolvedStyle);
    const buffer = this.buffer;
    if (!buffer) {
      return;
    }
    context.save();
    context.beginPath();
    context.rect(x, y, this.width, this.height);
    context.clip();
    context.imageSmoothingEnabled = false;
    context.drawImage(buffer.image, x, y, this.widthInPixels, this.heightInPixels);
    context.restore();
  }
}
