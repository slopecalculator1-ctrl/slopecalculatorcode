import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import { parseNumber } from '../../src/lib/math/parse.js';
import {
	computeDecimalFromPercent,
	computePercentFromRiseRun,
	computePercentFromSlope,
	formatPercentDisplay,
} from '../../src/lib/calculators/slopePercentage.js';

describe('computePercentFromRiseRun', () => {
	it('rise 5 / run 20 -> 25% (slope 0.25)', () => {
		const outcome = computePercentFromRiseRun(new Fraction(5), new Fraction(20));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.percent.equals(new Fraction(25))).toBe(true);
		expect(outcome.result.slope.equals(new Fraction(1, 4))).toBe(true);
		expect(formatPercentDisplay(outcome.result.percent)).toBe('25%');
		expect(outcome.result.steps.length).toBeGreaterThanOrEqual(4);
	});

	it('run 0 -> validation error (undefined, not a number)', () => {
		const outcome = computePercentFromRiseRun(new Fraction(7), new Fraction(0));
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toContain('horizontal change is zero');
	});

	it('zero rise -> 0% when run is nonzero', () => {
		const outcome = computePercentFromRiseRun(new Fraction(0), new Fraction(20));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.percent.equals(new Fraction(0))).toBe(true);
	});

	it('negative rise -> negative percent', () => {
		const outcome = computePercentFromRiseRun(new Fraction(-4), new Fraction(10));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.percent.equals(new Fraction(-40))).toBe(true);
	});
});

describe('computePercentFromSlope', () => {
	it('slope -0.4 -> -40%', () => {
		const outcome = computePercentFromSlope(new Fraction(-2, 5), 'decimal');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.percent.equals(new Fraction(-40))).toBe(true);
		expect(formatPercentDisplay(outcome.result.percent)).toBe('−40%');
	});

	it('slope 1.5 (3/2) -> 150% (can exceed 100%)', () => {
		const outcome = computePercentFromSlope(new Fraction(3, 2), 'fractional');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.percent.equals(new Fraction(150))).toBe(true);
	});

	it('slope 0 -> 0%', () => {
		const outcome = computePercentFromSlope(new Fraction(0), 'decimal');
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.percent.equals(new Fraction(0))).toBe(true);
	});
});

describe('computeDecimalFromPercent', () => {
	it('25% -> decimal slope 0.25', () => {
		const outcome = computeDecimalFromPercent(new Fraction(25));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.slope.equals(new Fraction(1, 4))).toBe(true);
	});

	it('150% -> decimal slope 1.5', () => {
		const outcome = computeDecimalFromPercent(new Fraction(150));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.slope.equals(new Fraction(3, 2))).toBe(true);
	});
});

describe('input validation (§29 matrix rows)', () => {
	it('fraction with a zero denominator is a validation error', () => {
		const parsed = parseNumber('1/0');
		expect(parsed.ok).toBe(false);
		if (parsed.ok) return;
		expect(parsed.error.code).toBe('zero-denominator');
		expect(parsed.error.message).toBe(
			'The denominator of a fraction cannot be zero.',
		);
	});

	it('empty input is an incomplete state, not a number', () => {
		const parsed = parseNumber('');
		expect(parsed.ok).toBe(false);
		if (parsed.ok) return;
		expect(parsed.error.code).toBe('empty');
	});

	it('non-numeric input is a validation error', () => {
		const parsed = parseNumber('abc');
		expect(parsed.ok).toBe(false);
		if (parsed.ok) return;
		expect(parsed.error.code).toBe('invalid');
		expect(parsed.error.message).toBe('Enter a valid numerical value.');
	});
});
