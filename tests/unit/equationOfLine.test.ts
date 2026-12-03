import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	equationStepsFromPointSlope,
	equationStepsFromTwoPoints,
	generalForm,
	generalFormRaw,
} from '../../src/lib/calculators/equationOfLine.js';
import type { Point, Step } from '../../src/lib/math/types.js';

function pt(x: number, y: number): Point {
	return { x: new Fraction(x), y: new Fraction(y) };
}

function lastResult(steps: Step[]): string | undefined {
	return steps[steps.length - 1].result;
}

describe('generalForm', () => {
	it('(1, 3) and (4, 9) give 2x − y = −1', () => {
		expect(generalForm(pt(1, 3), pt(4, 9))).toBe('2x − y = −1');
	});

	it('the raw form for (1, 3) and (4, 9) is −6x + 3y = 3', () => {
		expect(generalFormRaw(pt(1, 3), pt(4, 9))).toBe('−6x + 3y = 3');
	});

	it('a vertical line (4, 1) and (4, 7) gives x = 4', () => {
		expect(generalForm(pt(4, 1), pt(4, 7))).toBe('x = 4');
	});

	it('a horizontal line (0, 5) and (3, 5) gives y = 5', () => {
		expect(generalForm(pt(0, 5), pt(3, 5))).toBe('y = 5');
	});

	it('fractional coordinates scale to integers: (1/2, 3) and (4, 9)', () => {
		const a: Point = { x: new Fraction(1, 2), y: new Fraction(3) };
		expect(generalForm(a, pt(4, 9))).toBe('12x − 7y = −15');
		expect(generalFormRaw(a, pt(4, 9))).toBeNull();
	});

	it('identical points give no form', () => {
		expect(generalForm(pt(2, 3), pt(2, 3))).toBe('—');
		expect(generalFormRaw(pt(2, 3), pt(2, 3))).toBeNull();
	});
});

describe('equationStepsFromTwoPoints', () => {
	it('(1, 3) and (4, 9) give m = 2, b = 1, y = 2x + 1, y − 3 = 2(x − 1), 2x − y = −1', () => {
		const steps = equationStepsFromTwoPoints(pt(1, 3), pt(4, 9));
		const results = steps.map((s) => s.result);
		expect(results).toContain('m = 2');
		expect(results).toContain('b = 1');
		expect(results).toContain('y = 2x + 1');
		expect(results).toContain('y − 3 = 2(x − 1)');
		expect(results).toContain('2x − y = −1');
		expect(lastResult(steps)).toBe('y = 2x + 1');
	});

	it('vertical points (4, 1) and (4, 7) give x = 4', () => {
		const steps = equationStepsFromTwoPoints(pt(4, 1), pt(4, 7));
		expect(lastResult(steps)).toBe('x = 4');
	});

	it('horizontal points (0, 5) and (3, 5) give y = 5', () => {
		const steps = equationStepsFromTwoPoints(pt(0, 5), pt(3, 5));
		expect(lastResult(steps)).toBe('y = 5');
	});

	it('identical points report no unique line', () => {
		const steps = equationStepsFromTwoPoints(pt(2, 3), pt(2, 3));
		expect(lastResult(steps)).toBe('No unique line');
	});
});

describe('equationStepsFromPointSlope', () => {
	it('slope 2 through (1, 3) gives y = 2x + 1 and 2x − y = −1', () => {
		const steps = equationStepsFromPointSlope(new Fraction(2), pt(1, 3));
		const results = steps.map((s) => s.result);
		expect(results).toContain('b = 1');
		expect(results).toContain('y = 2x + 1');
		expect(results).toContain('y − 3 = 2(x − 1)');
		expect(results).toContain('2x − y = −1');
		expect(lastResult(steps)).toBe('y = 2x + 1');
	});
});
