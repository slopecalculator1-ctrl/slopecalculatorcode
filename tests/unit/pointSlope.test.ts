import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	pointSlopeStepsFromPointSlope,
	pointSlopeStepsFromTwoPoints,
} from '../../src/lib/calculators/pointSlope.js';
import type { Point, Step } from '../../src/lib/math/types.js';

function pt(x: number, y: number): Point {
	return { x: new Fraction(x), y: new Fraction(y) };
}

function lastResult(steps: Step[]): string | undefined {
	return steps[steps.length - 1].result;
}

describe('pointSlopeStepsFromPointSlope', () => {
	it('(2, 5) with m = 3 gives y − 5 = 3(x − 2) and y = 3x − 1', () => {
		const steps = pointSlopeStepsFromPointSlope(new Fraction(3), pt(2, 5));
		expect(steps[2].substitution).toBe('y − 5 = 3(x − 2)');
		expect(steps[3].result).toBe('y = 3x − 1');
		expect(lastResult(steps)).toBe('y − 5 = 3(x − 2)');
	});

	it('(−2, 4) with m = −1/2 gives y − 4 = −0.5(x + 2) and y = −0.5x + 3', () => {
		const steps = pointSlopeStepsFromPointSlope(new Fraction(-1, 2), pt(-2, 4));
		expect(steps[2].substitution).toBe('y − 4 = −0.5(x + 2)');
		expect(steps[3].result).toBe('y = −0.5x + 3');
		expect(lastResult(steps)).toBe('y − 4 = −0.5(x + 2)');
	});

	it('a horizontal line through (0, 4) with m = 0 gives y = 4', () => {
		const steps = pointSlopeStepsFromPointSlope(new Fraction(0), pt(0, 4));
		expect(steps[3].result).toBe('y = 4');
	});
});

describe('pointSlopeStepsFromTwoPoints', () => {
	it('(2, 5) and (3, 8) give y − 5 = 3(x − 2) and y = 3x − 1', () => {
		const steps = pointSlopeStepsFromTwoPoints(pt(2, 5), pt(3, 8));
		expect(steps[steps.length - 3].result).toBe('y − 5 = 3(x − 2)');
		expect(steps[steps.length - 2].result).toBe('y = 3x − 1');
		expect(lastResult(steps)).toBe('y − 5 = 3(x − 2)');
	});

	it('(−2, 4) and (0, 3) give y − 4 = −0.5(x + 2)', () => {
		const steps = pointSlopeStepsFromTwoPoints(pt(-2, 4), pt(0, 3));
		expect(steps[steps.length - 3].result).toBe('y − 4 = −0.5(x + 2)');
		expect(steps[steps.length - 2].result).toBe('y = −0.5x + 3');
	});

	it('vertical points report no point-slope form', () => {
		const steps = pointSlopeStepsFromTwoPoints(pt(3, 1), pt(3, 8));
		expect(lastResult(steps)).toBe('No point-slope form');
	});

	it('identical points report no unique line', () => {
		const steps = pointSlopeStepsFromTwoPoints(pt(2, 3), pt(2, 3));
		expect(lastResult(steps)).toBe('No unique line');
	});
});
