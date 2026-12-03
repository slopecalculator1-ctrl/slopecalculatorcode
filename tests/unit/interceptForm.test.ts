import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	parseEquation,
	parsedEquationToLine,
} from '../../src/lib/math/equation.js';
import { parseNumber } from '../../src/lib/math/parse.js';
import {
	interceptStepsFromSlopeIntercept,
	interceptStepsFromSlopePoint,
	interceptStepsFromTwoPoints,
	interceptStepsFromParsed,
	yInterceptStepsFromParsed,
} from '../../src/lib/calculators/interceptForm.js';
import type { Point, Step } from '../../src/lib/math/types.js';

function pt(x: number, y: number): Point {
	return { x: new Fraction(x), y: new Fraction(y) };
}

function lastResult(steps: Step[]): string | undefined {
	return steps[steps.length - 1].result;
}

describe('interceptStepsFromSlopeIntercept', () => {
	it('slope 3, b = 1 gives y = 3x + 1 with x-intercept −1/3', () => {
		const steps = interceptStepsFromSlopeIntercept(new Fraction(3), new Fraction(1));
		expect(lastResult(steps)).toBe('y = 3x + 1');
		expect(steps[3].result).toBe('x-intercept = −1/3');
		expect(steps[0].result).toBe('m = 3, b = 1');
	});

	it('horizontal line m = 0, b = 5 has no x-intercept', () => {
		const steps = interceptStepsFromSlopeIntercept(new Fraction(0), new Fraction(5));
		expect(lastResult(steps)).toBe('y = 5');
		expect(steps[3].result).toBe('No x-intercept');
	});

	it('the line y = 0 has infinitely many x-intercepts', () => {
		const steps = interceptStepsFromSlopeIntercept(new Fraction(0), new Fraction(0));
		expect(lastResult(steps)).toBe('y = 0');
		expect(steps[3].result).toBe('Infinitely many x-intercepts');
	});
});

describe('interceptStepsFromSlopePoint', () => {
	it('slope 3 through (2, 7) gives b = 1 and y = 3x + 1', () => {
		const steps = interceptStepsFromSlopePoint(new Fraction(3), pt(2, 7));
		expect(steps[1].result).toBe('b = 1');
		expect(steps[1].substitution).toBe('b = 7 − 3 × 2 = 7 − 6 = 1');
		expect(lastResult(steps)).toBe('y = 3x + 1');
	});

	it('slope −1/2 through (−2, 4) gives b = 3 and y = −0.5x + 3', () => {
		const steps = interceptStepsFromSlopePoint(new Fraction(-1, 2), pt(-2, 4));
		expect(steps[1].result).toBe('b = 3');
		expect(lastResult(steps)).toBe('y = −0.5x + 3');
	});
});

describe('interceptStepsFromTwoPoints', () => {
	it('(2, 7) and (0, 1) give y = 3x + 1', () => {
		const steps = interceptStepsFromTwoPoints(pt(2, 7), pt(0, 1));
		expect(lastResult(steps)).toBe('y = 3x + 1');
	});

	it('vertical points report no slope-intercept form', () => {
		const steps = interceptStepsFromTwoPoints(pt(3, 1), pt(3, 8));
		expect(lastResult(steps)).toBe('No slope-intercept form');
	});

	it('identical points report no unique line', () => {
		const steps = interceptStepsFromTwoPoints(pt(2, 3), pt(2, 3));
		expect(lastResult(steps)).toBe('No unique line');
	});
});

describe('interceptStepsFromParsed', () => {
	it('2x + 4y = 12 gives y = −0.5x + 3', () => {
		const parsed = parseEquation('2x + 4y = 12');
		expect(parsed.ok).toBe(true);
		const line = parsed.ok ? parsedEquationToLine(parsed.equation) : null;
		expect(line?.slopeIntercept).toBe('y = −0.5x + 3');
		const steps = parsed.ok
			? interceptStepsFromParsed(parsed.equation, line)
			: [];
		expect(steps[1].result).toBe('m = −1/2, b = 3');
		expect(lastResult(steps)).toBe('y = −0.5x + 3');
	});

	it('2x = 8 is vertical and has no slope-intercept form', () => {
		const parsed = parseEquation('2x = 8');
		expect(parsed.ok).toBe(true);
		const line = parsed.ok ? parsedEquationToLine(parsed.equation) : null;
		expect(line?.standard).toBe('x = 4');
		const steps = parsed.ok
			? interceptStepsFromParsed(parsed.equation, line)
			: [];
		expect(lastResult(steps)).toBe('No slope-intercept form');
	});

	it('0x + 0y = 0 and 0x + 0y = 5 have no unique line', () => {
		for (const raw of ['0x + 0y = 0', '0x + 0y = 5']) {
			const parsed = parseEquation(raw);
			expect(parsed.ok).toBe(true);
			const line = parsed.ok ? parsedEquationToLine(parsed.equation) : null;
			expect(line).toBeNull();
			const steps = parsed.ok
				? interceptStepsFromParsed(parsed.equation, line)
				: [];
			expect(lastResult(steps)).toBe('No unique line');
		}
	});
});

describe('yInterceptStepsFromParsed', () => {
	it('2x + 4y = 12 has y-intercept 3', () => {
		const parsed = parseEquation('2x + 4y = 12');
		expect(parsed.ok).toBe(true);
		const line = parsed.ok ? parsedEquationToLine(parsed.equation) : null;
		const steps = parsed.ok
			? yInterceptStepsFromParsed(parsed.equation, line)
			: [];
		expect(steps[1].result).toBe('b = 3');
		expect(lastResult(steps)).toBe('y-intercept = 3');
	});

	it('x = 4 has no y-intercept', () => {
		const parsed = parseEquation('x = 4');
		expect(parsed.ok).toBe(true);
		const line = parsed.ok ? parsedEquationToLine(parsed.equation) : null;
		const steps = parsed.ok
			? yInterceptStepsFromParsed(parsed.equation, line)
			: [];
		expect(lastResult(steps)).toBe('No y-intercept');
	});
});

describe('input validation (§29 matrix)', () => {
	it('a fraction with a zero denominator is a validation error', () => {
		const parsed = parseNumber('1/0');
		expect(parsed.ok).toBe(false);
		if (!parsed.ok) {
			expect(parsed.error.code).toBe('zero-denominator');
			expect(parsed.error.message).toBe(
				'The denominator of a fraction cannot be zero.',
			);
		}
	});

	it('empty input is an incomplete state', () => {
		const parsed = parseNumber('');
		expect(parsed.ok).toBe(false);
		if (!parsed.ok) expect(parsed.error.code).toBe('empty');
	});

	it('non-numeric input is a validation error', () => {
		const parsed = parseNumber('abc');
		expect(parsed.ok).toBe(false);
		if (!parsed.ok) {
			expect(parsed.error.code).toBe('invalid');
			expect(parsed.error.message).toBe('Enter a valid numerical value.');
		}
	});
});
