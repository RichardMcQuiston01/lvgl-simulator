/** Barcode symbologies the encoder supports. */
export type BarcodeFormat = 'code128' | 'code39' | 'ean13';

/** An encoded barcode: one entry per module, true for a bar. */
export interface BarcodeSymbol {
  readonly format: BarcodeFormat;
  /** The text as encoded. For EAN-13 this includes the check digit. */
  readonly text: string;
  /** `modules[i]` is true for a dark (bar) module; there is no quiet zone. */
  readonly modules: readonly boolean[];
}

/** Code 128 symbol patterns as alternating bar/space widths, indexed by symbol value 0-105. */
const CODE128_WIDTHS: readonly string[] = [
  '212222',
  '222122',
  '222221',
  '121223',
  '121322',
  '131222',
  '122213',
  '122312',
  '132212',
  '221213',
  '221312',
  '231212',
  '112232',
  '122132',
  '122231',
  '113222',
  '123122',
  '123221',
  '223211',
  '221132',
  '221231',
  '213212',
  '223112',
  '312131',
  '311222',
  '321122',
  '321221',
  '312212',
  '322112',
  '322211',
  '212123',
  '212321',
  '232121',
  '111323',
  '131123',
  '131321',
  '112313',
  '132113',
  '132311',
  '211313',
  '231113',
  '231311',
  '112133',
  '112331',
  '132131',
  '113123',
  '113321',
  '133121',
  '313121',
  '211331',
  '231131',
  '213113',
  '213311',
  '213131',
  '311123',
  '311321',
  '331121',
  '312113',
  '312311',
  '332111',
  '314111',
  '221411',
  '431111',
  '111224',
  '111422',
  '121124',
  '121421',
  '141122',
  '141221',
  '112214',
  '112412',
  '122114',
  '122411',
  '142112',
  '142211',
  '241211',
  '221114',
  '413111',
  '241112',
  '134111',
  '111242',
  '121142',
  '121241',
  '114212',
  '124112',
  '124211',
  '411212',
  '421112',
  '421211',
  '212141',
  '214121',
  '412121',
  '111143',
  '111341',
  '131141',
  '114113',
  '114311',
  '411113',
  '411311',
  '113141',
  '114131',
  '311141',
  '411131',
  '211412',
  '211214',
  '211232',
];
/** The stop pattern, which has a trailing bar (13 modules). */
const CODE128_STOP_WIDTHS = '2331112';
const CODE128_START_B = 104;
const CODE128_START_C = 105;
const CODE128_SWITCH_TO_C = 99;
const CODE128_SWITCH_TO_B = 100;

/** Code 39 characters, in the order of `CODE39_PATTERNS`. */
const CODE39_CHARACTERS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ-. $/+%';
/** Code 39 patterns (narrow = 1 module, wide = 3), 15 modules each, bar first. */
const CODE39_PATTERNS: readonly string[] = [
  '101000111011101',
  '111010001010111',
  '101110001010111',
  '111011100010101',
  '101000111010111',
  '111010001110101',
  '101110001110101',
  '101000101110111',
  '111010001011101',
  '101110001011101',
  '111010100010111',
  '101110100010111',
  '111011101000101',
  '101011100010111',
  '111010111000101',
  '101110111000101',
  '101010001110111',
  '111010100011101',
  '101110100011101',
  '101011100011101',
  '111010101000111',
  '101110101000111',
  '111011101010001',
  '101011101000111',
  '111010111010001',
  '101110111010001',
  '101010111000111',
  '111010101110001',
  '101110101110001',
  '101011101110001',
  '111000101010111',
  '100011101010111',
  '111000111010101',
  '100010111010111',
  '111000101110101',
  '100011101110101',
  '100010101110111',
  '111000101011101',
  '100011101011101',
  '100010001000101',
  '100010001010001',
  '100010100010001',
  '101000100010001',
];
/** The `*` start/stop pattern. */
const CODE39_EDGE = '100010111011101';

