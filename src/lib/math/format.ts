import { Fraction } from './fraction.js';
import type { Point } from './types.js';

/** Same rendering as Fraction.toString(): "2", "3/4", "-1/2". */
export function formatFraction(f: Fraction): string {
  return f.toString();
}

/**
 * Round `n` to `places` decimal places (default 6) and trim trailing
 * zeros, e.g. formatDecimal(0.5) -> "0.5", formatDecimal(1/3) -> "0.333333".
 * Non-finite values are returned as-is ("NaN", "Infinity", "-Infinity").
 */
export function formatDecimal(n: number, places = 6): string {
  if (!Number.isFinite(n)) return String(n);
  if (!Number.isInteger(places) || places < 0) {
    throw new RangeError('places must be a non-negative integer.');
  }
  const fixed = n.toFixed(places);
  const trimmed = fixed.includes('.') ? fixed.replace(/0+$/, '').replace(/\.$/, '') : fixed;
  // Avoid "-0" for values that round to zero.
  return trimmed === '-0' ? '0' : trimmed;
}

/**
 * True when `n` is exactly representable with `places` decimal places,
 * i.e. rounding it to `places` does not change its value.
 */
export function isExactDecimal(n: number, places = 6): boolean {
  if (!Number.isFinite(n)) return false;
  if (!Number.isInteger(places) || places < 0) {
    throw new RangeError('places must be a non-negative integer.');
  }
  // Beyond toFixed's range the value is an integer-valued float.
  if (Math.abs(n) >= 1e21) return Number.isInteger(n);
  return Number(n.toFixed(places)) === n;
}

/** Render a point as "(x, y)", e.g. (2, 3) or "(1/2, -3/4)". */
export function formatPoint(p: Point): string {
  return `(${formatFraction(p.x)}, ${formatFraction(p.y)})`;
}

/**
 * Round to at most 2 decimal places, trim trailing zeros, append "%":
 * 200 -> "200%", -40 -> "-40%", 66.6666 -> "66.67%".
 */
export function formatPercent(n: number): string {
  if (!Number.isFinite(n)) return `${String(n)}%`;
  const fixed = n.toFixed(2);
  const trimmed = fixed.includes('.') ? fixed.replace(/0+$/, '').replace(/\.$/, '') : fixed;
  const clean = trimmed === '-0' ? '0' : trimmed;
  return `${clean}%`;
}
