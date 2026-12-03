/**
 * rateOfChange.test.ts — unit tests for the average rate of change page
 * view model (P10, §29 rows).
 *
 * The engines themselves (functionParser.ts, rate.ts) are tested in
 * functionParser.test.ts and rate.test.ts; these tests cover the page
 * layer: the two modes, the view model, and the worked steps.
 */
import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	buildRateViewModel,
	computeFunctionRate,
	computeTwoPointRate,
	formatRateValue,
	rateStepsFunction,
	rateStepsTwoPoints,
} from '../../src/lib/calculators/rateOfChangeCalculator.js';

describe('computeTwoPointRate', () => {
	it('(0,3),(4,11) -> average rate 2, exact', () => {
		const result = computeTwoPointRate(
			new Fraction(0),
			new Fraction(3),
			new Fraction(4),
			new Fraction(11),
		);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.result.slope?.equals(new Fraction(2))).toBe(true);
		expect(result.result.kind).toBe('positive');
	});

	it('fractional rate stays exact: (1,2),(5,5) -> 3/4', () => {
		const result = computeTwoPointRate(
			new Fraction(1),
			new Fraction(2),
			new Fraction(5),
			new Fraction(5),
		);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.result.slope?.equals(new Fraction(3, 4))).toBe(true);
	});

	it('equal endpoints -> invalid (§29)', () => {
		const result = computeTwoPointRate(
			new Fraction(2),
			new Fraction(3),
			new Fraction(2),
			new Fraction(3),
		);
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.message).toBe('The interval endpoints must be different.');
	});

	it('equal x with different f values -> invalid (same endpoint)', () => {
		const result = computeTwoPointRate(
			new Fraction(2),
			new Fraction(3),
			new Fraction(2),
			new Fraction(9),
		);
		expect(result.ok).toBe(false);
	});
});

describe('computeFunctionRate (§29 / P10 examples)', () => {
	it('f(x) = x^2 over [1, 3] -> 4', () => {
		const result = computeFunctionRate('x^2', 1, 3);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.value).toBe(4);
		expect(result.fa).toBe(1);
		expect(result.fb).toBe(9);
	});

	it('f(x) = 2x + 3 over [0, 4] -> 2 (linear = constant rate)', () => {
		const result = computeFunctionRate('2x+3', 0, 4);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.value).toBe(2);
		expect(result.fa).toBe(3);
		expect(result.fb).toBe(11);
	});

	it('accepts an f(x) = prefix', () => {
		const result = computeFunctionRate('f(x) = x^2', 1, 3);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.value).toBe(4);
	});

	it('equal endpoints -> invalid (§29)', () => {
		const result = computeFunctionRate('x^2', 2, 2);
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.message).toBe('The interval endpoints must be different.');
	});

	it('function undefined at an endpoint -> invalid', () => {
		const left = computeFunctionRate('1/x', 0, 2);
		expect(left.ok).toBe(false);
		if (left.ok) return;
		expect(left.message).toBe(
			'The function is undefined at one or both interval endpoints.',
		);
		const right = computeFunctionRate('sqrt(x)', -1, 4);
		expect(right.ok).toBe(false);
		if (right.ok) return;
		expect(right.message).toBe(
			'The function is undefined at one or both interval endpoints.',
		);
	});

	it('unknown function is rejected, never evaluated', () => {
		const result = computeFunctionRate('evil(x)', 0, 1);
		expect(result.ok).toBe(false);
		if (result.ok) return;
		expect(result.message).toContain('Unknown function');
	});

	it('transcendental functions work: sin(x) over [0, pi]', () => {
		const result = computeFunctionRate('sin(x)', 0, Math.PI);
		expect(result.ok).toBe(true);
		if (!result.ok) return;
		expect(result.value).toBeCloseTo(0, 10);
	});
});

