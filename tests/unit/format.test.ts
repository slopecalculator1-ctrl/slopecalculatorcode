import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
  formatDecimal,
  formatFraction,
  formatPercent,
  formatPoint,
  isExactDecimal,
} from '../../src/lib/math/format.js';
import type { Point } from '../../src/lib/math/types.js';

describe('formatFraction', () => {
  it('renders like Fraction.toString()', () => {
    expect(formatFraction(new Fraction(2))).toBe('2');
    expect(formatFraction(new Fraction(3, 4))).toBe('3/4');
    expect(formatFraction(new Fraction(-1, 2))).toBe('-1/2');
    expect(formatFraction(new Fraction(0))).toBe('0');
    expect(formatFraction(new Fraction(10, 4))).toBe('5/2');
  });
});

describe('formatDecimal', () => {
  it('rounds to 6 places by default and trims trailing zeros', () => {
    expect(formatDecimal(0.5)).toBe('0.5');
    expect(formatDecimal(2)).toBe('2');
    expect(formatDecimal(1 / 3)).toBe('0.333333');
    expect(formatDecimal(2 / 3)).toBe('0.666667');
    expect(formatDecimal(0.125)).toBe('0.125');
    expect(formatDecimal(-0.25)).toBe('-0.25');
  });

  it('respects an explicit places argument', () => {
    expect(formatDecimal(1 / 3, 2)).toBe('0.33');
    expect(formatDecimal(2 / 3, 2)).toBe('0.67');
    expect(formatDecimal(1.5, 0)).toBe('2');
    expect(formatDecimal(1.23456789, 4)).toBe('1.2346');
  });

  it('normalizes values that round to zero', () => {
    expect(formatDecimal(-0.0000001)).toBe('0');
    expect(formatDecimal(0)).toBe('0');
  });
});

describe('isExactDecimal', () => {
  it('is true for values exact within the given places', () => {
    expect(isExactDecimal(0.5)).toBe(true);
    expect(isExactDecimal(2)).toBe(true);
    expect(isExactDecimal(0.125)).toBe(true);
    expect(isExactDecimal(-2.5)).toBe(true);
    expect(isExactDecimal(0.123456)).toBe(true);
  });

  it('is false for values that need more places', () => {
    expect(isExactDecimal(1 / 3)).toBe(false);
    expect(isExactDecimal(2 / 3)).toBe(false);
    expect(isExactDecimal(0.1234567)).toBe(false);
  });

  it('respects an explicit places argument', () => {
    expect(isExactDecimal(1 / 3, 2)).toBe(false);
    expect(isExactDecimal(0.33, 2)).toBe(true);
    expect(isExactDecimal(0.333, 3)).toBe(true);
  });
});

describe('formatPoint', () => {
  it('renders "(x, y)" with fraction coordinates', () => {
    const p: Point = { x: new Fraction(2), y: new Fraction(3) };
    expect(formatPoint(p)).toBe('(2, 3)');
    const q: Point = { x: new Fraction(1, 2), y: new Fraction(-3, 4) };
    expect(formatPoint(q)).toBe('(1/2, -3/4)');
    const origin: Point = { x: new Fraction(0), y: new Fraction(0) };
    expect(formatPoint(origin)).toBe('(0, 0)');
  });
});

describe('formatPercent', () => {
  it('appends "%" with at most 2 decimals, trimmed', () => {
    expect(formatPercent(200)).toBe('200%');
    expect(formatPercent(-40)).toBe('-40%');
    expect(formatPercent(66.6666)).toBe('66.67%');
    expect(formatPercent(0)).toBe('0%');
    expect(formatPercent(50)).toBe('50%');
    expect(formatPercent(12.5)).toBe('12.5%');
    expect(formatPercent(33.333)).toBe('33.33%');
    expect(formatPercent(100)).toBe('100%');
  });

  it('normalizes negative zero', () => {
    expect(formatPercent(-0)).toBe('0%');
  });
});
