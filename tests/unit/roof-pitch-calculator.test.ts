import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
roofPitchCalc,
	roofRafter,
	roofPitchViews,
} from '../../src/lib/calculators/conversions.js';

describe('roofPitchCalc', () => {
	it('6/12 -> 26.57°, 50%, rafter factor 1.118', () => {
		const out = roofPitchCalc(new Fraction(6));
		expect(out.primaryValue).toBe('26.57°');
		expect(out.details.find((d) => d.label === 'Percent grade')?.value).toBe('50%');
		expect(out.details.find((d) => d.label === 'Rafter factor')?.value).toBe('1.118');
	});
	it('12/12 -> 45°, 100%, rafter factor 1.414', () => {
		const out = roofPitchCalc(new Fraction(12));
		expect(out.primaryValue).toBe('45°');
		expect(out.details.find((d) => d.label === 'Rafter factor')?.value).toBe('1.414');
	});
	it('3/12 -> 14.04°, 25%', () => {
		const out = roofPitchCalc(new Fraction(3));
		expect(out.primaryValue).toBe('14.04°');
		expect(out.details.find((d) => d.label === 'Percent grade')?.value).toBe('25%');
	});
});

describe('roofRafter', () => {
	it('7/12 over 16 ft -> rafter 18.52 ft, rise 9.33 ft', () => {
		const out = roofRafter(new Fraction(7), new Fraction(16));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('18.52 ft');
		expect(out.details.find((d) => d.label === 'Total rise')?.value).toBe('9.33 ft');
	});
	it('roofPitchViews(6): slope 1/2, factor sqrt(1.25)', () => {
		const out = roofPitchViews(new Fraction(6));
		expect(out.slope.equals(new Fraction(1, 2))).toBe(true);
		expect(out.rafterFactor).toBeCloseTo(Math.sqrt(1.25), 10);
	});
	it('zero run -> error', () => {
		const out = roofRafter(new Fraction(6), new Fraction(0));
		expect('error' in out).toBe(true);
	});
});