describe('buildRateViewModel', () => {
	it('function mode default example -> rate 4 with samples + endpoints', () => {
		const model = buildRateViewModel(
			'function',
			{ x1: '', y1: '', x2: '', y2: '' },
			{ fn: 'x^2', a: '1', b: '3' },
		);
		expect(model.ok).toBe(true);
		if (!model.ok) return;
		expect(model.rate).toBe(4);
		expect(model.fa).toBe(1);
		expect(model.fb).toBe(9);
		expect(model.deltaX).toBe(2);
		expect(model.deltaY).toBe(8);
		expect(model.endpoints).toEqual([
			{ x: 1, y: 1 },
			{ x: 3, y: 9 },
		]);
		expect(model.samples).not.toBeNull();
		expect(model.samples?.length).toBe(241);
		expect(model.fnSource).toBe('x^2');
	});

	it('function mode: samples break at discontinuities (1/x)', () => {
		const model = buildRateViewModel(
			'function',
			{ x1: '', y1: '', x2: '', y2: '' },
			{ fn: '1/x', a: '-1', b: '1' },
		);
		expect(model.ok).toBe(true);
		if (!model.ok) return;
		// x = 0 is sampled and marked as a gap, never joined across.
		expect(model.samples?.some((s) => s.x === 0 && s.y === null)).toBe(true);
	});

	it('two-points mode -> exact rate 2', () => {
		const model = buildRateViewModel(
			'two-points',
			{ x1: '0', y1: '3', x2: '4', y2: '11' },
			{ fn: '', a: '', b: '' },
		);
		expect(model.ok).toBe(true);
		if (!model.ok) return;
		expect(model.rate).toBe(2);
		expect(model.exact?.equals(new Fraction(2))).toBe(true);
		expect(model.samples).toBeNull();
	});

	it('empty function input -> incomplete/invalid state (§29)', () => {
		const model = buildRateViewModel(
			'function',
			{ x1: '', y1: '', x2: '', y2: '' },
			{ fn: '', a: '1', b: '3' },
		);
		expect(model.ok).toBe(false);
		if (model.ok) return;
		expect(model.message).toContain('Enter a function');
	});

	it('empty endpoint -> invalid state', () => {
		const model = buildRateViewModel(
			'function',
			{ x1: '', y1: '', x2: '', y2: '' },
			{ fn: 'x^2', a: '', b: '3' },
		);
		expect(model.ok).toBe(false);
	});

	it('non-numeric endpoint -> validation error (§29)', () => {
		const model = buildRateViewModel(
			'function',
			{ x1: '', y1: '', x2: '', y2: '' },
			{ fn: 'x^2', a: 'abc', b: '3' },
		);
		expect(model.ok).toBe(false);
		if (model.ok) return;
		expect(model.message).toContain('Enter a valid numerical value.');
	});

	it('equal endpoints in the view model -> invalid (§29)', () => {
		const model = buildRateViewModel(
			'function',
			{ x1: '', y1: '', x2: '', y2: '' },
			{ fn: 'x^2', a: '2', b: '2' },
		);
		expect(model.ok).toBe(false);
		if (model.ok) return;
		expect(model.message).toBe('The interval endpoints must be different.');
	});
});

describe('rate steps', () => {
	it('function steps substitute (9 − 1) / (3 − 1) and state 4', () => {
		const steps = rateStepsFunction(
			'x^2',
			new Fraction(1),
			new Fraction(3),
			1,
			9,
			4,
		);
		expect(steps).toHaveLength(6);
		expect(steps[0]?.title).toBe('Step 1: Identify the function and the interval');
		const text = JSON.stringify(steps);
		expect(text).toContain('(9 − 1)');
		expect(text).toContain('Average rate of change = 4');
		expect(text).toContain('not the instantaneous rate');
	});

	it('two-points steps state the exact rate', () => {
		const computed = computeTwoPointRate(
			new Fraction(0),
			new Fraction(3),
			new Fraction(4),
			new Fraction(11),
		);
		expect(computed.ok).toBe(true);
		if (!computed.ok) return;
		const steps = rateStepsTwoPoints(
			new Fraction(0),
			new Fraction(3),
			new Fraction(4),
			new Fraction(11),
			computed.result,
		);
		expect(steps).toHaveLength(5);
		expect(JSON.stringify(steps)).toContain('Average rate of change = 2');
	});
});

describe('formatRateValue', () => {
	it('exact values print plainly, rounded values get ≈', () => {
		expect(formatRateValue(4)).toBe('4');
		expect(formatRateValue(1 / 3)).toBe('≈ 0.333333');
	});
});
