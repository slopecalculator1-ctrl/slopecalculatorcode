import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
pipeFromDropLength,
	pipeGuidanceCalc,
	pipeGuidanceInPerFoot,
} from '../../src/lib/calculators/conversions.js';

describe('pipeFromDropLength', () => {
	it('10 in over 40 ft -> 2.08%, 1.19°, 0.25 in/ft', () => {
		const out = pipeFromDropLength(new Fraction(10), new Fraction(40));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('2.08%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('1.19°');
		expect(out.details.find((d) => d.label === 'Fall per foot')?.value).toBe('0.25 in/ft');
	});
	it('zero length -> error', () => {
		const out = pipeFromDropLength(new Fraction(10), new Fraction(0));
		expect('error' in out).toBe(true);
	});
});

describe('pipeGuidanceCalc', () => {
	it('3 in pipe over 40 ft -> 10 in drop at 1/4 in/ft', () => {
		const out = pipeGuidanceCalc(3, new Fraction(40));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('10 in');
	});
	it('4 in pipe over 100 ft -> 12.5 in drop at 1/8 in/ft', () => {
		const out = pipeGuidanceCalc(4, new Fraction(100));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('12.5 in');
	});
	it('guidance by diameter: <=3 -> 1/4, 4-6 -> 1/8, >=8 -> 1/16', () => {
		const out = pipeGuidanceInPerFoot(2);
		expect(out.equals(new Fraction(1, 4))).toBe(true);
		expect(pipeGuidanceInPerFoot(6).equals(new Fraction(1, 8))).toBe(true);
		expect(pipeGuidanceInPerFoot(8).equals(new Fraction(1, 16))).toBe(true);
	});
});
