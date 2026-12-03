import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
heightDistance,
	heightFromGrade,
} from '../../src/lib/calculators/conversions.js';

describe('heightDistance', () => {
	it('300 m over 2,000 m -> 15%, 8.53°, length 2,022.37 m', () => {
		const out = heightDistance(new Fraction(300), new Fraction(2000));
		expect(out.primaryValue).toBe('15%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('8.53°');
		expect(out.details.find((d) => d.label === 'Slope length')?.value).toBe('2022.37');
	});
	it('15 m over 100 m -> 15%, length 101.12 m', () => {
		const out = heightDistance(new Fraction(15), new Fraction(100));
		expect(out.details.find((d) => d.label === 'Slope length')?.value).toBe('101.12');
	});
});

describe('heightFromGrade', () => {
	it('15% over 2,000 m -> height 300 m', () => {
		const out = heightFromGrade(new Fraction(15), new Fraction(2000));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.details.find((d) => d.label === 'Slope length')?.value).toBe('2022.37');
		expect(out.steps[1].result).toBe('Height change: 300');
	});
	it('zero distance -> error', () => {
		const out = heightFromGrade(new Fraction(15), new Fraction(0));
		expect('error' in out).toBe(true);
	});
});
