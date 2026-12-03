import { describe, expect, it } from 'vitest';
import { isValidNumber, parseNumber } from '../../src/lib/math/parse.js';

describe('parseNumber valid cases', () => {
  it('parses integers, signed and unsigned', () => {
    const cases: Array<[string, string]> = [
      ['3', '3'],
      ['-2', '-2'],
      ['+5', '5'],
      ['0', '0'],
    ];
    for (const [input, expected] of cases) {
      const out = parseNumber(input);
      expect(out.ok).toBe(true);
      if (out.ok) expect(out.value.toString()).toBe(expected);
    }
  });

  it('parses decimals including a leading-dot form', () => {
    const cases: Array<[string, string]> = [
      ['0.75', '3/4'],
      ['-2.5', '-5/2'],
      ['.5', '1/2'],
      ['-.5', '-1/2'],
      ['+.5', '1/2'],
      ['0.125', '1/8'],
      ['3.', '3'],
    ];
    for (const [input, expected] of cases) {
      const out = parseNumber(input);
      expect(out.ok).toBe(true);
      if (out.ok) expect(out.value.toString()).toBe(expected);
    }
  });

  it('parses simple fractions and reduces them', () => {
    const cases: Array<[string, string]> = [
      ['1/2', '1/2'],
      ['-3/4', '-3/4'],
      ['10/4', '5/2'],
      ['6/3', '2'],
      ['0/5', '0'],
    ];
    for (const [input, expected] of cases) {
      const out = parseNumber(input);
      expect(out.ok).toBe(true);
      if (out.ok) expect(out.value.toString()).toBe(expected);
    }
  });

  it('parses mixed numbers', () => {
    const cases: Array<[string, string]> = [
      ['1 1/2', '3/2'],
      ['-1 1/2', '-3/2'],
      ['2 3/4', '11/4'],
      ['0 1/2', '1/2'],
      ['-0 1/2', '-1/2'],
      ['+1 1/2', '3/2'],
    ];
    for (const [input, expected] of cases) {
      const out = parseNumber(input);
      expect(out.ok).toBe(true);
      if (out.ok) expect(out.value.toString()).toBe(expected);
    }
  });

  it('ignores surrounding and internal whitespace', () => {
    expect(parseNumber('  3  ').ok).toBe(true);
    const spaced = parseNumber('  1 / 2  ');
    expect(spaced.ok).toBe(true);
    if (spaced.ok) expect(spaced.value.toString()).toBe('1/2');
    const mixed = parseNumber('  1   1/2  ');
    expect(mixed.ok).toBe(true);
    if (mixed.ok) expect(mixed.value.toString()).toBe('3/2');
  });

  it('accepts the boundary value 1e12 and 12 decimal places', () => {
    const big = parseNumber('1000000000000');
    expect(big.ok).toBe(true);
    const negBig = parseNumber('-1000000000000');
    expect(negBig.ok).toBe(true);
    const precise = parseNumber('0.123456789012');
    expect(precise.ok).toBe(true);
    // 2000000000000/2 reduces to exactly 1e12, so it is accepted.
    const exact = parseNumber('2000000000000/2');
    expect(exact.ok).toBe(true);
    if (exact.ok) expect(exact.value.toString()).toBe('1000000000000');
  });
});

describe('parseNumber invalid cases', () => {
  it('rejects empty input with code empty', () => {
    for (const input of ['', '   ', '\t\n']) {
      const out = parseNumber(input);
      expect(out).toEqual({
        ok: false,
        error: { code: 'empty', key: 'parse.empty', message: 'Enter a value.' },
      });
    }
  });

  it('rejects non-numeric text with code invalid', () => {
    for (const input of ['abc', 'hello', '1e3', '1,000', '--1', '1..2', '.', '/', '1/', '/2', '1/2/3', '1 2 3', '1.5 1/2', 'x/2']) {
      const out = parseNumber(input);
      expect(out.ok).toBe(false);
      if (!out.ok) {
        expect(out.error.code).toBe('invalid');
        expect(out.error.message).toBe('Enter a valid numerical value.');
      }
    }
  });

  it('rejects a zero denominator with code zero-denominator', () => {
    for (const input of ['1/0', '-3/0', '1 1/0', '0/0']) {
      const out = parseNumber(input);
      expect(out).toEqual({
        ok: false,
        error: {
          code: 'zero-denominator',
          key: 'parse.zero-denominator',
          message: 'The denominator of a fraction cannot be zero.',
        },
      });
    }
  });

  it('rejects values over 1e12 with code too-large', () => {
    for (const input of ['1000000000001', '-1000000000001', '1000000000000 1/2']) {
      const out = parseNumber(input);
      expect(out.ok).toBe(false);
      if (!out.ok) {
        expect(out.error.code).toBe('too-large');
        expect(out.error.message).toBe('Enter a smaller value.');
      }
    }
  });

  it('rejects more than 12 decimal places with code too-large', () => {
    const out = parseNumber('0.1234567890123');
    expect(out.ok).toBe(false);
    if (!out.ok) {
      expect(out.error.code).toBe('too-large');
      expect(out.error.message).toBe('Enter a smaller value.');
    }
  });
});

describe('isValidNumber', () => {
  it('returns true for valid inputs and false otherwise', () => {
    expect(isValidNumber('3')).toBe(true);
    expect(isValidNumber('1 1/2')).toBe(true);
    expect(isValidNumber('  -2.5  ')).toBe(true);
    expect(isValidNumber('')).toBe(false);
    expect(isValidNumber('abc')).toBe(false);
    expect(isValidNumber('1/0')).toBe(false);
    expect(isValidNumber('1000000000001')).toBe(false);
  });
});
