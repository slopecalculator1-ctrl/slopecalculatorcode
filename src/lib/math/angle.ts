/**
 * angle.ts — angles of a line from its slope, and back.
 *
 * Two angle conventions are kept distinct on purpose:
 * - Signed angle: arctan(m) in degrees, range (-90, 90). Negative for
 *   lines that fall from left to right.
 * - Inclination: the same line measured from the positive x-axis in
 *   [0, 180). A falling line has inclination = signed angle + 180.
 */
import { Fraction } from './fraction.js';

/** Tolerance (degrees) for recognising a singular (vertical) angle. */
const SINGULAR_TOLERANCE_DEG = 1e-9;

export function slopeToSignedAngleDeg(m: Fraction): number {
	if (m.isZero()) return 0;
	const deg = (Math.atan(m.toNumber()) * 180) / Math.PI;
	return snapWholeDegree(deg, m.toNumber());
}

/**
 * Snap an angle to a whole degree when the slope, at the 5-decimal
 * precision the site displays slopes, is exactly the tangent of that
 * whole degree. Without this, a slope entered as tan(30°) = 0.57735
 * round-trips to 29.999988° and displays as "≈ 30°" although the
 * input was exactly 30°. Slopes that merely round to the same
 * 2-decimal angle (e.g. 0.5774 -> 30.002°) do not snap: the tangent
 * check fails, so they stay approximate.
 */
function snapWholeDegree(deg: number, slope: number): number {
	const whole = Math.round(deg);
	if (Math.abs(deg - whole) >= 0.01) return deg;
	const tanWhole =
		Math.round(Math.tan((whole * Math.PI) / 180) * 1e5) / 1e5;
	const slope5 = Math.round(slope * 1e5) / 1e5;
	return Math.abs(tanWhole - slope5) < 1e-9 ? whole : deg;
}

export function slopeToInclinationDeg(m: Fraction): number {
	const signed = slopeToSignedAngleDeg(m);
	return signed < 0 ? signed + 180 : signed;
}

/** True when deg is congruent to 90 (mod 180), within tolerance. */
export function isSingularAngle(deg: number): boolean {
	if (!Number.isFinite(deg)) return false;
	const r = ((deg % 180) + 180) % 180;
	return Math.abs(r - 90) <= SINGULAR_TOLERANCE_DEG;
}

/**
 * Slope of a line at `deg` degrees to the positive x-axis, or null when
 * the angle is singular (tan undefined: 90° + k·180°). The returned
 * Fraction approximates tan(deg) rounded to 6 decimal places.
 */
export function angleToSlope(deg: number): Fraction | null {
	if (isSingularAngle(deg)) return null;
	const radians = (deg * Math.PI) / 180;
	const tan = Math.tan(radians);
	if (!Number.isFinite(tan)) return null;
	const rounded = Math.round(tan * 1e6) / 1e6;
	const value = Object.is(rounded, -0) ? 0 : rounded;
	return Fraction.fromDecimalString(String(value));
}
