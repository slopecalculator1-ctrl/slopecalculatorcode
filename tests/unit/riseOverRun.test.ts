import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	computeFindRise,
	computeFindRun,
	computeFindSlope,
} from '../../src/lib/calculators/riseOverRun.js';

describe('computeFindSlope', () => {
	it('rise 6 / run 8 -> 3/4', () => {
		const outcome = computeFindSlope(new Fraction(6), new Fraction(8));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.slope?.equals(new Fraction(3, 4))).toBe(true);
	});

	it('run 0 -> no finite slope', () => {
		const outcome = computeFindSlope(new Fraction(7), new Fraction(0));
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toContain('horizontal change is zero');
	});

	it('rise 0 and run 0 -> no unique direction', () => {
		const outcome = computeFindSlope(new Fraction(0), new Fraction(0));
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toContain('no unique direction');
	});

	it('zero rise with nonzero run -> slope 0', () => {
		const outcome = computeFindSlope(new Fraction(0), new Fraction(5));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.slope?.equals(new Fraction(0))).toBe(true);
	});

	it('negative rise -> negative slope', () => {
		const outcome = computeFindSlope(new Fraction(-6), new Fraction(8));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.slope?.equals(new Fraction(-3, 4))).toBe(true);
	});
});

describe('computeFindRise', () => {
	it('slope 2, run 5 -> rise 10', () => {
		const outcome = computeFindRise(new Fraction(2), new Fraction(5));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.rise?.equals(new Fraction(10))).toBe(true);
	});

	it('slope -1/2, run 4 -> rise -2', () => {
		const outcome = computeFindRise(new Fraction(-1, 2), new Fraction(4));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.rise?.equals(new Fraction(-2))).toBe(true);
	});

	it('run 0 -> rise 0 with a no-direction note', () => {
		const outcome = computeFindRise(new Fraction(2), new Fraction(0));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.rise?.equals(new Fraction(0))).toBe(true);
		expect(outcome.result.note).toContain('does not determine a unique direction');
	});
});

describe('computeFindRun', () => {
	it('rise 12, slope 3 -> run 4', () => {
		const outcome = computeFindRun(new Fraction(12), new Fraction(3));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.run?.equals(new Fraction(4))).toBe(true);
	});

	it('slope 0 and rise 0 -> run undetermined (never a zero-run answer)', () => {
		const outcome = computeFindRun(new Fraction(0), new Fraction(0));
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toContain('undetermined');
	});

	it('slope 0 and rise nonzero -> no valid finite run', () => {
		const outcome = computeFindRun(new Fraction(5), new Fraction(0));
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toContain('no valid finite run');
	});

	it('rise 0 and nonzero slope -> no valid finite run', () => {
		const outcome = computeFindRun(new Fraction(0), new Fraction(2));
		expect(outcome.ok).toBe(false);
		if (outcome.ok) return;
		expect(outcome.message).toContain('no valid finite run');
	});

	it('rise -8, slope -2 -> run 4', () => {
		const outcome = computeFindRun(new Fraction(-8), new Fraction(-2));
		expect(outcome.ok).toBe(true);
		if (!outcome.ok) return;
		expect(outcome.result.run?.equals(new Fraction(4))).toBe(true);
	});
});
