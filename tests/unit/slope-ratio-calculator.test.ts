import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	ratioFromRiseRun,
	ratioFromPercent,
	ratioFromAngle,
	formatRatio1N,
	formatRatioHV,
	describeSlope,
} from '../../src/lib/calculators/conversions.js';

describe('ratioFromRiseRun', () => {
	it('1:12 -> 8.33%, 4.76°, m = 0.0833', () => {
		const out = ratioFromRiseRun(new Fraction(1), new Fraction(12));
		expect(out.primaryValue).toBe('1:12');
		expect(out.details.find((d) => d.label === 'Percent grade')?.value).toBe('8.33%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('4.76°');
		expect(out.details.find((d) => d.label === 'Slope (m)')?.value).toBe('1/12');
		expect(out.details.find((d) => d.label === 'Ratio (H:V)')?.value).toBe('12:1');
	});

	it('1:2 -> 50%, 26.57°, m = 0.5', () => {
		const out = ratioFromRiseRun(new Fraction(1), new Fraction(2));
		expect(out.primaryValue).toBe('1:2');
		expect(out.details.find((d) => d.label === 'Percent grade')?.value).toBe('50%');
		expect(out.details.find((d) => d.label === 'Signed angle')?.value).toBe('26.57°');
	});

	it('level surface (rise 0) reports 1:∞', () => {
		const out = ratioFromRiseRun(new Fraction(0), new Fraction(12));
		expect(out.primaryValue).toBe('1:∞ (level)');
	});

	it('vertical (run 0) is undefined, not a ratio', () => {
		const out = ratioFromRiseRun(new Fraction(5), new Fraction(0));
		expect(out.primaryValue).toBe('Undefined');
	});
});

describe('ratioFromPercent', () => {
	it('8.33% -> 1:12', () => {
		const out = ratioFromPercent(new Fraction('8.33'));
		expect(out.primaryValue).toBe('1:12');
	});

	it('50% -> 1:2', () => {
		const out = ratioFromPercent(new Fraction(50));
		expect(out.primaryValue).toBe('1:2');
	});

	it('0% -> level', () => {
		const out = ratioFromPercent(new Fraction(0));
		expect(out.primaryValue).toBe('1:∞ (level)');
	});
});

describe('ratioFromAngle', () => {
	it('26.57° -> 1:2', () => {
		const out = ratioFromAngle(26.57);
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('1:2');
	});

	it('45° -> 1:1', () => {
		const out = ratioFromAngle(45);
		expect('error' in out).toBe(false);
		if ('error' in out) return;
		expect(out.primaryValue).toBe('1:1');
	});

	it('90° -> error (vertical, no finite ratio)', () => {
		const out = ratioFromAngle(90);
		expect('error' in out).toBe(true);
	});
});

describe('ratio formatting', () => {
	it('formatRatio1N(1/12) = 1:12', () => {
		expect(formatRatio1N(new Fraction(1, 12))).toBe('1:12');
	});

	it('formatRatio1N(0.075) = 1:13.33', () => {
		expect(formatRatio1N(new Fraction('0.075'))).toBe('1:13.33');
	});

	it('formatRatioHV simplifies 240:18 to 40:3', () => {
		expect(
			formatRatioHV(new Fraction(18), new Fraction(240)),
		).toBe('40:3');
	});

	it('describeSlope(1, 12) views are consistent', () => {
		const v = describeSlope(new Fraction(1), new Fraction(12));
		expect(v.decimal).toBeCloseTo(0.083333, 5);
		expect(v.percent).toBeCloseTo(8.333333, 4);
		expect(v.signedAngleDeg).toBeCloseTo(4.7636, 3);
		expect(v.inclinationDeg).toBeCloseTo(4.7636, 3);
		expect(v.inPerFoot).toBeCloseTo(1, 10);
		expect(v.mmPerMeter).toBeCloseTo(83.333, 2);
		expect(v.slopeLength).toBeCloseTo(Math.hypot(1, 12), 10);
	});
});
