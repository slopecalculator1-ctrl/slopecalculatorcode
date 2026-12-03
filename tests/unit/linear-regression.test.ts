import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import type { Point } from '../../src/lib/math/types.js';
import { computeRegression } from '../../src/lib/calculators/linearRegressionCalculator.js';

function pt(x: number, y: number): Point {
	return { x: new Fraction(x), y: new Fraction(y) };
}

describe('computeRegression — collinear points', () => {
	it('(1,3),(3,7),(5,11) -> slope 2, intercept 1, R² = 1, r = 1, SE = 0', () => {
		const outcome = computeRegression([pt(1, 3), pt(3, 7), pt(5, 11)]);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		const { result } = outcome.result;
		expect(result.slope?.equals(new Fraction(2))).toBe(true);
		expect(result.intercept?.equals(new Fraction(1))).toBe(true);
		expect(result.rSquared?.equals(new Fraction(1))).toBe(true);
		expect(outcome.result.correlation).toBe(1);
		expect(outcome.result.standardError).toBe(0);
		expect(result.predicted.map((p) => p.toNumber())).toEqual([3, 7, 11]);
		expect(result.residuals.every((r) => r.isZero())).toBe(true);
	});

	it('steps name the least-squares formula', () => {
		const outcome = computeRegression([pt(1, 3), pt(3, 7), pt(5, 11)]);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.steps.length).toBe(6);
		expect(outcome.result.steps[1].formula).toContain('NΣxy');
	});
});

describe('computeRegression — non-collinear points', () => {
	it('(1,2),(2,4),(3,5),(4,4),(5,5) -> slope 3/5, intercept 11/5, R² = 3/5', () => {
		const outcome = computeRegression([
			pt(1, 2),
			pt(2, 4),
			pt(3, 5),
			pt(4, 4),
			pt(5, 5),
		]);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		const { result } = outcome.result;
		expect(result.slope?.equals(new Fraction(3, 5))).toBe(true);
		expect(result.intercept?.equals(new Fraction(11, 5))).toBe(true);
		expect(result.rSquared?.equals(new Fraction(3, 5))).toBe(true);
		expect(outcome.result.correlation).toBeCloseTo(Math.sqrt(0.6), 10);
		// SE = sqrt(SSres / (n − 2)) = sqrt((12/5) / 3) = 2/√5 ≈ 0.8944.
		expect(outcome.result.standardError).toBeCloseTo(2 / Math.sqrt(5), 10);
		expect(result.residuals.map((r) => r.toNumber())).toEqual([
			-0.8, 0.6, 1, -0.6, -0.2,
		]);
	});

	it('two points fit exactly and the standard error is undefined', () => {
		const outcome = computeRegression([pt(0, 1), pt(2, 5)]);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.result.slope?.equals(new Fraction(2))).toBe(true);
		expect(outcome.result.result.rSquared?.equals(new Fraction(1))).toBe(true);
		expect(outcome.result.standardError).toBeNull();
	});
});

describe('computeRegression — edge cases', () => {
	it('fewer than 2 points -> not ok', () => {
		const outcome = computeRegression([pt(1, 3)]);
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toContain('two points');
	});

	it('constant x (vertical line of points) -> not ok', () => {
		const outcome = computeRegression([pt(2, 1), pt(2, 5), pt(2, 9)]);
		expect(outcome.ok).toBe(false);
	});

	it('all y equal -> slope 0, R² null (never fabricated), correlation null', () => {
		const outcome = computeRegression([pt(1, 4), pt(2, 4), pt(3, 4)]);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.result.slope?.isZero()).toBe(true);
		expect(outcome.result.result.rSquared).toBeNull();
		expect(outcome.result.correlation).toBeNull();
	});

	it('negative correlation has a negative r', () => {
		const outcome = computeRegression([pt(1, 5), pt(2, 4), pt(3, 2)]);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.correlation as number).toBeLessThan(0);
		expect(outcome.result.result.rSquaredDecimal as number).toBeGreaterThan(0.9);
	});
});
