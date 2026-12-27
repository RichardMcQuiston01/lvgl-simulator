import { describe, expect, it } from 'vitest';
import { ean13CheckDigit, encodeBarcode } from './barcodeEncoder.js';

function bits(text: string, format?: 'code128' | 'code39' | 'ean13'): string {
  return encodeBarcode(text, format)
    .modules.map((dark) => (dark ? '1' : '0'))
    .join('');
}

// Golden bit strings produced by the reference python-barcode library.
describe('encodeBarcode: Code 128', () => {
  it('encodes text in subset B', () => {
    expect(bits('Hello')).toBe(
      '110100100001100010100010110010000110010100001100101000010001111010110010100001100011101011',
    );
  });

  it('encodes an all-digit string in subset C', () => {
    expect(bits('12345678')).toBe(
      '1101001110010110011100100010110001110001011011000010100100011101101100011101011',
    );
  });

  it('switches to subset C for a digit run and chooses the shortest encoding', () => {
    expect(bits('A1234')).toBe(
      '1101001000010100011000101110111101011001110010001011000101111010001100011101011',
    );
  });

  it('is 11 modules per symbol plus a 13-module stop', () => {
    // Start + 5 characters + checksum = 7 symbols, then the stop.
    expect(encodeBarcode('Hello').modules).toHaveLength(7 * 11 + 13);
  });

  it('starts with a start code and ends with the stop pattern', () => {
    const modules = bits('x');
    expect(modules.startsWith('11010010000')).toBe(true);
    expect(modules.endsWith('1100011101011')).toBe(true);
  });

  it('rejects empty text and unsupported characters with descriptive errors', () => {
    expect(() => encodeBarcode('')).toThrow(/at least one character/);
    expect(() => encodeBarcode('caf\u00e9')).toThrow(/"é" \(U\+00E9\) is not supported/);
    expect(() => encodeBarcode('a\tb')).toThrow(/U\+0009/);
  });
});

describe('encodeBarcode: Code 39', () => {
  it('encodes with start/stop stars and narrow gaps', () => {
    expect(bits('ABC-123', 'code39')).toBe(
      '10001011101110101110101000101110101110100010111011101110100010101000101011101110111010001010111010111000101011101110111000101010100010111011101',
    );
  });

  it('upper-cases lowercase letters', () => {
    const symbol = encodeBarcode('abc', 'code39');
    expect(symbol.text).toBe('ABC');
    expect(symbol.modules).toEqual(encodeBarcode('ABC', 'code39').modules);
  });

  it('rejects unsupported characters', () => {
    expect(() => encodeBarcode('A_B', 'code39')).toThrow(/"_" is not supported/);
    expect(() => encodeBarcode('', 'code39')).toThrow(/at least one character/);
  });
});

describe('encodeBarcode: EAN-13', () => {
  it('encodes 13 digits', () => {
    const symbol = encodeBarcode('5901234123457', 'ean13');
    expect(symbol.text).toBe('5901234123457');
    expect(bits('5901234123457', 'ean13')).toBe(
      '10100010110100111011001100100110111101001110101010110011011011001000010101110010011101000100101',
    );
  });

  it('adds the check digit to 12 digits', () => {
    expect(encodeBarcode('590123412345', 'ean13').text).toBe('5901234123457');
    expect(ean13CheckDigit('590123412345')).toBe(7);
  });

  it('is 95 modules wide', () => {
    expect(encodeBarcode('590123412345', 'ean13').modules).toHaveLength(95);
  });

  it('rejects a wrong check digit, wrong length and non-digits', () => {
    expect(() => encodeBarcode('5901234123458', 'ean13')).toThrow(
      /check digit is wrong.*should end in 7/,
    );
    expect(() => encodeBarcode('12345', 'ean13')).toThrow(/12 or 13 digits; got 5 characters/);
    expect(() => encodeBarcode('59012341234a', 'ean13')).toThrow(/including non-digits/);
  });
});

describe('encodeBarcode: format', () => {
  it('rejects an unknown format', () => {
    expect(() => encodeBarcode('1', 'upc' as 'ean13')).toThrow(/Unknown barcode format "upc"/);
  });
});
