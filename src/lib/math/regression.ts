/**
 * regression.ts — least-squares linear regression for a set of points.
 *
 * The fitted line is y = slope·x + intercept, minimising the sum of
 * squared residuals. Inputs may be exact Fractions (from the shared
 * Point type) or plain numbers; when every input is exact, the slope,
 * intercept, predicted values, residuals and R² are all computed in
 * exact Fraction arithmetic, so a collinear set reports R² = 1 exactly
 * instead of 0.9999999999. Plain-number inputs are converted through
 * their decimal text (0.1 -> 1/10), which is exact for the number as
 * typed, not for its binary float.
 *
 * R² (coefficient of determination) is 1 − SSres/SStot. When the total
 * variance is zero (all y equal) R² is undefined, so it is reported as
 * null — never fabricated as 0 or 1.
 *
 * Validity guard: at least 2 points and non-constant x are required.
 * With constant x there is no unique least-squares line (the points
 * lie on a vertical line), so slope, intercept and R² are all null.
 */
import { Fraction } from './fraction.js';
import type { Point } from './types.js';

export type RegressionInputPoint =
	| Point
	| { x: number; y: number }
	| { x: Fraction; y: number }
	| { x: number; y: Fraction };

export interface RegressionResult {
	/** False when fewer than 2 points, or all x are equal. */
	valid: boolean;
	/** Human-readable reason when valid is false; undefined otherwise. */
	reason?: string;
	/** Number of points fitted. */
	n: number;
	/** Exact slope, or null when invalid. */
	slope: Fraction | null;
	/** Exact intercept, or null when invalid. */
	intercept: Fraction | null;
	/** Slope as a number, or null when invalid. */
	slopeDecimal: number | null;
	/** Intercept as a number, or null when invalid. */
	interceptDecimal: number | null;
	/**
	 * Exact R², or null when invalid or when all y are equal
	 * (zero total variance: R² is undefined, not 0 or 1).
	 */
	rSquared: Fraction | null;
	/** R² as a number, or null under the same conditions. */
	rSquaredDecimal: number | null;
	/** Fitted y value for each input point, in input order. */
	predicted: Fraction[];
	/** Residual (actual − predicted) for each point, in input order. */
	residuals: Fraction[];
	/** Exact mean of the input x values, or null when invalid. */
	meanX: Fraction | null;
	/** Exact mean of the input y values, or null when invalid. */
	meanY: Fraction | null;
}

function toFraction(value: number | Fraction): Fraction {
	if (value instanceof Fraction) return value;
	if (!Number.isFinite(value)) {
		throw new RangeError('Regression inputs must be finite numbers.');
	}
	return Fraction.fromDecimalString(String(value));
}

function invalidResult(n: number, reason: string): RegressionResult {
	return {
		valid: false,
		reason,
		n,
		slope: null,
		intercept: null,
		slopeDecimal: null,
		interceptDecimal: null,
		rSquared: null,
		rSquaredDecimal: null,
		predicted: [],
		residuals: [],
		meanX: null,
		meanY: null,
	};
}

/** True when a regression can be fitted: ≥2 points, non-constant x. */
export function isValidRegression(points: readonly RegressionInputPoint[]): boolean {
	if (points.length < 2) return false;
	try {
		const xs = points.map((p) => toFraction(p.x));
		return xs.some((x) => !x.equals(xs[0]));
	} catch {
		return false;
	}
}

/**
 * Fit y = slope·x + intercept by least squares. Never throws for
 * well-formed finite input: invalid input yields valid: false with a
 * reason instead of an exception.
 */
export function linearRegression(
	points: readonly RegressionInputPoint[],
): RegressionResult {
	const n = points.length;
	if (n < 2) {
		return invalidResult(n, 'At least two points are needed for a regression.');
	}
	let xs: Fraction[];
	let ys: Fraction[];
	try {
		xs = points.map((p) => toFraction(p.x));
		ys = points.map((p) => toFraction(p.y));
	} catch {
		return invalidResult(n, 'Regression inputs must be finite numbers.');
	}

	const sumX = xs.reduce((acc, x) => acc.add(x), new Fraction(0));
	const sumY = ys.reduce((acc, y) => acc.add(y), new Fraction(0));
	const meanX = sumX.div(new Fraction(n));
	const meanY = sumY.div(new Fraction(n));

	// Sxx = Σ(x − x̄)², Sxy = Σ(x − x̄)(y − ȳ), SStot = Σ(y − ȳ)².
	let sxx = new Fraction(0);
	let sxy = new Fraction(0);
	let ssTot = new Fraction(0);
	for (let i = 0; i < n; i++) {
		const dx = xs[i].sub(meanX);
		const dy = ys[i].sub(meanY);
		sxx = sxx.add(dx.mul(dx));
		sxy = sxy.add(dx.mul(dy));
		ssTot = ssTot.add(dy.mul(dy));
	}

	if (sxx.isZero()) {
		return invalidResult(
			n,
			'All x values are equal, so no unique line fits the points.',
		);
	}

	const slope = sxy.div(sxx);
	const intercept = meanY.sub(slope.mul(meanX));
	const predicted = xs.map((x) => slope.mul(x).add(intercept));
	const residuals = ys.map((y, i) => y.sub(predicted[i]));

	let rSquared: Fraction | null = null;
	if (!ssTot.isZero()) {
		const ssRes = residuals.reduce(
			(acc, r) => acc.add(r.mul(r)),
			new Fraction(0),
		);
		rSquared = new Fraction(1).sub(ssRes.div(ssTot));
	}
	// Note: when ssTot is zero (all y equal) rSquared stays null:
	// R² is undefined there, not 0 and not 1.

	return {
		valid: true,
		n,
		slope,
		intercept,
		slopeDecimal: slope.toNumber(),
		interceptDecimal: intercept.toNumber(),
		rSquared,
		rSquaredDecimal: rSquared === null ? null : rSquared.toNumber(),
		predicted,
		residuals,
		meanX,
		meanY,
	};
}

/** Fitted y at `x` on an already-fitted line, or null when invalid. */
export function regressionPredict(
	result: RegressionResult,
	x: number | Fraction,
): Fraction | null {
	if (!result.valid || result.slope === null || result.intercept === null) {
		return null;
	}
	return result.slope.mul(toFraction(x)).add(result.intercept);
}
