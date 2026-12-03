import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
rampCalc,
} from '../../src/lib/calculators/conversions.js';

describe('rampCalc', () => {
	it('18 in over 240 in -> 7.5%, 4.29°, length 240.67', () => {
		const out = rampCalc(new Fraction(18), new Fraction(240));
		expect(out.primaryValue).toBe('7.5%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('4.29°');
		expect(out.details.find((d) => d.label === 'Ratio (1:N)')?.value).toBe('1:13.33');
		expect(out.details.find((d) => d.label === 'Ramp length')?.value).toBe('240.67');
	});
	it('12 in over 144 in -> 8.33%, 4.76°, length 144.5', () => {
		const out = rampCalc(new Fraction(12), new Fraction(144));
		expect(out.primaryValue).toBe('8.33%');
		expect(out.details.find((d) => d.label === 'Ramp length')?.value).toBe('144.5');
	});
	it('vertical (run 0) -> Undefined', () => {
		const out = rampCalc(new Fraction(6), new Fraction(0));
		expect(out.primaryValue).toBe('Undefined');
	});
});