const EAN_LEFT_L: readonly string[] = [
  '0001101',
  '0011001',
  '0010011',
  '0111101',
  '0100011',
  '0110001',
  '0101111',
  '0111011',
  '0110111',
  '0001011',
];
const EAN_RIGHT: readonly string[] = EAN_LEFT_L.map((pattern) =>
  [...pattern].map((bit) => (bit === '0' ? '1' : '0')).join(''),
);
const EAN_LEFT_G: readonly string[] = EAN_RIGHT.map((pattern) => [...pattern].reverse().join(''));
/** Which left-hand digits use the L set (`L`) or G set (`G`), by the first digit. */
const EAN_PARITY: readonly string[] = [
  'LLLLLL',
  'LLGLGG',
  'LLGGLG',
  'LLGGGL',
  'LGLLGG',
  'LGGLLG',
  'LGGGLL',
  'LGLGLG',
  'LGLGGL',
  'LGGLGL',
];

/** Turns a bit string ("1" = bar) into modules. */
function fromBits(bits: string): boolean[] {
  return [...bits].map((bit) => bit === '1');
}

/** Turns alternating bar/space widths (bar first) into modules. */
function fromWidths(widths: string): boolean[] {
  const modules: boolean[] = [];
  [...widths].forEach((digit, index) => {
    for (let count = 0; count < Number(digit); count += 1) {
      modules.push(index % 2 === 0);
    }
  });
  return modules;
}

/** Encodes printable ASCII (space to `~`) as Code 128, switching between subsets B and C for the fewest symbols. */
function encodeCode128(text: string): BarcodeSymbol {
  if (text === '') {
    throw new Error('A Code 128 barcode needs at least one character.');
  }
  for (const character of text) {
    const code = character.codePointAt(0) ?? 0;
    if (code < 32 || code > 126) {
      throw new Error(
        `Code 128 here supports printable ASCII (space to ~); "${character}" (U+${code.toString(16).toUpperCase().padStart(4, '0')}) is not supported.`,
      );
    }
  }

  // Dynamic programming over (position, subset): fewest symbols, counting subset switches.
  const length = text.length;
  const INFINITY = Number.POSITIVE_INFINITY;
  type Subset = 'B' | 'C';
  const cost: Record<Subset, number[]> = {
    B: new Array<number>(length + 1).fill(INFINITY),
    C: new Array<number>(length + 1).fill(INFINITY),
  };
  const previous: Record<Subset, (Subset | 'start' | undefined)[]> = {
    B: new Array<Subset | 'start' | undefined>(length + 1).fill(undefined),
    C: new Array<Subset | 'start' | undefined>(length + 1).fill(undefined),
  };
  const stepBack: Record<Subset, number[]> = {
    B: new Array<number>(length + 1).fill(0),
    C: new Array<number>(length + 1).fill(0),
  };
  const isDigitPair = (index: number): boolean => /^[0-9]{2}$/.test(text.slice(index, index + 2));

  // cost[s][i]: best cost having encoded the first i characters, last symbol in subset s (start symbol counts 1).
  const relax = (
    subset: Subset,
    position: number,
    value: number,
    from: Subset | 'start',
    back: number,
  ): void => {
    if (value < cost[subset][position]!) {
      cost[subset][position] = value;
      previous[subset][position] = from;
      stepBack[subset][position] = back;
    }
  };
  // Start symbols: B consumes one character, C consumes a pair.
  relax('B', 1, 2, 'start', 1);
  if (isDigitPair(0)) {
    relax('C', 2, 2, 'start', 2);
  }
  for (let position = 1; position < length; position += 1) {
    for (const subset of ['B', 'C'] as const) {
      const here = cost[subset][position]!;
      if (here === INFINITY) {
        continue;
      }
      // Stay in the subset.
      if (subset === 'B') {
        relax('B', position + 1, here + 1, 'B', 1);
      } else if (isDigitPair(position)) {
        relax('C', position + 2, here + 1, 'C', 2);
      }
      // Switch subset (one switch symbol), then encode.
      if (subset === 'B' && isDigitPair(position)) {
        relax('C', position + 2, here + 2, 'B', 2);
      }
      if (subset === 'C') {
        relax('B', position + 1, here + 2, 'C', 1);
      }
    }
  }

  let subset: Subset = cost.B[length]! <= cost.C[length]! ? 'B' : 'C';
  if (cost[subset][length] === INFINITY) {
    throw new Error(`Could not encode "${text}" as Code 128.`);
  }
  // Walk back to recover the symbol values.
  const values: number[] = [];
  let position = length;
  while (position > 0) {
    const back = stepBack[subset][position]!;
    const from = previous[subset][position]!;
    const start = position - back;
    values.unshift(
      subset === 'B' ? (text.codePointAt(start) ?? 32) - 32 : Number(text.slice(start, start + 2)),
    );
    if (from === 'start') {
      values.unshift(subset === 'B' ? CODE128_START_B : CODE128_START_C);
    } else if (from !== subset) {
      values.unshift(subset === 'C' ? CODE128_SWITCH_TO_C : CODE128_SWITCH_TO_B);
    }
    position = start;
    if (from !== 'start') {
      subset = from;
    }
  }

  const checksum = values.reduce((sum, value, index) => sum + value * Math.max(1, index), 0) % 103;
  const modules: boolean[] = [];
  [...values, checksum].forEach((value) =>
    modules.push(...fromWidths(CODE128_WIDTHS[value] ?? '')),
  );
  modules.push(...fromWidths(CODE128_STOP_WIDTHS));
  return { format: 'code128', text, modules };
}

