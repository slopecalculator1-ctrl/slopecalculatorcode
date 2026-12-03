import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
metricCalc,
	metricToMeters,
} from '../../src/lib/calculators/conversions.js';

describe('metricToMeters', () => {
	it('80 mm -> 0.08 m', () => {
		const out = metricToMeters(new Fraction(80), 'mm');
		expect(out.equals(new Fraction(2, 25))).toBe(true);
	});
	it('150 cm -> 1.5 m', () => {
		const out = metricToMeters(new Fraction(150), 'cm');
		expect(out.equals(new Fraction(3, 2))).toBe(true);
	});
});

describe('metricCalc', () => {
	it('0.5 m over 10 m -> 5%, 2.86°, 50 mm/m', () => {
		const out = metricCalc(new Fraction('0.5'), new Fraction(10));
		expect(out.primaryValue).toBe('5%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('2.86°');
		expect(out.details.find((d) => d.label === 'Millimetres per metre')?.value).toBe('50 mm/m');
	});
	it('0.08 m over 4 m -> 2%, 1.15°, 20 mm/m', () => {
		const out = metricCalc(new Fraction('0.08'), new Fraction(4));
		expect(out.primaryValue).toBe('2%');
		expect(out.details.find((d) => d.label === 'Millimetres per metre')?.value).toBe('20 mm/m');
	});
	it('vertical (run 0) -> Undefined', () => {
		const out = metricCalc(new Fraction(1), new Fraction(0));
		expect(out.primaryValue).toBe('Undefined');
	});
});
