/**
 * conversions.ts — slope unit conversions: slope ↔ percent grade ↔
 * degrees ↔ rise:run ratio.
 *
 * Angle conventions (kept distinct, per Master Prompt 02 §P04):
 * - Signed angle: arctan(m) in degrees, range (−90, 90). Negative for
 *   lines that fall from left to right.
 * - Inclination: the same line measured from the positive x-axis in
 *   [0, 180). A falling line has inclination = signed angle + 180.
 *   A vertical line has inclination 90° and no signed angle.
 * - Never silently mix the two conventions.
 *
 * Exactness: percent conversions are exact (×100 / ÷100) and stay in
 * Fraction arithmetic when the input is a Fraction. Degree conversions
 * are inherently approximate (arctan / tan are irrational in general),
 * so they return numbers and callers should render them with ≈ when
 * rounded. Ratios are exact only when the slope is rational; for an
 * irrational slope the decimal ratio is returned with exact: false —
 * never a fake exact ratio.
 *
 * Singular angles (90° + k·180°) are detected explicitly and yield an
 * undefined slope (undefined, never a huge finite float).
 *
 * NOTE: slopeToPercent / percentToSlope also exist in slope.ts as
 * Fraction-only helpers. The versions here accept number | Fraction
 * and agree with them exactly on Fraction input; import from this
 * module directly when the number overloads are needed.
 */
import { Fraction } from './fraction.js';

/** Tolerance (degrees) for recognising a singular (vertical) angle. */
const SINGULAR_TOLERANCE_DEG = 1e-9;
/** A rational match must be this close (absolute) to count as exact. */
const RATIO_MATCH_TOLERANCE = 1e-12;
/** Largest denominator allowed in an "exact" small-denominator ratio. */
const RATIO_MAX_DENOMINATOR = 1000;

/** Convert a slope m to a percent grade: m × 100. Exact for Fractions. */
export function slopeToPercent(m: number): number;
export function slopeToPercent(m: Fraction): Fraction;
export function slopeToPercent(m: number | Fraction): number | Fraction {
	if (m instanceof Fraction) return m.mul(new Fraction(100));
	return m * 100;
}

/** Convert a percent grade p to a slope: p / 100. Exact for Fractions. */
export function percentToSlope(p: number): number;
export function percentToSlope(p: Fraction): Fraction;
export function percentToSlope(p: number | Fraction): number | Fraction {
	if (p instanceof Fraction) return p.div(new Fraction(100));
	return p / 100;
}

/**
 * Signed angle of a line with slope `m`, in degrees, range (−90, 90).
 * Pass null / undefined for a vertical line: its signed angle is
 * undefined, so the result is undefined.
 */
export function slopeToSignedDegrees(
	m: number | Fraction | null | undefined,
): number | undefined {
	if (m === null || m === undefined) return undefined;
	const value = m instanceof Fraction ? m.toNumber() : m;
	if (!Number.isFinite(value)) return undefined;
	if (value === 0) return 0;
	return (Math.atan(value) * 180) / Math.PI;
}

/**
 * Conventional inclination of a line with slope `m`, in degrees,
 * range [0, 180). A falling line has inclination = signed + 180.
 * A vertical line (null / undefined slope) has inclination 90°.
 */
export function slopeToInclination(
	m: number | Fraction | null | undefined,
): number | undefined {
	if (m === null || m === undefined) return 90;
	const signed = slopeToSignedDegrees(m);
	if (signed === undefined) return undefined;
	return signed < 0 ? signed + 180 : signed;
}

/** True when `deg` is congruent to 90 (mod 180), within tolerance. */
export function isSingularAngleDeg(deg: number): boolean {
	if (!Number.isFinite(deg)) return false;
	const r = ((deg % 180) + 180) % 180;
	return Math.abs(r - 90) <= SINGULAR_TOLERANCE_DEG;
}

/**
 * Slope of a line at `deg` degrees to the positive x-axis, or
 * undefined when the angle is singular (tan undefined: 90° + k·180°).
 * Never returns a huge finite float for a singular angle.
 */
export function degreesToSlope(deg: number): number | undefined {
	if (!Number.isFinite(deg)) return undefined;
	if (isSingularAngleDeg(deg)) return undefined;
	const tan = Math.tan((deg * Math.PI) / 180);
	if (!Number.isFinite(tan)) return undefined;
	return Object.is(tan, -0) ? 0 : tan;
}