/** Encodes `0-9 A-Z - . space $ / + %` as Code 39 (no check digit). Lowercase letters are upper-cased. */
function encodeCode39(text: string): BarcodeSymbol {
  const upper = text.toUpperCase();
  if (upper === '') {
    throw new Error('A Code 39 barcode needs at least one character.');
  }
  const patterns: string[] = [CODE39_EDGE];
  for (const character of upper) {
    const index = CODE39_CHARACTERS.indexOf(character);
    if (index < 0) {
      throw new Error(
        `Code 39 supports 0-9, A-Z and - . space $ / + %; "${character}" is not supported.`,
      );
    }
    patterns.push(CODE39_PATTERNS[index] ?? '');
  }
  patterns.push(CODE39_EDGE);
  // One narrow space separates characters.
  return { format: 'code39', text: upper, modules: fromBits(patterns.join('0')) };
}

/** The EAN-13 check digit for the first twelve digits. */
export function ean13CheckDigit(twelveDigits: string): number {
  const sum = [...twelveDigits].reduce(
    (total, digit, index) => total + Number(digit) * (index % 2 === 0 ? 1 : 3),
    0,
  );
  return (10 - (sum % 10)) % 10;
}

/** Encodes 12 digits (check digit added) or 13 digits (check digit verified) as EAN-13. */
function encodeEan13(text: string): BarcodeSymbol {
  if (!/^[0-9]{12,13}$/.test(text)) {
    throw new Error(
      `EAN-13 needs 12 or 13 digits; got ${text.length} characters${/^[0-9]*$/.test(text) ? '' : ' including non-digits'}.`,
    );
  }
  const expected = ean13CheckDigit(text.slice(0, 12));
  if (text.length === 13 && Number(text[12]) !== expected) {
    throw new Error(
      `EAN-13 check digit is wrong: "${text}" ends in ${text[12]} but should end in ${expected}.`,
    );
  }
  const digits = `${text.slice(0, 12)}${expected}`;
  const parity = EAN_PARITY[Number(digits[0])] ?? '';
  let bits = '101';
  for (let index = 1; index <= 6; index += 1) {
    const digit = Number(digits[index]);
    bits += parity[index - 1] === 'L' ? EAN_LEFT_L[digit] : EAN_LEFT_G[digit];
  }
  bits += '01010';
  for (let index = 7; index <= 12; index += 1) {
    bits += EAN_RIGHT[Number(digits[index])];
  }
  bits += '101';
  return { format: 'ean13', text: digits, modules: fromBits(bits) };
}

/**
 * Encodes `text` as a 1-D barcode. Throws a descriptive error for text the
 * chosen symbology cannot represent: Code 128 (default) takes printable
 * ASCII, Code 39 takes `0-9 A-Z - . space $ / + %`, EAN-13 takes 12 or 13
 * digits.
 */
export function encodeBarcode(text: string, format: BarcodeFormat = 'code128'): BarcodeSymbol {
  switch (format) {
    case 'code128':
      return encodeCode128(text);
    case 'code39':
      return encodeCode39(text);
    case 'ean13':
      return encodeEan13(text);
    default:
      throw new Error(`Unknown barcode format "${String(format)}"; use code128, code39 or ean13.`);
  }
}
