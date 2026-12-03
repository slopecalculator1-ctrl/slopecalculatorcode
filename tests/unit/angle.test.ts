import { describe, expect, it } from 'vitest';
import { Fraction } from '../../src/lib/math/fraction.js';
import {
	angleToSlope,
	isSingularAngle,
	slopeToInclinationDeg,
	slopeToSignedAngleDeg,
} from '../../src/lib/math/angle.js';

describe('slopeToSignedAngleDeg', () => {
	it('slope 1 -> 45°', () => {
		expect(slopeToSignedAngleDeg(new Fraction(1))).toBeCloseTo(45, 10);
	});

	it('slope -1 -> -45°', () => {
		expect(slopeToSignedAngleDeg(new Fraction(-1))).toBeCloseTo(-45, 10);
	});

	it('slope 0 -> 0°', () => {
		expect(slopeToSignedAngleDeg(new Fraction(0))).toBe(0);
	});

	it('slope 0.57735 (tan 30°) -> exactly 30°', () => {
		expect(
			slopeToSignedAngleDeg(Fraction.fromDecimalString('0.57735')),
		).toBe(30);
	});

	it('slope -0.57735 -> exactly -30°', () => {
		expect(
			slopeToSignedAngleDeg(Fraction.fromDecimalString('-0.57735')),
		).toBe(-30);
	});

	it('slope 0.5774 -> still approximate, not exactly 30°', () => {
		const deg = slopeToSignedAngleDeg(
			Fraction.fromDecimalString('0.5774'),
		);
		expect(deg).toBeCloseTo(30.002, 2);
		expect(deg).not.toBe(30);
	});
});

describe('slopeToInclinationDeg', () => {
	it('slope -1 -> inclination 135°', () => {
		expect(slopeToInclinationDeg(new Fraction(-1))).toBeCloseTo(135, 10);
	});

	it('slope 1 -> inclination 45°', () => {
		expect(slopeToInclinationDeg(new Fraction(1))).toBeCloseTo(45, 10);
	});

	it('slope 0 -> inclination 0°', () => {
		expect(slopeToInclinationDeg(new Fraction(0))).toBe(0);
	});

	it('slope 0.57735 -> inclination exactly 30°', () => {
		expect(
			slopeToInclinationDeg(Fraction.fromDecimalString('0.57735')),
		).toBe(30);
	});

	it('slope -0.57735 -> inclination exactly 150°', () => {
		expect(
			slopeToInclinationDeg(Fraction.fromDecimalString('-0.57735')),
		).toBe(150);
	});
});

describe('angleToSlope', () => {
	it('angle 90° -> null (undefined)', () => {
		expect(angleToSlope(90)).toBeNull();
	});

	it('angle 270° -> null (undefined)', () => {
		expect(angleToSlope(270)).toBeNull();
	});

	it('angle 30° -> slope ≈ 0.57735', () => {
		const slope = angleToSlope(30);
		expect(slope).not.toBeNull();
		expect(slope?.toNumber()).toBeCloseTo(0.57735, 5);
	});

	it('angle 0° -> slope 0', () => {
		expect(angleToSlope(0)?.equals(new Fraction(0))).toBe(true);
	});

	it('angle 45° -> slope 1', () => {
		expect(angleToSlope(45)?.equals(new Fraction(1))).toBe(true);
	});

	it('angle -45° -> slope -1', () => {
		expect(angleToSlope(-45)?.equals(new Fraction(-1))).toBe(true);
	});
});

describe('isSingularAngle', () => {
	it('90° is singular', () => {
		expect(isSingularAngle(90)).toBe(true);
	});

	it('45° is not singular', () => {
		expect(isSingularAngle(45)).toBe(false);
	});

	it('270° is singular', () => {
		expect(isSingularAngle(270)).toBe(true);
	});

	it('0° is not singular', () => {
		expect(isSingularAngle(0)).toBe(false);
	});
});
