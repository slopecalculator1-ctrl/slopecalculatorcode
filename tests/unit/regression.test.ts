import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	isValidRegression,
	linearRegression,
	regressionPredict,
} from '../../src/lib/math/regression.js';

function pt(x: number, y: number) {
	return { x: new Fraction(x), y: new Fraction(y) };
}

describe('linearRegression — collinear points', () => {
	it('(1,3),(3,7),(5,11) -> slope 2, intercept 1, R² = 1 exactly', () => {
		const r = linearRegression([pt(1, 3), pt(3, 7), pt(5, 11)]);
		expect(r.valid).toBe(true);
		expect(r.n).toBe(3);
		expect(r.slope?.equals(new Fraction(2))).toBe(true);
		expect(r.intercept?.equals(new Fraction(1))).toBe(true);
		expect(r.slopeDecimal).toBe(2);
		expect(r.interceptDecimal).toBe(1);
		expect(r.rSquared?.equals(new Fraction(1))).toBe(true);
		expect(r.rSquaredDecimal).toBe(1);
		expect(r.predicted.map((p) => p.toNumber())).toEqual([3, 7, 11]);
		expect(r.residuals.every((res) => res.isZero())).toBe(true);
	});

	it('two points fit exactly: R² = 1', () => {
		const r = linearRegression([pt(0, 1), pt(2, 5)]);
		expect(r.valid).toBe(true);
		expect(r.slope?.equals(new Fraction(2))).toBe(true);
		expect(r.intercept?.equals(new Fraction(1))).toBe(true);
		expect(r.rSquared?.equals(new Fraction(1))).toBe(true);
	});

	it('accepts plain-number points', () => {
		const r = linearRegression([
			{ x: 1, y: 3 },
			{ x: 3, y: 7 },
			{ x: 5, y: 11 },
		]);
		expect(r.valid).toBe(true);
		expect(r.slopeDecimal).toBe(2);
		expect(r.interceptDecimal).toBe(1);
		expect(r.rSquaredDecimal).toBe(1);
	});

	it('fractional slope stays exact: (0,0),(2,1),(4,2) -> slope 1/2', () => {
		const r = linearRegression([pt(0, 0), pt(2, 1), pt(4, 2)]);
		expect(r.valid).toBe(true);
		expect(r.slope?.equals(new Fraction(1, 2))).toBe(true);
		expect(r.rSquared?.equals(new Fraction(1))).toBe(true);
	});
});

describe('linearRegression — non-collinear points', () => {
	it('R² < 1 and slope differs from every single interval slope', () => {
		const points = [pt(1, 3), pt(3, 7), pt(5, 12)];
		const r = linearRegression(points);
		expect(r.valid).toBe(true);
		// Interval slopes are 2 and 5/2; the least-squares slope is 9/4.
		expect(r.slope?.equals(new Fraction(9, 4))).toBe(true);
		expect(r.slope?.equals(new Fraction(2))).toBe(false);
		expect(r.slope?.equals(new Fraction(5, 2))).toBe(false);
		expect(r.rSquaredDecimal).not.toBeNull();
		expect(r.rSquaredDecimal as number).toBeLessThan(1);
		expect(r.rSquaredDecimal as number).toBeGreaterThan(0);
		// Exact R²: SSres = 1/6, SStot = 122/3, so R² = 243/244.
		expect(r.rSquared?.equals(new Fraction(243, 244))).toBe(true);
		expect(r.residuals.some((res) => !res.isZero())).toBe(true);
	});

	it('noisy points still fit a line with 0 < R² < 1', () => {
		const r = linearRegression([
			pt(0, 1),
			pt(1, 2),
			pt(2, 2),
			pt(3, 4),
		]);
		expect(r.valid).toBe(true);
		expect(r.rSquaredDecimal as number).toBeGreaterThan(0.8);
		expect(r.rSquaredDecimal as number).toBeLessThan(1);
	});
});

describe('linearRegression — validity guard and R² edge cases', () => {
	it('fewer than 2 points -> invalid', () => {
		const r = linearRegression([pt(1, 3)]);
		expect(r.valid).toBe(false);
		expect(r.slope).toBeNull();
		expect(r.intercept).toBeNull();
		expect(r.rSquared).toBeNull();
		expect(r.reason).toContain('two points');
		const empty = linearRegression([]);
		expect(empty.valid).toBe(false);
	});

	it('constant x (vertical line of points) -> invalid', () => {
		const r = linearRegression([pt(2, 1), pt(2, 5), pt(2, 9)]);
		expect(r.valid).toBe(false);
		expect(r.slope).toBeNull();
		expect(r.reason).toContain('x values are equal');
	});

	it('all y equal -> slope 0, R² is null (not fabricated)', () => {
		const r = linearRegression([pt(1, 4), pt(2, 4), pt(3, 4)]);
		expect(r.valid).toBe(true);
		expect(r.slope?.isZero()).toBe(true);
		expect(r.intercept?.equals(new Fraction(4))).toBe(true);
		expect(r.rSquared).toBeNull();
		expect(r.rSquaredDecimal).toBeNull();
	});

	it('isValidRegression mirrors the guard', () => {
		expect(isValidRegression([pt(1, 3), pt(3, 7)])).toBe(true);
		expect(isValidRegression([pt(1, 3)])).toBe(false);
		expect(isValidRegression([pt(2, 1), pt(2, 5)])).toBe(false);
		expect(isValidRegression([])).toBe(false);
	});

	it('non-finite number input -> invalid, not a throw', () => {
		const r = linearRegression([
			{ x: 1, y: 3 },
			{ x: Number.NaN, y: 7 },
		]);
		expect(r.valid).toBe(false);
	});
});

describe('regressionPredict', () => {
	it('predicts on the fitted line', () => {
		const r = linearRegression([pt(1, 3), pt(3, 7), pt(5, 11)]);
		expect(regressionPredict(r, 7)?.equals(new Fraction(15))).toBe(true);
	});

	it('returns null for an invalid fit', () => {
		const r = linearRegression([pt(1, 3)]);
		expect(regressionPredict(r, 7)).toBeNull();
	});
});
