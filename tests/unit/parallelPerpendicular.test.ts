import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	computeParallelPerpendicular,
	refFromEquation,
	refFromSlopePoint,
	refFromTwoPoints,
} from '../../src/lib/calculators/parallelPerpendicular.js';

const point = (x: number, y: number) => ({
	x: new Fraction(x),
	y: new Fraction(y),
});

describe('computeParallelPerpendicular — parallel', () => {
	it('y = 2x + 1 through (3, 4) -> y = 2x − 2', () => {
		const ref = refFromSlopePoint(new Fraction(2), false, point(0, 1));
		expect(ref.equation).toBe('y = 2x + 1');
		const outcome = computeParallelPerpendicular('parallel', ref, point(3, 4));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.newEquation).toBe('y = 2x − 2');
		expect(outcome.result.newSlope?.equals(new Fraction(2))).toBe(true);
		expect(outcome.result.intersection).toBeNull();
		expect(outcome.result.coincident).toBe(false);
	});

	it('through a point on the reference line -> coincident, not parallel', () => {
		const ref = refFromSlopePoint(new Fraction(2), false, point(0, 1));
		const outcome = computeParallelPerpendicular('parallel', ref, point(1, 3));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.coincident).toBe(true);
		expect(outcome.result.newEquation).toBe('y = 2x + 1');
	});

	it('parallel to a vertical line stays vertical', () => {
		const ref = refFromSlopePoint(null, true, point(4, 0));
		const outcome = computeParallelPerpendicular('parallel', ref, point(1, 2));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.newIsVertical).toBe(true);
		expect(outcome.result.newEquation).toBe('x = 1');
	});
});

describe('computeParallelPerpendicular — perpendicular', () => {
	it('y = 2x + 1 through (3, 4) -> slope -1/2, y = −0.5x + 5.5', () => {
		const ref = refFromSlopePoint(new Fraction(2), false, point(0, 1));
		const outcome = computeParallelPerpendicular('perpendicular', ref, point(3, 4));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.newSlope?.equals(new Fraction(-1, 2))).toBe(true);
		expect(outcome.result.newEquation).toBe('y = −0.5x + 5.5');
		// Intersection: 2x + 1 = −0.5x + 5.5 -> x = 9/5, y = 23/5.
		expect(outcome.result.intersection?.x.equals(new Fraction(9, 5))).toBe(true);
		expect(outcome.result.intersection?.y.equals(new Fraction(23, 5))).toBe(true);
	});

	it('perpendicular to a horizontal line is vertical', () => {
		const ref = refFromSlopePoint(new Fraction(0), false, point(0, 3));
		const outcome = computeParallelPerpendicular('perpendicular', ref, point(2, 5));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.newIsVertical).toBe(true);
		expect(outcome.result.newEquation).toBe('x = 2');
		expect(outcome.result.intersection?.x.equals(new Fraction(2))).toBe(true);
		expect(outcome.result.intersection?.y.equals(new Fraction(3))).toBe(true);
	});

	it('perpendicular to a vertical line is horizontal', () => {
		const ref = refFromSlopePoint(null, true, point(4, 0));
		const outcome = computeParallelPerpendicular('perpendicular', ref, point(1, 2));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.newSlope?.equals(new Fraction(0))).toBe(true);
		expect(outcome.result.newEquation).toBe('y = 2');
		expect(outcome.result.intersection?.x.equals(new Fraction(4))).toBe(true);
		expect(outcome.result.intersection?.y.equals(new Fraction(2))).toBe(true);
	});

	it('perpendicular slopes multiply to -1', () => {
		const ref = refFromSlopePoint(new Fraction(3), false, point(0, 0));
		const outcome = computeParallelPerpendicular('perpendicular', ref, point(1, 1));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		const product = (ref.slope as Fraction).mul(outcome.result.newSlope as Fraction);
		expect(product.equals(new Fraction(-1))).toBe(true);
	});
});

describe('reference line inputs', () => {
	it('equation y = 2x + 1 gives slope 2', () => {
		const ref = refFromEquation('y = 2x + 1');
		expect(ref.ok).toBe(true);
		if (!ref.ok) return;
		expect(ref.ref.slope?.equals(new Fraction(2))).toBe(true);
		expect(ref.ref.equation).toBe('y = 2x + 1');
	});

	it('equation x = 4 gives a vertical reference line', () => {
		const ref = refFromEquation('x = 4');
		expect(ref.ok).toBe(true);
		if (!ref.ok) return;
		expect(ref.ref.isVertical).toBe(true);
		expect(ref.ref.equation).toBe('x = 4');
	});

	it('degenerate equation 0x + 0y = 5 is a validation error', () => {
		const ref = refFromEquation('0x + 0y = 5');
		expect(ref.ok).toBe(false);
	});

	it('two points (0, 1) and (1, 3) give y = 2x + 1', () => {
		const ref = refFromTwoPoints(point(0, 1), point(1, 3));
		expect(ref.ok).toBe(true);
		if (!ref.ok) return;
		expect(ref.ref.equation).toBe('y = 2x + 1');
	});

	it('two identical points are a validation error', () => {
		const ref = refFromTwoPoints(point(2, 3), point(2, 3));
		expect(ref.ok).toBe(false);
		if (ref.ok) return;
		expect(ref.message).toBe('Enter two distinct points to determine a unique line.');
	});
});