/**
 * Angle of a percent grade, in degrees: arctan(p / 100) × 180/π.
 * Always defined for finite p (signed angle, range (−90, 90)).
 */
export function percentToDegrees(p: number | Fraction): number {
	const value = p instanceof Fraction ? p.toNumber() : p;
	if (!Number.isFinite(value)) return NaN;
	return (Math.atan(value / 100) * 180) / Math.PI;
}

/** Percent grade of a line at `deg` degrees: tan(deg) × 100. */
export function degreesToPercent(deg: number): number | undefined {
	const slope = degreesToSlope(deg);
	if (slope === undefined) return undefined;
	return slope * 100;
}

export interface SlopeRatio {
	/** Rise part of the ratio (carries the sign; run is positive). */
	rise: number;
	/** Run part of the ratio (always positive; 1 for decimal ratios). */
	run: number;
	/** True only when rise:run is an exact integer ratio for the slope. */
	exact: boolean;
	/** Display text, e.g. "3:4" or "1.41421356:1". */
	text: string;
}

function gcdInt(a: number, b: number): number {
	let x = Math.abs(a);
	let y = Math.abs(b);
	while (y !== 0) {
		const t = x % y;
		x = y;
		y = t;
	}
	return x;
}

/**
 * Best rational p/q for `value` with q ≤ RATIO_MAX_DENOMINATOR,
 * via continued fractions; null when no such rational is within
 * RATIO_MATCH_TOLERANCE. A float that is the double nearest a simple
 * fraction (e.g. 0.75 = 3/4, 0.3333333333333333 ≈ 1/3) matches that
 * fraction; an irrational such as √2 does not match any small
 * denominator within tolerance, so it is reported as a decimal ratio.
 */
function bestSmallRational(
	value: number,
): { numerator: number; denominator: number } | null {
	if (!Number.isFinite(value)) return null;
	if (value === 0) return { numerator: 0, denominator: 1 };
	if (Number.isInteger(value) && Math.abs(value) <= RATIO_MAX_DENOMINATOR) {
		return { numerator: value, denominator: 1 };
	}
	const sign = value < 0 ? -1 : 1;
	let x = Math.abs(value);
	// Continued-fraction convergents.
	let pPrev = 0;
	let qPrev = 1;
	let p = 1;
	let q = 0;
	let best: { numerator: number; denominator: number } | null = null;
	for (let i = 0; i < 64; i++) {
		const a = Math.floor(x);
		const pNext = a * p + pPrev;
		const qNext = a * q + qPrev;
		if (qNext > RATIO_MAX_DENOMINATOR) break;
		pPrev = p;
		qPrev = q;
		p = pNext;
		q = qNext;
		if (q !== 0) {
			const approx = p / q;
			if (Math.abs(approx - Math.abs(value)) <= RATIO_MATCH_TOLERANCE) {
				best = { numerator: sign * p, denominator: q };
				break;
			}
		}
		const frac = x - a;
		if (frac < 1e-15) break;
		x = 1 / frac;
	}
	return best;
}

/**
 * Slope as a rise:run ratio. A rational slope gives a simplified
 * integer ratio (3/4 -> 3:4, 2 -> 2:1, −1/2 -> −1:2, 0 -> 0:1) with
 * exact: true. An irrational slope gives the decimal ratio m:1 with
 * exact: false — never a fake exact ratio.
 */
export function slopeToRatio(m: number | Fraction): SlopeRatio {
	if (m instanceof Fraction) {
		if (m.isZero()) return { rise: 0, run: 1, exact: true, text: '0:1' };
		return {
			rise: Number(m.numerator),
			run: Number(m.denominator),
			exact: true,
			text: `${m.numerator.toString()}:${m.denominator.toString()}`,
		};
	}
	if (!Number.isFinite(m)) {
		return { rise: NaN, run: 1, exact: false, text: '—' };
	}
	if (m === 0) return { rise: 0, run: 1, exact: true, text: '0:1' };
	const rational = bestSmallRational(m);
	if (rational !== null) {
		const g = gcdInt(rational.numerator, rational.denominator);
		const rise = rational.numerator / g;
		const run = rational.denominator / g;
		return { rise, run, exact: true, text: `${rise}:${run}` };
	}
	return { rise: m, run: 1, exact: false, text: `${String(m)}:1` };
}
