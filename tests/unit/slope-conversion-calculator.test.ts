import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
conversionFromDegrees,
	conversionFromPercent,
	conversionFromRatioN,
	conversionFromDecimal,
	conversionFromInPerFoot,
} from '../../src/lib/calculators/conversions.js';

describe('conversionFromDegrees', () => {
	it('5° -> 8.75%, ratio 1:11.43, m = 0.0875', () => {
		const out = conversionFromDegrees(5);
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('8.75%');
		expect(out.details.find((d) => d.label === 'Ratio (1:N)')?.value).toBe('1:11.43');
		expect(out.details.find((d) => d.label === 'Decimal slope (m)')?.value).toBe('0.0875');
	});
	it('45° -> 100%, ratio 1:1', () => {
		const out = conversionFromDegrees(45);
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('100%');
		expect(out.details.find((d) => d.label === 'Ratio (1:N)')?.value).toBe('1:1');
	});
	it('90° -> error (vertical, nothing to convert)', () => {
		const out = conversionFromDegrees(90);
		expect('error' in out).toBe(true);
	});
});

describe('conversionFromPercent', () => {
	it('25% -> 14.04°, ratio 1:4', () => {
		const out = conversionFromPercent(new Fraction(25));
		expect(out.primaryValue).toBe('25%');
		expect(out.details.find((d) => d.label === 'Degrees')?.value).toBe('14.04°');
		expect(out.details.find((d) => d.label === 'Ratio (1:N)')?.value).toBe('1:4');
	});
	it('100% -> 45°', () => {
		const out = conversionFromPercent(new Fraction(100));
		expect(out.details.find((d) => d.label === 'Degrees')?.value).toBe('45°');
	});
});

describe('conversionFromRatioN', () => {
	it('1:12 -> 8.33%, 4.76°', () => {
		const out = conversionFromRatioN(new Fraction(12));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('8.33%');
		expect(out.details.find((d) => d.label === 'Degrees')?.value).toBe('4.76°');
	});
	it('1:0 -> error', () => {
		const out = conversionFromRatioN(new Fraction(0));
		expect('error' in out).toBe(true);
	});
});

describe('conversionFromDecimal / conversionFromInPerFoot', () => {
	it('m = 0.5 -> 50%, 26.57°', () => {
		const out = conversionFromDecimal(new Fraction('0.5'));
		expect(out.primaryValue).toBe('50%');
		expect(out.details.find((d) => d.label === 'Degrees')?.value).toBe('26.57°');
	});
	it('1/4 in/ft -> 2.08%, 1.19°', () => {
		const out = conversionFromInPerFoot(new Fraction(1, 4));
		expect(out.primaryValue).toBe('2.08%');
		expect(out.details.find((d) => d.label === 'Degrees')?.value).toBe('1.19°');
	});
});
