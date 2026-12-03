import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import { averageRateOfChange } from '../../src/lib/math/rate.js';

describe('averageRateOfChange', () => {
	it('f(x) = x² over [1, 3] -> 4', () => {
		const r = averageRateOfChange('x^2', new Fraction(1), new Fraction(3));
		expect(r.ok).toBe(true);
		if (r.ok) expect(r.value.equals(new Fraction(4))).toBe(true);
	});

	it('f(x) = x² (Unicode superscript) over [1, 3] -> 4', () => {
		const r = averageRateOfChange('x²', new Fraction(1), new Fraction(3));
		expect(r.ok).toBe(true);
		if (r.ok) expect(r.value.equals(new Fraction(4))).toBe(true);
	});

	it('f(x) = 2x + 3 over [0, 4] -> 2', () => {
		const r = averageRateOfChange('2x + 3', new Fraction(0), new Fraction(4));
		expect(r.ok).toBe(true);
		if (r.ok) expect(r.value.equals(new Fraction(2))).toBe(true);
	});

	it('f(x) = x*x over [1, 3] -> 4', () => {
		const r = averageRateOfChange('x*x', new Fraction(1), new Fraction(3));
		expect(r.ok).toBe(true);
		if (r.ok) expect(r.value.equals(new Fraction(4))).toBe(true);
	});

	it('equal endpoints -> invalid error', () => {
		const r = averageRateOfChange('x^2', new Fraction(2), new Fraction(2));
		expect(r.ok).toBe(false);
		if (!r.ok) {
			expect(r.error.code).toBe('invalid');
			expect(r.error.message).toBe(
				'The interval endpoints must be different.',
			);
		}
	});

	it('f undefined at an endpoint ("1/(x-1)" over [0, 1]) -> invalid error', () => {
		const r = averageRateOfChange(
			'1/(x-1)',
			new Fraction(0),
			new Fraction(1),
		);
		expect(r.ok).toBe(false);
		if (!r.ok) {
			expect(r.error.code).toBe('invalid');
			expect(r.error.message).toBe(
				'The function is undefined at one or both interval endpoints.',
			);
		}
	});

	it('invalid expression "2x +" -> invalid error', () => {
		const r = averageRateOfChange('2x +', new Fraction(0), new Fraction(1));
		expect(r.ok).toBe(false);
		if (!r.ok) {
			expect(r.error.code).toBe('invalid');
			expect(r.error.message).toBe(
				'Enter a valid function, for example f(x) = x².',
			);
		}
	});

	it('accepts an "f(x) = ..." prefix', () => {
		const r = averageRateOfChange(
			'f(x) = x^2',
			new Fraction(1),
			new Fraction(3),
		);
		expect(r.ok).toBe(true);
		if (r.ok) expect(r.value.equals(new Fraction(4))).toBe(true);
	});

	it('supports implicit multiplication "2(x+1)"', () => {
		const r = averageRateOfChange('2(x+1)', new Fraction(0), new Fraction(2));
		expect(r.ok).toBe(true);
		if (r.ok) expect(r.value.equals(new Fraction(2))).toBe(true);
	});
});
