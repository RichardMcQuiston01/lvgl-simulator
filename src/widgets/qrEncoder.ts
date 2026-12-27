/** Error-correction levels, from least (7% recoverable) to most (30%) redundancy. */
export type QrErrorCorrection = 'L' | 'M' | 'Q' | 'H';

export interface QrEncodeOptions {
  /** Error-correction level (default `'M'`). */
  readonly errorCorrection?: QrErrorCorrection;
  /** Smallest symbol version to consider, 1 to 40 (default 1). */
  readonly minVersion?: number;
  /** Largest symbol version to consider, 1 to 40 (default 40). */
  readonly maxVersion?: number;
  /** Force a mask pattern 0 to 7; by default the lowest-penalty one is chosen. */
  readonly mask?: number;
}

/** An encoded QR Code symbol. */
export interface QrSymbol {
  /** Symbol version, 1 to 40. */
  readonly version: number;
  /** Modules per side: `version * 4 + 17`. */
  readonly size: number;
  readonly errorCorrection: QrErrorCorrection;
  /** Mask pattern 0 to 7 that was applied. */
  readonly mask: number;
  /** `modules[y][x]` is true for a dark module. */
  readonly modules: readonly (readonly boolean[])[];
}

const ECL_ORDER: readonly QrErrorCorrection[] = ['L', 'M', 'Q', 'H'];
/** The two format-information bits that stand for each level (L=01, M=00, Q=11, H=10). */
const ECL_FORMAT_BITS: Record<QrErrorCorrection, number> = { L: 1, M: 0, Q: 3, H: 2 };

