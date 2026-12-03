/**
 * slope.ts — slope of a line from two points or from rise/run.
 *
 * Exact rational arithmetic throughout: rise, run and slope are
 * Fractions, so results such as 3/4 stay exact instead of becoming
 * 0.75. Decimal, percent and signed-angle views are derived from the
 * exact slope only when a unique non-vertical line exists.
 */
import { Fraction } from './fraction.js';
import type { Point, SlopeKind, SlopeResult } from './types.js';
import { slopeToSignedAngleDeg } from './angle.js';

export function classifySlope(_m: Fraction | null, kind: SlopeKind): string {
	switch (kind) {
		case 'positive':
			return 'Positive slope';
		case 'negative':
			return 'Negative slope';
		case 'zero':
			return 'Zero slope';
		case 'undefined':
			return 'Undefined slope';
		case 'identical':
			return 'No unique line';
	}
}

function buildResult(
	kind: SlopeKind,
	rise: Fraction,
	run: Fraction,
	slope: Fraction | null,
): SlopeResult {
	if (slope === null) {
		return {
			kind,
			rise,
			run,
			slope: null,
			decimal: null,
			percent: null,
			signedAngleDeg: null,
			classification: classifySlope(null, kind),
		};
	}
	const decimal = slope.toNumber();
	return {
		kind,
		rise,
		run,
		slope,
		decimal,
		percent: decimal * 100,
		signedAngleDeg: slopeToSignedAngleDeg(slope),
		classification: classifySlope(slope, kind),
	};
}

export function slopeFromPoints(a: Point, b: Point): SlopeResult {
	const rise = b.y.sub(a.y);
	const run = b.x.sub(a.x);
	return slopeFromRiseRun(rise, run);
}

export function slopeFromRiseRun(rise: Fraction, run: Fraction): SlopeResult {
	if (rise.isZero() && run.isZero()) {
		return buildResult('identical', rise, run, null);
	}
	if (run.isZero()) {
		return buildResult('undefined', rise, run, null);
	}
	if (rise.isZero()) {
		return buildResult('zero', rise, run, new Fraction(0));
	}
	const slope = rise.div(run);
	const kind: SlopeKind = slope.isNegative() ? 'negative' : 'positive';
	return buildResult(kind, rise, run, slope);
}

/** Convert a slope to a percent grade: m * 100. */
export function slopeToPercent(m: Fraction): Fraction {
	return m.mul(new Fraction(100));
}

/** Convert a percent grade to a slope: p / 100. */
export function percentToSlope(p: Fraction): Fraction {
	return p.div(new Fraction(100));
}
