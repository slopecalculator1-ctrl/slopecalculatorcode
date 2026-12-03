import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
landscapeFromRiseRun,
} from '../../src/lib/calculators/conversions.js';

describe('landscapeFromRiseRun', () => {
	it('5 ft over 25 ft -> 20%, 11.31°, 5:1 H:V', () => {
		const out = landscapeFromRiseRun(new Fraction(5), new Fraction(25));
		expect(out.primaryValue).toBe('20%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('11.31°');
		expect(out.details.find((d) => d.label === 'Ratio (H:V)')?.value).toBe('5:1');
	});
	it('2 ft over 100 ft -> 2%, 1.15°', () => {
		const out = landscapeFromRiseRun(new Fraction(2), new Fraction(100));
		expect(out.primaryValue).toBe('2%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('1.15°');
	});
	it('10 ft over 40 ft -> 25%, slope length 41.23', () => {
		const out = landscapeFromRiseRun(new Fraction(10), new Fraction(40));
		expect(out.primaryValue).toBe('25%');
		expect(out.details.find((d) => d.label === 'Slope length')?.value).toBe('41.23');
	});
});
