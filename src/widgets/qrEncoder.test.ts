import { describe, expect, it } from 'vitest';
import { encodeQr } from './qrEncoder.js';

/** Expands rows of hex (4 modules per digit) to the first `size` modules of each row. */
function fromHex(rows: readonly string[], size: number): string[] {
  return rows.map((row) =>
    [...row]
      .map((digit) => parseInt(digit, 16).toString(2).padStart(4, '0'))
      .join('')
      .slice(0, size),
  );
}

function toRows(modules: readonly (readonly boolean[])[]): string[] {
  return modules.map((row) => row.map((dark) => (dark ? '1' : '0')).join(''));
}

// Golden matrices produced by the reference `qrcode` Python library with the same text, level and mask.
const HELLO_WORLD_V1_Q_MASK6 = [
  'fe13f8',
  '82ca08',
  'ba5ae8',
  'bafae8',
  'bad2e8',
  '824a08',
  'feabf8',
  '00d800',
  '5eced0',
  'bd0f70',
  '2b1300',
  'b458c0',
  'dfeef8',
  '008940',
  'fe6678',
  '82a4b8',
  'bad238',
  'bab8a0',
  'ba4218',
  '82e730',
  'fe5010',
];
const SEVEN_TEXT = 'lvgl-simulator qr code, version seven test string 0123456789';
const SEVEN_V7_M_MASK3 = [
  'fedb417a8bf8',
  '82f0483e9208',
  'ba3eda5452e8',
  'ba8faad21ae8',
  'ba4c9fa1bae8',
  '8278788f0208',
  'feaaaaaaabf8',
  '00b678ccc800',
  'b7306fbcf258',
  '6575a5ca8c38',
  'd6a1fd0125d8',
  '4477d34ee0d0',
  'dbfcf08904d8',
  '84296f2b46a8',
  'ef6b31b14728',
  '7404fa03be48',
  '07a240e5a850',
  'a5170fdcd380',
  'e70b5ed5d960',
  '8d07eccc8ad8',
  '0fbaefeaffd0',
  '88e638eec8e8',
  'cae9dab75ae8',
  '18a1588648d8',
  '2fc1bf805f98',
  '85089363d740',
  '579456e90460',
  '495b1083c460',
  '7ba5e961e2f0',
  'e0b8bdd97a80',
  'ab2e92f63560',
  'e01d12c409d8',
  '9fe34cf463d0',
  '5d50657e4b40',
  '0b13403bd370',
  '79ba16425ef8',
  '9b758fc66fb8',
  '00bd38a9e880',
  'fe87aa932ae0',
  '82df68da48f8',
  'ba726fe14ff0',
  'ba8e3b41e4c8',
  'badf30b7b4e0',
  '827354a25a88',
  'fe9ba6733960',
];

describe('encodeQr', () => {
  it('matches the reference matrix for an alphanumeric version 1 symbol', () => {
    const symbol = encodeQr('HELLO WORLD', { errorCorrection: 'Q', mask: 6 });
    expect(symbol.version).toBe(1);
    expect(symbol.size).toBe(21);
    expect(toRows(symbol.modules)).toEqual(fromHex(HELLO_WORLD_V1_Q_MASK6, 21));
  });

  it('matches the reference matrix for a byte-mode version 7 symbol (with version information)', () => {
    const symbol = encodeQr(SEVEN_TEXT, {
      errorCorrection: 'M',
      minVersion: 7,
      maxVersion: 7,
      mask: 3,
    });
    expect(symbol.version).toBe(7);
    expect(symbol.size).toBe(45);
    expect(toRows(symbol.modules)).toEqual(fromHex(SEVEN_V7_M_MASK3, 45));
  });

  it('draws the finder patterns, timing lines and the always-dark module', () => {
    const { modules, size } = encodeQr('A');
    for (const [left, top] of [
      [0, 0],
      [size - 7, 0],
      [0, size - 7],
    ] as const) {
      expect(modules[top]?.slice(left, left + 7)).toEqual([
        true,
        true,
        true,
        true,
        true,
        true,
        true,
      ]);
      expect(modules[top + 3]?.slice(left, left + 7)).toEqual([
        true,
        false,
        true,
        true,
        true,
        false,
        true,
      ]);
    }
    expect(modules[6]?.[8]).toBe(true);
    expect(modules[6]?.[9]).toBe(false);
    expect(modules[size - 8]?.[8]).toBe(true);
  });

  it('picks the smallest version that fits, per mode and level', () => {
    expect(encodeQr('1'.repeat(41), { errorCorrection: 'L' }).version).toBe(1);
    expect(encodeQr('1'.repeat(42), { errorCorrection: 'L' }).version).toBe(2);
    expect(encodeQr('A'.repeat(25), { errorCorrection: 'L' }).version).toBe(1);
    expect(encodeQr('A'.repeat(26), { errorCorrection: 'L' }).version).toBe(2);
    expect(encodeQr('a'.repeat(17), { errorCorrection: 'L' }).version).toBe(1);
    expect(encodeQr('a'.repeat(18), { errorCorrection: 'L' }).version).toBe(2);
    expect(encodeQr('a'.repeat(17), { errorCorrection: 'H' }).version).toBe(3);
  });

  it('counts UTF-8 bytes, not characters', () => {
    // Nine 2-byte characters are 18 bytes, one more than version 1-L holds.
    expect(encodeQr('é'.repeat(9), { errorCorrection: 'L' }).version).toBe(2);
    expect(encodeQr('é'.repeat(8), { errorCorrection: 'L' }).version).toBe(1);
  });

  it('honours the version range', () => {
    expect(encodeQr('hi', { minVersion: 5 }).version).toBe(5);
  });

  it('chooses a valid mask and is deterministic', () => {
    const first = encodeQr('https://example.com/lvgl');
    const second = encodeQr('https://example.com/lvgl');
    expect(first.mask).toBeGreaterThanOrEqual(0);
    expect(first.mask).toBeLessThanOrEqual(7);
    expect(toRows(first.modules)).toEqual(toRows(second.modules));
  });

  it('encodes the empty string as a valid version 1 symbol', () => {
    expect(encodeQr('').version).toBe(1);
  });

  it('fits the largest symbol and rejects text that is too long, with a descriptive error', () => {
    expect(encodeQr('1'.repeat(7089), { errorCorrection: 'L' }).version).toBe(40);
    expect(() => encodeQr('1'.repeat(7090), { errorCorrection: 'L' })).toThrow(
      /7090 characters, numeric mode.*version 1 to 40.*level L/,
    );
    expect(() => encodeQr('a'.repeat(20), { maxVersion: 1 })).toThrow(/20 bytes, byte mode/);
  });

  it('rejects bad options with descriptive errors', () => {
    expect(() => encodeQr('x', { errorCorrection: 'Z' as 'L' })).toThrow(
      /Unknown QR error-correction level "Z"/,
    );
    expect(() => encodeQr('x', { minVersion: 0 })).toThrow(/1 <= minVersion <= maxVersion <= 40/);
    expect(() => encodeQr('x', { minVersion: 5, maxVersion: 4 })).toThrow(/5 to 4/);
    expect(() => encodeQr('x', { mask: 8 })).toThrow(/mask must be an integer from 0 to 7; got 8/);
  });
});
