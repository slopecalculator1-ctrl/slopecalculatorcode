import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import { slopeSteps } from '../../src/lib/math/steps.js';
import type { Point } from '../../src/lib/math/types.js';

function pt(x: number, y: number): Point {
	return { x: new Fraction(x), y: new Fraction(y) };
}

function joinedText(steps: ReturnType<typeof slopeSteps>): string {
	return steps
		.map((s) =>
			[s.title, s.formula, s.substitution, s.detail, s.result]
				.filter(Boolean)
				.join(' '),
		)
		.join(' ');
}

describe('slopeSteps', () => {
	it('(2, 3) and (6, 11): substitution uses the actual values, final result is 2', () => {
		const steps = slopeSteps(pt(2, 3), pt(6, 11));
		expect(steps).toHaveLength(6);
		const substitution = steps[2].substitution ?? '';
		expect(substitution).toContain('(11 − 3)');
		expect(substitution).toContain('(6 − 2)');
		expect(steps[1].formula).toBe('m = (y₂ − y₁) / (x₂ − x₁)');
		expect(steps[3].result).toBe('Rise = 8, Run = 4');
		expect(steps[5].result).toBe('m = 2');
	});

	it('a vertical case explains division by zero and an undefined slope', () => {
		const steps = slopeSteps(pt(3, 1), pt(3, 5));
		const text = joinedText(steps);
		expect(text).toContain('Division by zero');
		expect(text).toContain('undefined');
		expect(steps[3].result).toBe('Rise = 4, Run = 0');
		expect(steps[steps.length - 1].result).toBe('Slope is undefined');
	});

	it('identical points explain that there is no unique line', () => {
		const steps = slopeSteps(pt(2, 3), pt(2, 3));
		const text = joinedText(steps);
		expect(text).toContain('do not determine a unique line');
		expect(steps[steps.length - 1].result).toBe('No unique line');
	});

	it('a horizontal case ends in 0', () => {
		const steps = slopeSteps(pt(1, 4), pt(5, 4));
		expect(steps).toHaveLength(6);
		expect(steps[steps.length - 1].result).toBe('m = 0');
		expect(steps[3].result).toBe('Rise = 0, Run = 4');
	});

	it('a fractional slope shows the exact fraction and a decimal', () => {
		const steps = slopeSteps(pt(0, 0), pt(3, 1));
		expect(steps[steps.length - 1].result).toBe('m = 1/3 ≈ 0.333');
	});
});