// Index by version (index 0 unused); rows are L, M, Q, H.
const ECC_CODEWORDS_PER_BLOCK: readonly (readonly number[])[] = [
  [
    -1, 7, 10, 15, 20, 26, 18, 20, 24, 30, 18, 20, 24, 26, 30, 22, 24, 28, 30, 28, 28, 28, 28, 30,
    30, 26, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
  [
    -1, 10, 16, 26, 18, 24, 16, 18, 22, 22, 26, 30, 22, 22, 24, 24, 28, 28, 26, 26, 26, 26, 28, 28,
    28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28, 28,
  ],
  [
    -1, 13, 22, 18, 26, 18, 24, 18, 22, 20, 24, 28, 26, 24, 20, 30, 24, 28, 28, 26, 30, 28, 30, 30,
    30, 30, 28, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
  [
    -1, 17, 28, 22, 16, 22, 28, 26, 26, 24, 28, 24, 28, 22, 24, 24, 30, 28, 28, 26, 28, 30, 24, 30,
    30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30, 30,
  ],
];
const ERROR_CORRECTION_BLOCKS: readonly (readonly number[])[] = [
  [
    -1, 1, 1, 1, 1, 1, 2, 2, 2, 2, 4, 4, 4, 4, 4, 6, 6, 6, 6, 7, 8, 8, 9, 9, 10, 12, 12, 12, 13, 14,
    15, 16, 17, 18, 19, 19, 20, 21, 22, 24, 25,
  ],
  [
    -1, 1, 1, 1, 2, 2, 4, 4, 4, 5, 5, 5, 8, 9, 9, 10, 10, 11, 13, 14, 16, 17, 17, 18, 20, 21, 23,
    25, 26, 28, 29, 31, 33, 35, 37, 38, 40, 43, 45, 47, 49,
  ],
  [
    -1, 1, 1, 2, 2, 4, 4, 6, 6, 8, 8, 8, 10, 12, 16, 12, 17, 16, 18, 21, 20, 23, 23, 25, 27, 29, 34,
    34, 35, 38, 40, 43, 45, 48, 51, 53, 56, 59, 62, 65, 68,
  ],
  [
    -1, 1, 1, 2, 4, 4, 4, 5, 6, 8, 8, 11, 11, 16, 16, 18, 16, 19, 21, 25, 25, 25, 34, 30, 32, 35,
    37, 40, 42, 45, 48, 51, 54, 57, 60, 63, 66, 70, 74, 77, 81,
  ],
];

const ALPHANUMERIC_CHARSET = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ $%*+-./:';

type SegmentMode = 'numeric' | 'alphanumeric' | 'byte';
const MODE_INDICATOR: Record<SegmentMode, number> = { numeric: 0x1, alphanumeric: 0x2, byte: 0x4 };
const COUNT_BITS: Record<SegmentMode, readonly [number, number, number]> = {
  numeric: [10, 12, 14],
  alphanumeric: [9, 11, 13],
  byte: [8, 16, 16],
};

/** Collects bits, most significant first. */
class BitBuffer {
  readonly bits: number[] = [];

  append(value: number, length: number): void {
    for (let shift = length - 1; shift >= 0; shift -= 1) {
      this.bits.push((value >>> shift) & 1);
    }
  }
}

function bitOf(value: number, index: number): boolean {
  return ((value >>> index) & 1) !== 0;
}

/** Picks the most compact single mode that can hold `text`. */
function chooseMode(text: string): SegmentMode {
  if (/^[0-9]*$/.test(text)) {
    return 'numeric';
  }
  if ([...text].every((character) => ALPHANUMERIC_CHARSET.includes(character))) {
    return 'alphanumeric';
  }
  return 'byte';
}

function countBitsFor(mode: SegmentMode, version: number): number {
  const ranges = COUNT_BITS[mode];
  return version <= 9 ? ranges[0] : version <= 26 ? ranges[1] : ranges[2];
}

/** Data modules in a symbol of `version`, before splitting into codewords (function patterns excluded). */
function rawDataModules(version: number): number {
  let result = (16 * version + 128) * version + 64;
  if (version >= 2) {
    const alignmentCount = Math.floor(version / 7) + 2;
    result -= (25 * alignmentCount - 10) * alignmentCount - 55;
    if (version >= 7) {
      result -= 36;
    }
  }
  return result;
}

function dataCodewords(version: number, level: QrErrorCorrection): number {
  const index = ECL_ORDER.indexOf(level);
  return (
    Math.floor(rawDataModules(version) / 8) -
    (ECC_CODEWORDS_PER_BLOCK[index]?.[version] ?? 0) *
      (ERROR_CORRECTION_BLOCKS[index]?.[version] ?? 0)
  );
}

function gfMultiply(left: number, right: number): number {
  let product = 0;
  for (let shift = 7; shift >= 0; shift -= 1) {
    product = (product << 1) ^ ((product >>> 7) * 0x11d);
    product ^= ((right >>> shift) & 1) * left;
  }
  return product;
}

function reedSolomonDivisor(degree: number): number[] {
  const result: number[] = new Array<number>(degree).fill(0);
  result[degree - 1] = 1;
  let root = 1;
  for (let step = 0; step < degree; step += 1) {
    for (let index = 0; index < result.length; index += 1) {
      result[index] = gfMultiply(result[index] ?? 0, root);
      if (index + 1 < result.length) {
        result[index] = (result[index] ?? 0) ^ (result[index + 1] ?? 0);
      }
    }
    root = gfMultiply(root, 0x02);
  }
  return result;
}

function reedSolomonRemainder(data: readonly number[], divisor: readonly number[]): number[] {
  const result: number[] = new Array<number>(divisor.length).fill(0);
  for (const byte of data) {
    const factor = byte ^ (result.shift() ?? 0);
    result.push(0);
    divisor.forEach((coefficient, index) => {
      result[index] = (result[index] ?? 0) ^ gfMultiply(coefficient, factor);
    });
  }
  return result;
}

/** Splits `data` into blocks, adds error correction and interleaves them. */
function addErrorCorrectionAndInterleave(
  data: readonly number[],
  version: number,
  level: QrErrorCorrection,
): number[] {
  const index = ECL_ORDER.indexOf(level);
  const blockCount = ERROR_CORRECTION_BLOCKS[index]?.[version] ?? 1;
  const eccPerBlock = ECC_CODEWORDS_PER_BLOCK[index]?.[version] ?? 0;
  const rawCodewords = Math.floor(rawDataModules(version) / 8);
  const shortBlockCount = blockCount - (rawCodewords % blockCount);
  const shortBlockLength = Math.floor(rawCodewords / blockCount);

  const divisor = reedSolomonDivisor(eccPerBlock);
  const blocks: number[][] = [];
  let offset = 0;
  for (let blockIndex = 0; blockIndex < blockCount; blockIndex += 1) {
    const length = shortBlockLength - eccPerBlock + (blockIndex < shortBlockCount ? 0 : 1);
    const block = data.slice(offset, offset + length);
    offset += length;
    const ecc = reedSolomonRemainder(block, divisor);
    if (blockIndex < shortBlockCount) {
      block.push(0); // Placeholder so short and long blocks line up; skipped when interleaving.
    }
    blocks.push(block.concat(ecc));
  }

  const result: number[] = [];
  for (let position = 0; position < (blocks[0]?.length ?? 0); position += 1) {
    blocks.forEach((block, blockIndex) => {
      if (position !== shortBlockLength - eccPerBlock || blockIndex >= shortBlockCount) {
        result.push(block[position] ?? 0);
      }
    });
  }
  return result;
}

/** Builds and masks the module grid for one symbol. */
class SymbolBuilder {
  readonly size: number;
  readonly modules: boolean[][];
  private readonly isFunction: boolean[][];

  constructor(private readonly version: number) {
    this.size = version * 4 + 17;
    this.modules = Array.from({ length: this.size }, () =>
      new Array<boolean>(this.size).fill(false),
    );
    this.isFunction = Array.from({ length: this.size }, () =>
      new Array<boolean>(this.size).fill(false),
    );
    this.drawFunctionPatterns();
  }

  private setFunction(x: number, y: number, dark: boolean): void {
    (this.modules[y] as boolean[])[x] = dark;
    (this.isFunction[y] as boolean[])[x] = true;
  }

  private drawFunctionPatterns(): void {
    for (let index = 0; index < this.size; index += 1) {
      this.setFunction(6, index, index % 2 === 0);
      this.setFunction(index, 6, index % 2 === 0);
    }
    this.drawFinder(3, 3);
    this.drawFinder(this.size - 4, 3);
    this.drawFinder(3, this.size - 4);

    const positions = this.alignmentPositions();
    const last = positions.length - 1;
    positions.forEach((centerX, column) => {
      positions.forEach((centerY, row) => {
        const overlapsFinder =
          (column === 0 && row === 0) ||
          (column === 0 && row === last) ||
          (column === last && row === 0);
        if (!overlapsFinder) {
          this.drawAlignment(centerX, centerY);
        }
      });
    });
    this.drawFormatBits('L', 0); // Reserves the format area; redrawn with the real values later.
    this.drawVersion();
  }

  private alignmentPositions(): number[] {
    if (this.version === 1) {
      return [];
    }
    const count = Math.floor(this.version / 7) + 2;
    const step = this.version === 32 ? 26 : Math.ceil((this.version * 4 + 4) / (count * 2 - 2)) * 2;
    const result: number[] = [6];
    for (let position = this.size - 7; result.length < count; position -= step) {
      result.splice(1, 0, position);
    }
    return result;
  }

  private drawFinder(centerX: number, centerY: number): void {
    for (let deltaY = -4; deltaY <= 4; deltaY += 1) {
      for (let deltaX = -4; deltaX <= 4; deltaX += 1) {
        const distance = Math.max(Math.abs(deltaX), Math.abs(deltaY));
        const x = centerX + deltaX;
        const y = centerY + deltaY;
        if (x >= 0 && x < this.size && y >= 0 && y < this.size) {
          this.setFunction(x, y, distance !== 2 && distance !== 4);
        }
      }
    }
  }

  private drawAlignment(centerX: number, centerY: number): void {
    for (let deltaY = -2; deltaY <= 2; deltaY += 1) {
      for (let deltaX = -2; deltaX <= 2; deltaX += 1) {
        this.setFunction(
          centerX + deltaX,
          centerY + deltaY,
          Math.max(Math.abs(deltaX), Math.abs(deltaY)) !== 1,
        );
      }
    }
  }

  /** Draws the 15 format bits (level and mask) in both places they appear. */
  drawFormatBits(level: QrErrorCorrection, mask: number): void {
    const data = (ECL_FORMAT_BITS[level] << 3) | mask;
    let remainder = data;
    for (let step = 0; step < 10; step += 1) {
      remainder = (remainder << 1) ^ ((remainder >>> 9) * 0x537);
    }
    const bits = ((data << 10) | remainder) ^ 0x5412;

    for (let index = 0; index <= 5; index += 1) {
      this.setFunction(8, index, bitOf(bits, index));
    }
    this.setFunction(8, 7, bitOf(bits, 6));
    this.setFunction(8, 8, bitOf(bits, 7));
    this.setFunction(7, 8, bitOf(bits, 8));
    for (let index = 9; index < 15; index += 1) {
      this.setFunction(14 - index, 8, bitOf(bits, index));
    }
    for (let index = 0; index < 8; index += 1) {
      this.setFunction(this.size - 1 - index, 8, bitOf(bits, index));
    }
    for (let index = 8; index < 15; index += 1) {
      this.setFunction(8, this.size - 15 + index, bitOf(bits, index));
    }
    this.setFunction(8, this.size - 8, true); // The always-dark module.
  }

  private drawVersion(): void {
    if (this.version < 7) {
      return;
    }
    let remainder = this.version;
    for (let step = 0; step < 12; step += 1) {
      remainder = (remainder << 1) ^ ((remainder >>> 11) * 0x1f25);
    }
    const bits = (this.version << 12) | remainder;
    for (let index = 0; index < 18; index += 1) {
      const dark = bitOf(bits, index);
      const near = this.size - 11 + (index % 3);
      const far = Math.floor(index / 3);
      this.setFunction(near, far, dark);
      this.setFunction(far, near, dark);
    }
  }

  /** Places codeword bits in the zig-zag order, skipping function modules. */
  drawCodewords(codewords: readonly number[]): void {
    let bitIndex = 0;
    for (let right = this.size - 1; right >= 1; right -= 2) {
      if (right === 6) {
        right = 5;
      }
      for (let vertical = 0; vertical < this.size; vertical += 1) {
        for (let column = 0; column < 2; column += 1) {
          const x = right - column;
          const upward = ((right + 1) & 2) === 0;
          const y = upward ? this.size - 1 - vertical : vertical;
          if (!(this.isFunction[y] as boolean[])[x] && bitIndex < codewords.length * 8) {
            (this.modules[y] as boolean[])[x] = bitOf(
              codewords[bitIndex >>> 3] ?? 0,
              7 - (bitIndex & 7),
            );
            bitIndex += 1;
          }
        }
      }
    }
  }

  /** Inverts data modules where the mask condition holds. Applying it twice undoes it. */
  applyMask(mask: number): void {
    for (let y = 0; y < this.size; y += 1) {
      for (let x = 0; x < this.size; x += 1) {
        let invert: boolean;
        switch (mask) {
          case 0:
            invert = (x + y) % 2 === 0;
            break;
          case 1:
            invert = y % 2 === 0;
            break;
          case 2:
            invert = x % 3 === 0;
            break;
          case 3:
            invert = (x + y) % 3 === 0;
            break;
          case 4:
            invert = (Math.floor(x / 3) + Math.floor(y / 2)) % 2 === 0;
            break;
          case 5:
            invert = ((x * y) % 2) + ((x * y) % 3) === 0;
            break;
          case 6:
            invert = (((x * y) % 2) + ((x * y) % 3)) % 2 === 0;
            break;
          default:
            invert = (((x + y) % 2) + ((x * y) % 3)) % 2 === 0;
            break;
        }
        if (invert && !(this.isFunction[y] as boolean[])[x]) {
          (this.modules[y] as boolean[])[x] = !(this.modules[y] as boolean[])[x];
        }
      }
    }
  }

  /** The standard four-rule penalty score; lower is easier to scan. */
  penalty(): number {
    const size = this.size;
    let score = 0;

    const scanLine = (cells: readonly boolean[]): number => {
      let lineScore = 0;
      let runLength = 1;
      for (let index = 1; index <= cells.length; index += 1) {
        if (index < cells.length && cells[index] === cells[index - 1]) {
          runLength += 1;
        } else {
          if (runLength >= 5) {
            lineScore += 3 + (runLength - 5);
          }
          runLength = 1;
        }
      }
      // Finder-like 1:1:3:1:1 pattern with four light modules on either side.
      const pattern = [true, false, true, true, true, false, true];
      for (let start = 0; start + 7 <= cells.length; start += 1) {
        if (!pattern.every((dark, offset) => cells[start + offset] === dark)) {
          continue;
        }
        const lightBefore =
          start >= 4 && [1, 2, 3, 4].every((offset) => cells[start - offset] === false);
        const lightAfter =
          start + 11 <= cells.length &&
          [7, 8, 9, 10].every((offset) => cells[start + offset] === false);
        // A pattern at the symbol edge counts as having light modules beyond it.
        const edgeBefore =
          start < 4 && [...Array(start).keys()].every((offset) => cells[offset] === false);
        const edgeAfter =
          start + 7 + 4 > cells.length &&
          [...Array(cells.length - start - 7).keys()].every(
            (offset) => cells[start + 7 + offset] === false,
          );
        if (lightBefore || edgeBefore) {
          lineScore += 40;
        }
        if (lightAfter || edgeAfter) {
          lineScore += 40;
        }
      }
      return lineScore;
    };

    for (let y = 0; y < size; y += 1) {
      score += scanLine(this.modules[y] as boolean[]);
    }
    for (let x = 0; x < size; x += 1) {
      score += scanLine(this.modules.map((row) => row[x] as boolean));
    }

    let darkCount = 0;
    for (let y = 0; y < size; y += 1) {
      for (let x = 0; x < size; x += 1) {
        const color = (this.modules[y] as boolean[])[x];
        darkCount += color ? 1 : 0;
        if (
          x + 1 < size &&
          y + 1 < size &&
          color === (this.modules[y] as boolean[])[x + 1] &&
          color === (this.modules[y + 1] as boolean[])[x] &&
          color === (this.modules[y + 1] as boolean[])[x + 1]
        ) {
          score += 3;
        }
      }
    }
    const total = size * size;
    const steps = Math.ceil(Math.abs(darkCount * 20 - total * 10) / total) - 1;
    return score + Math.max(0, steps) * 10;
  }
}

/**
 * Encodes `text` as a QR Code symbol: the smallest version in range that
 * fits, using numeric, alphanumeric or byte (UTF-8) mode, Reed-Solomon error
 * correction and the best mask. Throws a descriptive error if the text is too
 * long for the allowed versions or an option is out of range.
 */
export function encodeQr(text: string, options: QrEncodeOptions = {}): QrSymbol {
  const level = options.errorCorrection ?? 'M';
  const minVersion = options.minVersion ?? 1;
  const maxVersion = options.maxVersion ?? 40;
  if (!ECL_ORDER.includes(level)) {
    throw new Error(`Unknown QR error-correction level "${String(level)}"; use L, M, Q or H.`);
  }
  if (
    !Number.isInteger(minVersion) ||
    !Number.isInteger(maxVersion) ||
    minVersion < 1 ||
    maxVersion > 40 ||
    minVersion > maxVersion
  ) {
    throw new Error(
      `QR versions must be integers with 1 <= minVersion <= maxVersion <= 40; got ${minVersion} to ${maxVersion}.`,
    );
  }
  if (
    options.mask !== undefined &&
    (!Number.isInteger(options.mask) || options.mask < 0 || options.mask > 7)
  ) {
    throw new Error(`QR mask must be an integer from 0 to 7; got ${options.mask}.`);
  }

  const mode = chooseMode(text);
  const bytes = mode === 'byte' ? [...new TextEncoder().encode(text)] : [];
  const characterCount = mode === 'byte' ? bytes.length : text.length;

  const dataBitsFor = (version: number): number => {
    const payload =
      mode === 'numeric'
        ? Math.floor(characterCount / 3) * 10 + [0, 4, 7][characterCount % 3]!
        : mode === 'alphanumeric'
          ? Math.floor(characterCount / 2) * 11 + (characterCount % 2) * 6
          : characterCount * 8;
    return 4 + countBitsFor(mode, version) + payload;
  };

  let version = minVersion;
  while (version <= maxVersion && dataBitsFor(version) > dataCodewords(version, level) * 8) {
    version += 1;
  }
  if (version > maxVersion) {
    throw new Error(
      `The text (${characterCount} ${mode === 'byte' ? 'bytes' : 'characters'}, ${mode} mode) does not fit in a QR Code of version ${minVersion} to ${maxVersion} at error-correction level ${level}. Shorten it, lower the level, or raise maxVersion (up to 40).`,
    );
  }

  const buffer = new BitBuffer();
  buffer.append(MODE_INDICATOR[mode], 4);
  buffer.append(characterCount, countBitsFor(mode, version));
  if (mode === 'numeric') {
    for (let index = 0; index < text.length; index += 3) {
      const group = text.slice(index, index + 3);
      buffer.append(Number(group), group.length * 3 + 1);
    }
  } else if (mode === 'alphanumeric') {
    for (let index = 0; index < text.length; index += 2) {
      const first = ALPHANUMERIC_CHARSET.indexOf(text[index] as string);
      if (index + 1 < text.length) {
        buffer.append(first * 45 + ALPHANUMERIC_CHARSET.indexOf(text[index + 1] as string), 11);
      } else {
        buffer.append(first, 6);
      }
    }
  } else {
    bytes.forEach((byte) => buffer.append(byte, 8));
  }

  const capacityBits = dataCodewords(version, level) * 8;
  buffer.append(0, Math.min(4, capacityBits - buffer.bits.length));
  buffer.append(0, (8 - (buffer.bits.length % 8)) % 8);
  for (let pad = 0xec; buffer.bits.length < capacityBits; pad ^= 0xec ^ 0x11) {
    buffer.append(pad, 8);
  }
  const data: number[] = [];
  for (let index = 0; index < buffer.bits.length; index += 8) {
    data.push(buffer.bits.slice(index, index + 8).reduce((byte, bit) => (byte << 1) | bit, 0));
  }

  const codewords = addErrorCorrectionAndInterleave(data, version, level);
  const builder = new SymbolBuilder(version);
  builder.drawCodewords(codewords);

  let mask = options.mask ?? 0;
  if (options.mask === undefined) {
    let bestPenalty = Infinity;
    for (let candidate = 0; candidate < 8; candidate += 1) {
      builder.applyMask(candidate);
      builder.drawFormatBits(level, candidate);
      const candidatePenalty = builder.penalty();
      if (candidatePenalty < bestPenalty) {
        bestPenalty = candidatePenalty;
        mask = candidate;
      }
      builder.applyMask(candidate);
    }
  }
  builder.applyMask(mask);
  builder.drawFormatBits(level, mask);

  return { version, size: builder.size, errorCorrection: level, mask, modules: builder.modules };
}
