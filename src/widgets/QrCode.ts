import { LvObject, type LvObjectOptions } from '../core/LvObject.js';
import { paintRoundedRect } from '../rendering/shapes.js';
import { encodeQr, type QrErrorCorrection, type QrSymbol } from './qrEncoder.js';

export interface QrCodeOptions extends LvObjectOptions {
  /** The text to encode (a URL, say). Empty or omitted draws just the light box. */
  readonly text?: string;
  /** Error-correction level (default `'M'`). */
  readonly errorCorrection?: QrErrorCorrection;
  /** Colour of the dark modules (default black). Mirrors `lv_qrcode_set_dark_color`. */
  readonly darkColor?: string;
  /** Colour of the background and quiet zone (default white). Mirrors `lv_qrcode_set_light_color`. */
  readonly lightColor?: string;
  /** Light border around the symbol, in modules (default 0, as in LVGL; scanners want 4). */
  readonly quietZoneModules?: number;
}

/**
 * A QR Code, mirroring LVGL's `lv_qrcode`. The symbol is encoded by a pure
 * TypeScript encoder (numeric, alphanumeric and byte modes, versions 1-40).
 * Modules are drawn as whole pixels, centred in the widget, at the largest
 * size that fits. If the text cannot be encoded, `error` holds a descriptive
 * message and only the light box is drawn. Not clickable by default.
 */
export class QrCode extends LvObject {
  darkColor: string;
  lightColor: string;
  quietZoneModules: number;
  /** The encoded symbol, or undefined when there is no text or encoding failed. */
  symbol: QrSymbol | undefined;
  /** Why the last `update` failed, or undefined. */
  error: Error | undefined;

  private currentText = '';
  private currentErrorCorrection: QrErrorCorrection;

  /** Creates the widget and encodes `text` when given. */
  constructor(options: QrCodeOptions) {
    super({ ...options, clickable: options.clickable ?? false });
    this.darkColor = options.darkColor ?? '#000000';
    this.lightColor = options.lightColor ?? '#ffffff';
    this.quietZoneModules = options.quietZoneModules ?? 0;
    this.currentErrorCorrection = options.errorCorrection ?? 'M';
    this.update(options.text ?? '');
  }

  /** The text currently encoded. */
  get text(): string {
    return this.currentText;
  }

  /**
   * Encodes new text (and optionally a new level). Returns true on success;
   * on failure returns false, keeps the light box and sets `error`.
   * Mirrors `lv_qrcode_update`.
   */
  update(text: string, errorCorrection?: QrErrorCorrection): boolean {
    this.currentText = text;
    this.currentErrorCorrection = errorCorrection ?? this.currentErrorCorrection;
    this.symbol = undefined;
    this.error = undefined;
    if (text === '') {
      return true;
    }
    try {
      this.symbol = encodeQr(text, { errorCorrection: this.currentErrorCorrection });
      return true;
    } catch (caught) {
      this.error = caught instanceof Error ? caught : new Error(String(caught));
      return false;
    }
  }

  /** Paints the light box, then each dark module as a whole-pixel square. */
  protected override paintSelf(context: CanvasRenderingContext2D): void {
    const { x, y } = this.getAbsolutePosition();
    const style = this.resolvedStyle;
    paintRoundedRect(context, x, y, this.width, this.height, style.radius ?? 0, this.lightColor);
    if (!this.symbol) {
      return;
    }

    const { size, modules } = this.symbol;
    const side = Math.min(this.width, this.height);
    const total = size + 2 * Math.max(0, this.quietZoneModules);
    const wholeCell = Math.floor(side / total);
    const cell = wholeCell >= 1 ? wholeCell : side / total;
    const symbolPixels = cell * size;
    const originX = x + Math.floor((this.width - symbolPixels) / 2);
    const originY = y + Math.floor((this.height - symbolPixels) / 2);

    context.fillStyle = this.darkColor;
    modules.forEach((row, rowIndex) => {
      let runStart = -1;
      for (let column = 0; column <= size; column += 1) {
        const dark = column < size && row[column] === true;
        if (dark && runStart < 0) {
          runStart = column;
        } else if (!dark && runStart >= 0) {
          context.fillRect(
            originX + runStart * cell,
            originY + rowIndex * cell,
            (column - runStart) * cell,
            cell,
          );
          runStart = -1;
        }
      }
    });
  }
}
