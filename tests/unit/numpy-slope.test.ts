import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import type { Point } from '../../src/lib/math/types.js';
import {
	computeNumpyData,
	computeNumpyTwoPoints,
	parsePointsText,
} from '../../src/lib/calculators/numpySlopeCalculator.js';

function pt(x: number, y: number): Point {
	return {
		x: Fraction.fromDecimalString(String(x)),
		y: Fraction.fromDecimalString(String(y)),
	};
}

const DEFAULT_POINTS = [
	pt(1, 1.9),
	pt(2, 4.1),
	pt(3, 5.8),
	pt(4, 8.2),
	pt(5, 9.9),
];

describe('parsePointsText', () => {
	it('parses "x, y" lines and skips blank lines', () => {
		const parsed = parsePointsText('1, 1.9\n2, 4.1\n\n3, 5.8');
		expect(parsed.ok).toBe(true);
		if (!parsed.ok) return;
		expect(parsed.points).toHaveLength(3);
		expect(parsed.points[0].x.toNumber()).toBe(1);
		expect(parsed.points[0].y.toNumber()).toBe(1.9);
	});

	it('accepts fractions', () => {
		const parsed = parsePointsText('1/2, 3/4');
		expect(parsed.ok).toBe(true);
	});

	it('rejects a line without a comma', () => {
		const parsed = parsePointsText('1 1.9\n2, 4.1');
		expect(parsed.ok).toBe(false);
		if (parsed.ok) return;
		expect(parsed.message).toContain('Line 1');
	});

	it('rejects non-numeric values', () => {
		const parsed = parsePointsText('1, abc');
		expect(parsed.ok).toBe(false);
	});

	it('rejects empty input', () => {
		const parsed = parsePointsText('   \n  ');
		expect(parsed.ok).toBe(false);
	});
});

describe('computeNumpyData — matches np.polyfit', () => {
	it('default data -> slope 2.01, intercept -0.05, R² ≈ 0.9974 (verified against real NumPy)', () => {
		const outcome = computeNumpyData(DEFAULT_POINTS);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		const { result } = outcome.result;
		expect(result.slopeDecimal).toBeCloseTo(2.01, 10);
		expect(result.interceptDecimal).toBeCloseTo(-0.05, 10);
		expect(result.rSquaredDecimal).toBeCloseTo(0.9974, 4);
		expect(result.slope?.equals(new Fraction(201, 100))).toBe(true);
		expect(result.intercept?.equals(new Fraction(-1, 20))).toBe(true);
	});

	it('generated code uses the same numbers and matches the result', () => {
		const outcome = computeNumpyData(DEFAULT_POINTS);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		const { code } = outcome.result;
		expect(code).toContain('import numpy as np');
		expect(code).toContain('np.polyfit(x, y, 1)');
		expect(code).toContain('x = np.array([1, 2, 3, 4, 5])');
		expect(code).toContain('y = np.array([1.9, 4.1, 5.8, 8.2, 9.9])');
		expect(code).toContain('# Slope: 2.01');
		expect(code).toContain('# Intercept: -0.05');
	});

	it('constant x -> not ok', () => {
		const outcome = computeNumpyData([pt(2, 1), pt(2, 5)]);
		expect(outcome.ok).toBe(false);
	});

	it('all y equal -> R² null', () => {
		const outcome = computeNumpyData([pt(1, 4), pt(2, 4), pt(3, 4)]);
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.result.rSquared).toBeNull();
	});
});

describe('computeNumpyTwoPoints', () => {
	it('(1,2),(4,8) -> slope 2, intercept 0, R² = 1', () => {
		const outcome = computeNumpyTwoPoints(pt(1, 2), pt(4, 8));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.result.slope?.equals(new Fraction(2))).toBe(true);
		expect(outcome.result.result.intercept?.isZero()).toBe(true);
		expect(outcome.result.result.rSquared?.equals(new Fraction(1))).toBe(true);
		expect(outcome.result.code).toContain('np.polyfit(x, y, 1)');
	});

	it('identical points -> not ok', () => {
		const outcome = computeNumpyTwoPoints(pt(2, 3), pt(2, 3));
		expect(outcome.ok).toBe(false);
	});

	it('vertical points -> not ok (undefined slope)', () => {
		const outcome = computeNumpyTwoPoints(pt(3, 1), pt(3, 8));
		expect(outcome.ok).toBe(false);
	});
});
