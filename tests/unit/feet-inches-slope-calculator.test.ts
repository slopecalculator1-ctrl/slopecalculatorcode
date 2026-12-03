import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
feetInchesCalc,
	feetInchesToInches,
	formatFeetInches,
} from '../../src/lib/calculators/conversions.js';

describe('feetInchesToInches', () => {
	it('2 ft 6 in -> 30 in', () => {
		const out = feetInchesToInches(new Fraction(2), new Fraction(6));
		expect(out.equals(new Fraction(30))).toBe(true);
	});
	it('25 ft 0 in -> 300 in', () => {
		const out = feetInchesToInches(new Fraction(25), new Fraction(0));
		expect(out.equals(new Fraction(300))).toBe(true);
	});
	it('fraction inches: 0 ft 3/4 in -> 3/4 in', () => {
		const out = feetInchesToInches(new Fraction(0), new Fraction(3, 4));
		expect(out.equals(new Fraction(3, 4))).toBe(true);
	});
});

describe('formatFeetInches', () => {
	it('30 in -> 2′ 6″', () => {
		const out = formatFeetInches(new Fraction(30));
		expect(out).toBe('2′ 6″');
	});
	it('129 in -> 10′ 9″', () => {
		const out = formatFeetInches(new Fraction(129));
		expect(out).toBe('10′ 9″');
	});
	it('3.75 in -> 3¾″', () => {
		const out = formatFeetInches(new Fraction('3.75'));
		expect(out).toBe('3¾″');
	});
});

describe('feetInchesCalc', () => {
	it('30 in over 300 in -> 10%, 5.71°', () => {
		const out = feetInchesCalc(new Fraction(30), new Fraction(300));
		expect(out.primaryValue).toBe('10%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('5.71°');
		expect(out.details.find((d) => d.label === 'Rise (total)')?.value).toBe("2′ 6″ (30 in)");
	});
	it('3.75 in over 48 in -> 7.81%, 4.47°', () => {
		const out = feetInchesCalc(new Fraction('3.75'), new Fraction(48));
		expect(out.primaryValue).toBe('7.81%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('4.47°');
	});
});
