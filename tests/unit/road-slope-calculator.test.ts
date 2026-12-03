import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
roadFromRiseRun,
	roadFromPercent,
} from '../../src/lib/calculators/conversions.js';

describe('roadFromRiseRun', () => {
	it('120 ft over 2,000 ft -> 6%, 3.43°, 316.8 ft/mi', () => {
		const out = roadFromRiseRun(new Fraction(120), new Fraction(2000));
		expect(out.primaryValue).toBe('6%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('3.43°');
		expect(out.details.find((d) => d.label === 'Rise per mile')?.value).toBe('316.8 ft/mi');
	});
	it('5 over 100 -> 5%, 264 ft/mi', () => {
		const out = roadFromRiseRun(new Fraction(5), new Fraction(100));
		expect(out.details.find((d) => d.label === 'Rise per mile')?.value).toBe('264 ft/mi');
	});
});

describe('roadFromPercent', () => {
	it('8% -> 4.57°, 422.4 ft/mi, ratio 1:12.5', () => {
		const out = roadFromPercent(new Fraction(8));
		expect(out.primaryValue).toBe('8%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('4.57°');
		expect(out.details.find((d) => d.label === 'Rise per mile')?.value).toBe('422.4 ft/mi');
		expect(out.details.find((d) => d.label === 'Ratio (1:N)')?.value).toBe('1:12.5');
	});
});
