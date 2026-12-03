import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
drainageFromDropRun,
	drainageDropNeeded,
} from '../../src/lib/calculators/conversions.js';

describe('drainageFromDropRun', () => {
	it('6 in over 10 ft -> 5%, 2.86°, 0.6 in/ft', () => {
		const out = drainageFromDropRun(new Fraction(6), new Fraction(10));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('5%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('2.86°');
		expect(out.details.find((d) => d.label === 'Fall per foot')?.value).toBe('0.6 in/ft');
	});
	it('4 in over 10 ft -> 3.33%, 0.4 in/ft', () => {
		const out = drainageFromDropRun(new Fraction(4), new Fraction(10));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('3.33%');
		expect(out.details.find((d) => d.label === 'Fall per foot')?.value).toBe('0.4 in/ft');
	});
	it('zero distance -> error', () => {
		const out = drainageFromDropRun(new Fraction(6), new Fraction(0));
		expect('error' in out).toBe(true);
	});
});

describe('drainageDropNeeded', () => {
	it('2% over 10 ft -> 2.4 in drop', () => {
		const out = drainageDropNeeded(new Fraction(2), new Fraction(10));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('2.4 in');
	});
	it('5% over 10 ft -> 6 in drop', () => {
		const out = drainageDropNeeded(new Fraction(5), new Fraction(10));
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('6 in');
	});
});
