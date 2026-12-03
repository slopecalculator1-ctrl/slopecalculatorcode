/**
 * parseNumber — parse a user-entered number into an exact Fraction.
 *
 * Supported formats (after trimming surrounding whitespace):
 * - Integers:            "3", "-2", "+5"
 * - Decimals:            "0.75", "-2.5", ".5" (at most 12 decimal places)
 * - Simple fractions:    "1/2", "-3/4", "10/4" (reduced to 5/2)
 * - Mixed numbers:       "1 1/2" -> 3/2, "-1 1/2" -> -3/2
 *                         (the sign belongs to the whole part and applies
 *                         to the whole value; the fraction part is unsigned)
 * - Whitespace is allowed around the "/" and between the whole and
 *   fraction parts of a mixed number, e.g. "1 / 2", "1  1/2".
 *
 * Rejected (see ParseError codes in types.ts):
 * - empty input                       -> 'empty'
 * - non-numeric text, malformed forms -> 'invalid'  (e.g. "abc", "1/2/3")
 * - zero denominator                  -> 'zero-denominator' (e.g. "1/0")
 * - |value| > 1e12, or a decimal with
 *   more than 12 decimal places       -> 'too-large'
 *
 * Scientific notation ("1e3"), commas, and percent signs are NOT accepted.
 */
import { Fraction } from './fraction.js';
import type { ParseError, ParseOutcome } from './types.js';

const MAX_ABS_VALUE = 1_000_000_000_000n; // 1e12
const MAX_DECIMAL_PLACES = 12;

function tooLarge(): ParseError {
  return { code: 'too-large', key: 'parse.too-large', message: 'Enter a smaller value.' };
}

function invalid(): ParseError {
  return { code: 'invalid', key: 'parse.invalid', message: 'Enter a valid numerical value.' };
}

/** True when |value| exceeds 1e12. */
function exceedsMaxAbs(value: Fraction): boolean {
  const absNum = value.numerator < 0n ? -value.numerator : value.numerator;
  return absNum > MAX_ABS_VALUE * value.denominator;
}

function checkTooLarge(value: Fraction): ParseOutcome {
  if (exceedsMaxAbs(value)) return { ok: false, error: tooLarge() };
  return { ok: true, value };
}

export function parseNumber(raw: string): ParseOutcome {
  const s = raw.trim();
  if (s === '') {
    return { ok: false, error: { code: 'empty', key: 'parse.empty', message: 'Enter a value.' } };
  }

  // Mixed number: "<whole> <num>/<den>", sign on the whole part only.
  const mixed = /^([+-]?\d+)\s+(\d+)\s*\/\s*(\d+)$/.exec(s);
  if (mixed) {
    const den = BigInt(mixed[3]);
    if (den === 0n) {
      return {
        ok: false,
        error: {
          code: 'zero-denominator',
          key: 'parse.zero-denominator',
          message: 'The denominator of a fraction cannot be zero.',
        },
      };
    }
    const whole = BigInt(mixed[1]);
    const num = BigInt(mixed[2]);
    // Sign from the text, not the value: "-0 1/2" is -1/2, not +1/2.
    const sign = mixed[1].startsWith('-') ? -1n : 1n;
    const absWhole = whole < 0n ? -whole : whole;
    const value = new Fraction(sign * (absWhole * den + num), den);
    return checkTooLarge(value);
  }

  // Simple fraction: "<num>/<den>", sign on the numerator only.
  const fraction = /^([+-]?\d+)\s*\/\s*(\d+)$/.exec(s);
  if (fraction) {
    const den = BigInt(fraction[2]);
    if (den === 0n) {
      return {
        ok: false,
        error: {
          code: 'zero-denominator',
          key: 'parse.zero-denominator',
          message: 'The denominator of a fraction cannot be zero.',
        },
      };
    }
    const value = new Fraction(BigInt(fraction[1]), den);
    return checkTooLarge(value);
  }

  // Integer or decimal: "3", "-2", "+5", "0.75", "-2.5", ".5", "3."
  const decimal = /^([+-]?(?:\d+(?:\.\d*)?|\.\d+))$/.exec(s);
  if (decimal) {
    const text = decimal[1];
    const dot = text.indexOf('.');
    if (dot !== -1) {
      const decimalPlaces = text.length - dot - 1;
      if (decimalPlaces > MAX_DECIMAL_PLACES) return { ok: false, error: tooLarge() };
    }
    const value = Fraction.fromDecimalString(text);
    return checkTooLarge(value);
  }

  // Anything else (text, "1/2/3", "1e3", "--1", "1..2", ".", "/", ...) is invalid.
  // Distinguish a zero denominator hidden in a malformed fraction-ish input
  // only when it parses as a clean fraction above; otherwise it is invalid.
  return { ok: false, error: invalid() };
}

export function isValidNumber(raw: string): boolean {
  return parseNumber(raw).ok;
}
