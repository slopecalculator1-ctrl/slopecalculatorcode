import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
gradeFromRiseRun,
	gradeFromPercent,
} from '../../src/lib/calculators/conversions.js';

describe('gradeFromRiseRun', () => {
	it('6/50 -> 12%, 6.84°', () => {
		const out = gradeFromRiseRun(new Fraction(6), new Fraction(50));
		expect(out.primaryValue).toBe('12%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('6.84°');
		expect(out.details.find((d) => d.label === 'Ratio (1:N)')?.value).toBe('1:8.33');
	});
	it('5/20 -> 25%, 14.04°', () => {
		const out = gradeFromRiseRun(new Fraction(5), new Fraction(20));
		expect(out.primaryValue).toBe('25%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('14.04°');
	});
	it('level (rise 0) -> 0%', () => {
		const out = gradeFromRiseRun(new Fraction(0), new Fraction(50));
		expect(out.primaryValue).toBe('0%');
	});
	it('vertical (run 0) -> Undefined', () => {
		const out = gradeFromRiseRun(new Fraction(5), new Fraction(0));
		expect(out.primaryValue).toBe('Undefined');
	});
});

describe('gradeFromPercent', () => {
	it('12% -> 6.84°, ratio 1:8.33, 12 ft per 100 ft', () => {
		const out = gradeFromPercent(new Fraction(12));
		expect(out.primaryValue).toBe('12%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('6.84°');
		expect(out.details.find((d) => d.label === 'Ratio (1:N)')?.value).toBe('1:8.33');
	});
	it('150% -> 56.31° (grades can exceed 100%)', () => {
		const out = gradeFromPercent(new Fraction(150));
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('56.31°');
	});
});
