import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	degreesToPercent,
	degreesToSlope,
	isSingularAngleDeg,
	percentToDegrees,
	percentToSlope,
	slopeToInclination,
	slopeToPercent,
	slopeToRatio,
	slopeToSignedDegrees,
} from '../../src/lib/math/conversions.js';

describe('slopeToPercent / percentToSlope (§29)', () => {
	it('rise 5 / run 20 -> 25%', () => {
		expect(slopeToPercent(5 / 20)).toBe(25);
		expect(slopeToPercent(new Fraction(1, 4))).toEqual(new Fraction(25));
	});

	it('slope -0.4 -> -40%', () => {
		expect(slopeToPercent(-0.4)).toBeCloseTo(-40, 10);
		expect(slopeToPercent(new Fraction(-2, 5))).toEqual(new Fraction(-40));
	});

	it('slope 1.5 -> 150%', () => {
		expect(slopeToPercent(1.5)).toBe(150);
	});

	it('percent to slope: 25% -> 0.25, -40% -> -0.4', () => {
		expect(percentToSlope(25)).toBe(0.25);
		expect(percentToSlope(-40)).toBeCloseTo(-0.4, 10);
		expect(percentToSlope(new Fraction(25))).toEqual(new Fraction(1, 4));
	});

	it('round-trips: slope -> percent -> slope', () => {
		expect(percentToSlope(slopeToPercent(0.75))).toBeCloseTo(0.75, 10);
		expect(percentToSlope(slopeToPercent(-2))).toBe(-2);
	});
});

describe('slopeToSignedDegrees / slopeToInclination (§29)', () => {
	it('slope 1 -> signed 45°', () => {
		expect(slopeToSignedDegrees(1)).toBeCloseTo(45, 10);
		expect(slopeToSignedDegrees(new Fraction(1))).toBeCloseTo(45, 10);
	});

	it('slope -1 -> signed -45°, inclination 135°', () => {
		expect(slopeToSignedDegrees(-1)).toBeCloseTo(-45, 10);
		expect(slopeToInclination(-1)).toBeCloseTo(135, 10);
		expect(slopeToInclination(new Fraction(-1))).toBeCloseTo(135, 10);
	});

	it('slope 1 -> inclination 45°; slope 0 -> 0° both ways', () => {
		expect(slopeToInclination(1)).toBeCloseTo(45, 10);
		expect(slopeToSignedDegrees(0)).toBe(0);
		expect(slopeToInclination(0)).toBe(0);
	});

	it('vertical line (null slope) -> signed undefined, inclination 90°', () => {
		expect(slopeToSignedDegrees(null)).toBeUndefined();
		expect(slopeToInclination(null)).toBe(90);
		expect(slopeToInclination(undefined)).toBe(90);
	});
});

describe('degreesToSlope (§29)', () => {
	it('angle 90° -> undefined slope (never a huge finite float)', () => {
		expect(degreesToSlope(90)).toBeUndefined();
	});

	it('singular angles 90° + k·180° -> undefined', () => {
		expect(degreesToSlope(-90)).toBeUndefined();
		expect(degreesToSlope(270)).toBeUndefined();
		expect(degreesToSlope(450)).toBeUndefined();
		expect(isSingularAngleDeg(90)).toBe(true);
		expect(isSingularAngleDeg(270)).toBe(true);
		expect(isSingularAngleDeg(45)).toBe(false);
		expect(isSingularAngleDeg(0)).toBe(false);
	});

	it('angle 30° -> ≈ 0.57735', () => {
		expect(degreesToSlope(30)).toBeCloseTo(0.57735, 5);
	});

	it('angle 45° -> 1; angle 0° -> 0; angle -45° -> -1', () => {
		expect(degreesToSlope(45)).toBeCloseTo(1, 10);
		expect(degreesToSlope(0)).toBe(0);
		expect(degreesToSlope(-45)).toBeCloseTo(-1, 10);
	});

	it('non-finite angle -> undefined', () => {
		expect(degreesToSlope(Number.NaN)).toBeUndefined();
		expect(degreesToSlope(Infinity)).toBeUndefined();
	});
});

describe('percentToDegrees / degreesToPercent', () => {
	it('100% -> 45°', () => {
		expect(percentToDegrees(100)).toBeCloseTo(45, 10);
		expect(percentToDegrees(new Fraction(100))).toBeCloseTo(45, 10);
	});

	it('0% -> 0°; -100% -> -45°', () => {
		expect(percentToDegrees(0)).toBe(0);
		expect(percentToDegrees(-100)).toBeCloseTo(-45, 10);
	});

	it('degreesToPercent(45) -> 100; singular angle -> undefined', () => {
		expect(degreesToPercent(45)).toBeCloseTo(100, 10);
		expect(degreesToPercent(90)).toBeUndefined();
	});
});

describe('slopeToRatio', () => {
	it('rational Fraction slopes give exact integer ratios', () => {
		expect(slopeToRatio(new Fraction(3, 4))).toEqual({
			rise: 3,
			run: 4,
			exact: true,
			text: '3:4',
		});
		expect(slopeToRatio(new Fraction(2))).toEqual({
			rise: 2,
			run: 1,
			exact: true,
			text: '2:1',
		});
		expect(slopeToRatio(new Fraction(-1, 2))).toEqual({
			rise: -1,
			run: 2,
			exact: true,
			text: '-1:2',
		});
		expect(slopeToRatio(new Fraction(0))).toEqual({
			rise: 0,
			run: 1,
			exact: true,
			text: '0:1',
		});
	});

	it('plain-number rational slopes give exact ratios', () => {
		expect(slopeToRatio(0.75).exact).toBe(true);
		expect(slopeToRatio(0.75).rise).toBe(3);
		expect(slopeToRatio(0.75).run).toBe(4);
		expect(slopeToRatio(2).text).toBe('2:1');
	});

	it('irrational slope (√2) gives a decimal ratio, never a fake exact one', () => {
		const r = slopeToRatio(Math.SQRT2);
		expect(r.exact).toBe(false);
		expect(r.run).toBe(1);
		expect(r.rise).toBeCloseTo(Math.SQRT2, 10);
	});

	it('irrational slope (π) gives a decimal ratio', () => {
		const r = slopeToRatio(Math.PI);
		expect(r.exact).toBe(false);
		expect(r.text).toBe(`${String(Math.PI)}:1`);
	});
});
