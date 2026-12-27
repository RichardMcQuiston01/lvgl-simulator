import { LvObject, type LvObjectOptions } from '../core/LvObject.js';
import { paintRoundedRect } from '../rendering/shapes.js';
import { encodeBarcode, type BarcodeFormat, type BarcodeSymbol } from './barcodeEncoder.js';

export interface BarcodeOptions extends LvObjectOptions {
  /** The text to encode. Empty or omitted draws just the light box. */
  readonly text?: string;
  /** Symbology (default `'code128'`, as in LVGL's `lv_barcode`). */
  readonly format?: BarcodeFormat;
  /** Colour of the bars (default black). Mirrors `lv_barcode_set_dark_color`. */
  readonly darkColor?: string;
  /** Colour of the background and quiet zone (default white). Mirrors `lv_barcode_set_light_color`. */
  readonly lightColor?: string;
  /** Light margin left and right of the bars, in modules (default 0; scanners want about 10). */
  readonly quietZoneModules?: number;
}

/**
 * A 1-D barcode, mirroring LVGL's `lv_barcode`. Encoded by a pure TypeScript
 * encoder (Code 128, Code 39 and EAN-13). Bars span the full height; each
 * module is a whole number of pixels wide, at the largest width that fits,
 * and the symbol is centred. If the text cannot be encoded, `error` holds a
 * descriptive message and only the light box is drawn. Not clickable by
 * default.
 */
export class Barcode extends LvObject {
  darkColor: string;
  lightColor: string;
  quietZoneModules: number;
  /** The encoded symbol, or undefined when there is no text or encoding failed. */
  symbol: BarcodeSymbol | undefined;
  /** Why the last `update` failed, or undefined. */
  error: Error | undefined;

  private currentText = '';
  private currentFormat: BarcodeFormat;

  /** Creates the widget and encodes `text` when given. */
  constructor(options: BarcodeOptions) {
    super({ ...options, clickable: options.clickable ?? false });
    this.darkColor = options.darkColor ?? '#000000';
    this.lightColor = options.lightColor ?? '#ffffff';
    this.quietZoneModules = options.quietZoneModules ?? 0;
    this.currentFormat = options.format ?? 'code128';
    this.update(options.text ?? '');
  }

  /** The text currently encoded. */
  get text(): string {
    return this.currentText;
  }

  /**
   * Encodes new text (and optionally a new format). Returns true on success;
   * on failure returns false, keeps the light box and sets `error`. Mirrors
   * `lv_barcode_update`.
   */
  update(text: string, format?: BarcodeFormat): boolean {
    this.currentText = text;
    this.currentFormat = format ?? this.currentFormat;
    this.symbol = undefined;
    this.error = undefined;
    if (text === '') {
      return true;
    }
    try {
      this.symbol = encodeBarcode(text, this.currentFormat);
      return true;
    } catch (caught) {
      this.error = caught instanceof Error ? caught : new Error(String(caught));
      return false;
    }
  }

  /** Paints the light box, then each run of bar modules as one rectangle. */
  protected override paintSelf(context: CanvasRenderingContext2D): void {
    const { x, y } = this.getAbsolutePosition();
    const style = this.resolvedStyle;
    paintRoundedRect(context, x, y, this.width, this.height, style.radius ?? 0, this.lightColor);
    if (!this.symbol) {
      return;
    }

    const { modules } = this.symbol;
    const total = modules.length + 2 * Math.max(0, this.quietZoneModules);
    const wholeWidth = Math.floor(this.width / total);
    const moduleWidth = wholeWidth >= 1 ? wholeWidth : this.width / total;
    const originX = x + Math.floor((this.width - moduleWidth * modules.length) / 2);

    context.fillStyle = this.darkColor;
    let runStart = -1;
    for (let index = 0; index <= modules.length; index += 1) {
      const dark = index < modules.length && modules[index] === true;
      if (dark && runStart < 0) {
        runStart = index;
      } else if (!dark && runStart >= 0) {
        context.fillRect(
          originX + runStart * moduleWidth,
          y,
          (index - runStart) * moduleWidth,
          this.height,
        );
        runStart = -1;
      }
    }
  }
}
