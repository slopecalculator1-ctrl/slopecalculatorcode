import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';

describe('Fraction construction and reduction', () => {
  it('stores integers as n/1 and renders them bare', () => {
    const f = new Fraction(2);
    expect(f.numerator).toBe(2n);
    expect(f.denominator).toBe(1n);
    expect(f.toString()).toBe('2');
  });

  it('reduces fractions to lowest terms', () => {
    expect(new Fraction(10, 4).toString()).toBe('5/2');
    expect(new Fraction(6, 3).toString()).toBe('2');
    expect(new Fraction(2, 4).toString()).toBe('1/2');
  });

  it('normalizes the sign onto the numerator', () => {
    expect(new Fraction(1, -2).toString()).toBe('-1/2');
    expect(new Fraction(-1, -2).toString()).toBe('1/2');
    expect(new Fraction(-3, 4).toString()).toBe('-3/4');
    expect(new Fraction(-3, 4).denominator).toBe(4n);
  });

  it('stores zero as 0/1, never "0/5"', () => {
    const f = new Fraction(0, 5);
    expect(f.numerator).toBe(0n);
    expect(f.denominator).toBe(1n);
    expect(f.toString()).toBe('0');
  });

  it('accepts bigint and string integer arguments', () => {
    expect(new Fraction(3n, 4n).toString()).toBe('3/4');
    expect(new Fraction('6', '8').toString()).toBe('3/4');
    expect(new Fraction('-7').toString()).toBe('-7');
  });

  it('defaults the denominator to 1', () => {
    expect(new Fraction(5).denominator).toBe(1n);
  });

  it('throws RangeError on a zero denominator', () => {
    expect(() => new Fraction(1, 0)).toThrow(RangeError);
    expect(() => new Fraction(1, 0n)).toThrow(RangeError);
    expect(() => new Fraction(0, 0)).toThrow(RangeError);
    expect(() => new Fraction('1', '0')).toThrow(RangeError);
  });

  it('is immutable in practice: operations return new instances', () => {
    const a = new Fraction(1, 2);
    const b = a.add(new Fraction(1, 3));
    expect(a.toString()).toBe('1/2');
    expect(b.toString()).toBe('5/6');
  });
});

describe('Fraction.fromDecimalString', () => {
  it('converts decimals to reduced fractions', () => {
    expect(Fraction.fromDecimalString('0.75').toString()).toBe('3/4');
    expect(Fraction.fromDecimalString('-2.5').toString()).toBe('-5/2');
    expect(Fraction.fromDecimalString('0.5').toString()).toBe('1/2');
    expect(Fraction.fromDecimalString('.5').toString()).toBe('1/2');
    expect(Fraction.fromDecimalString('3').toString()).toBe('3');
    expect(Fraction.fromDecimalString('0.125').toString()).toBe('1/8');
    expect(Fraction.fromDecimalString('-0.25').toString()).toBe('-1/4');
  });

  it('accepts exactly 12 decimal places', () => {
    expect(Fraction.fromDecimalString('0.123456789012').toString()).toBe(
      '30864197253/250000000000',
    );
  });

  it('throws RangeError past 12 decimal places', () => {
    expect(() => Fraction.fromDecimalString('0.1234567890123')).toThrow(RangeError);
  });

  it('throws on non-decimal input', () => {
    expect(() => Fraction.fromDecimalString('abc')).toThrow();
    expect(() => Fraction.fromDecimalString('1/2')).toThrow();
    expect(() => Fraction.fromDecimalString('')).toThrow();
  });
});

describe('Fraction arithmetic', () => {
  it('adds, subtracts, multiplies and divides exactly', () => {
    expect(new Fraction(1, 2).add(new Fraction(1, 3)).toString()).toBe('5/6');
    expect(new Fraction(1, 2).sub(new Fraction(1, 3)).toString()).toBe('1/6');
    expect(new Fraction(2, 3).mul(new Fraction(3, 4)).toString()).toBe('1/2');
    expect(new Fraction(1, 2).div(new Fraction(1, 4)).toString()).toBe('2');
    expect(new Fraction(-1, 2).add(new Fraction(1, 2)).toString()).toBe('0');
  });

  it('negates and takes absolute values', () => {
    expect(new Fraction(3, 4).neg().toString()).toBe('-3/4');
    expect(new Fraction(-3, 4).neg().toString()).toBe('3/4');
    expect(new Fraction(-3, 4).abs().toString()).toBe('3/4');
    expect(new Fraction(3, 4).abs().toString()).toBe('3/4');
  });

  it('throws RangeError when dividing by zero', () => {
    expect(() => new Fraction(1, 2).div(new Fraction(0))).toThrow(RangeError);
  });
});

describe('Fraction predicates, comparison, conversion', () => {
  it('isZero / isInteger / isNegative', () => {
    expect(new Fraction(0).isZero()).toBe(true);
    expect(new Fraction(1, 2).isZero()).toBe(false);
    expect(new Fraction(4, 2).isInteger()).toBe(true);
    expect(new Fraction(1, 2).isInteger()).toBe(false);
    expect(new Fraction(-1, 2).isNegative()).toBe(true);
    expect(new Fraction(1, 2).isNegative()).toBe(false);
    expect(new Fraction(0).isNegative()).toBe(false);
  });

  it('equals compares reduced values', () => {
    expect(new Fraction(1, 2).equals(new Fraction(2, 4))).toBe(true);
    expect(new Fraction(1, 2).equals(new Fraction(1, 3))).toBe(false);
    expect(new Fraction(-1, 2).equals(new Fraction(1, -2))).toBe(true);
  });

  it('compareTo returns -1, 0, or 1', () => {
    expect(new Fraction(1, 3).compareTo(new Fraction(1, 2))).toBe(-1);
    expect(new Fraction(1, 2).compareTo(new Fraction(2, 4))).toBe(0);
    expect(new Fraction(3, 4).compareTo(new Fraction(1, 2))).toBe(1);
    expect(new Fraction(-1, 2).compareTo(new Fraction(0))).toBe(-1);
  });

  it('toNumber converts to a float', () => {
    expect(new Fraction(1, 2).toNumber()).toBe(0.5);
    expect(new Fraction(-3, 4).toNumber()).toBe(-0.75);
    expect(new Fraction(2).toNumber()).toBe(2);
    expect(new Fraction(1, 3).toNumber()).toBeCloseTo(1 / 3);
  });

  it('toString renders integers, fractions, and negatives', () => {
    expect(new Fraction(2).toString()).toBe('2');
    expect(new Fraction(3, 4).toString()).toBe('3/4');
    expect(new Fraction(-1, 2).toString()).toBe('-1/2');
    expect(new Fraction(0).toString()).toBe('0');
  });

  it('toDecimalString rounds and trims trailing zeros', () => {
    expect(new Fraction(1, 2).toDecimalString()).toBe('0.5');
    expect(new Fraction(1, 3).toDecimalString()).toBe('0.333333');
    expect(new Fraction(1, 3).toDecimalString(2)).toBe('0.33');
    expect(new Fraction(2, 3).toDecimalString(2)).toBe('0.67');
    expect(new Fraction(2).toDecimalString()).toBe('2');
    expect(new Fraction(-1, 8).toDecimalString()).toBe('-0.125');
    expect(new Fraction(1, 8).toDecimalString(2)).toBe('0.13');
  });
});
